import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface UptimeMonitorStat {
  name: string;
  url: string;
  /** Share of successful checks in the period, or null when Sentry has no checks. */
  uptimeShare: number | null;
}

export interface MonitoringIndicators {
  uptime: UptimeMonitorStat[];
  errors: { server: number; frontend: number };
  sentryUrl: string;
}

/** Sentry uptime monitors (detector ids) created for qezhet.am. */
export const UPTIME_MONITORS = [
  { id: 11297492, name: 'qezhet.am website', url: 'https://www.qezhet.am/' },
  {
    id: 11297493,
    name: 'qezhet.am API',
    url: 'https://api.qezhet.am/api/version',
  },
] as const;

export const SENTRY_PROJECTS = {
  server: 'qezhet-server',
  frontend: 'qezhet-frontend',
} as const;

const ENVIRONMENT = 'production';
const TIMEOUT_MS = 5_000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const DAY_S = 24 * 60 * 60;

type UptimeCounts = {
  success?: number;
  failure?: number;
  failure_incident?: number;
  missed_window?: number;
};
type UptimeStatsResponse = Record<string, [number, UptimeCounts][]>;
type ErrorsTableResponse = {
  data: { project: string; 'count()': number }[];
};

/**
 * Reads technical errors and uptime for indicator 2.2.1 from the Sentry REST API.
 * Optional: disabled unless SENTRY_API_TOKEN is set; any failure yields null.
 *
 * Endpoints (read-only, token scope `org:read`):
 *  - GET /organizations/{org}/uptime-stats/  (check counts per uptime monitor)
 *  - GET /organizations/{org}/events/?dataset=errors  (error event counts)
 */
@Injectable()
export class SentryMonitoringService {
  private readonly logger = new Logger(SentryMonitoringService.name);
  private readonly cache = new Map<
    string,
    { expiresAt: number; value: MonitoringIndicators }
  >();

  constructor(private readonly config: ConfigService) {}

  private get token(): string | undefined {
    return this.config.get<string>('SENTRY_API_TOKEN') || undefined;
  }

  private get org(): string {
    return this.config.get<string>('SENTRY_ORG') || 'code4romania';
  }

  /**
   * @param key cache key (the requested from/to days)
   * @param start inclusive UTC start of the period
   * @param end exclusive UTC end of the period
   */
  async getMonitoring(
    key: string,
    start: Date,
    end: Date,
    now: Date = new Date(),
  ): Promise<MonitoringIndicators | null> {
    const token = this.token;
    if (!token) return null;

    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > now.getTime()) return cached.value;

    try {
      const until = new Date(Math.min(end.getTime(), now.getTime()));
      const [uptime, errors] = await Promise.all([
        this.fetchUptime(token, start, until),
        this.fetchErrors(token, start, until),
      ]);
      const value: MonitoringIndicators = {
        uptime,
        errors,
        sentryUrl: `https://${this.org}.sentry.io/`,
      };
      this.cache.set(key, { expiresAt: now.getTime() + CACHE_TTL_MS, value });
      return value;
    } catch (err) {
      this.logger.warn(
        `Sentry monitoring unavailable: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      return null;
    }
  }

  private async fetchUptime(
    token: string,
    start: Date,
    until: Date,
  ): Promise<UptimeMonitorStat[]> {
    const since = Math.floor(start.getTime() / 1000);
    const untilS = Math.floor(until.getTime() / 1000);
    const range = untilS - since;
    if (range < 60) {
      return UPTIME_MONITORS.map(({ name, url }) => ({
        name,
        url,
        uptimeShare: null,
      }));
    }
    // Resolution must not exceed the range; daily buckets keep long periods small.
    const resolution = range >= DAY_S ? '24h' : range >= 3600 ? '1h' : '1m';
    const params = new URLSearchParams();
    for (const m of UPTIME_MONITORS)
      params.append('uptimeDetectorId', String(m.id));
    params.set('since', String(since));
    params.set('until', String(untilS));
    params.set('resolution', resolution);

    const stats = await this.get<UptimeStatsResponse>(
      token,
      `organizations/${this.org}/uptime-stats/?${params.toString()}`,
    );

    return UPTIME_MONITORS.map(({ id, name, url }) => {
      let ok = 0;
      let total = 0;
      for (const [, counts] of stats[String(id)] ?? []) {
        const success = counts.success ?? 0;
        ok += success;
        // missed_window = no check ran; it is neither up nor down.
        total +=
          success + (counts.failure ?? 0) + (counts.failure_incident ?? 0);
      }
      return {
        name,
        url,
        uptimeShare: total ? Math.round((ok / total) * 10000) / 10000 : null,
      };
    });
  }

  private async fetchErrors(
    token: string,
    start: Date,
    until: Date,
  ): Promise<{ server: number; frontend: number }> {
    const params = new URLSearchParams();
    params.set('dataset', 'errors');
    params.append('field', 'project');
    params.append('field', 'count()');
    params.append('project', SENTRY_PROJECTS.server);
    params.append('project', SENTRY_PROJECTS.frontend);
    params.set('environment', ENVIRONMENT);
    params.set('start', start.toISOString());
    params.set('end', until.toISOString());

    const table = await this.get<ErrorsTableResponse>(
      token,
      `organizations/${this.org}/events/?${params.toString()}`,
    );
    const countFor = (slug: string) =>
      Number(table.data?.find((r) => r.project === slug)?.['count()'] ?? 0);
    return {
      server: countFor(SENTRY_PROJECTS.server),
      frontend: countFor(SENTRY_PROJECTS.frontend),
    };
  }

  private async get<T>(token: string, path: string): Promise<T> {
    const res = await fetch(`https://${this.org}.sentry.io/api/0/${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      throw new Error(`GET ${path.split('?')[0]} -> HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  }
}

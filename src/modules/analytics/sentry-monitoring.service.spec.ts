import { Logger } from '@nestjs/common';
import { SentryMonitoringService } from './sentry-monitoring.service';

const config = (env: Record<string, string | undefined>) =>
  ({ get: (k: string) => env[k] }) as never;

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response);

const START = new Date('2026-11-30T20:00:00Z'); // 2026-12-01 Yerevan
const END = new Date('2026-12-15T20:00:00Z'); // end of 2026-12-15 Yerevan
const NOW = new Date('2026-12-16T10:00:00Z');

describe('SentryMonitoringService', () => {
  let fetchMock: jest.SpyInstance;

  let warn: jest.SpyInstance;

  beforeEach(() => {
    fetchMock = jest.spyOn(global, 'fetch');
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  const mockSentry = () =>
    fetchMock.mockImplementation((url: string) => {
      if (url.includes('/uptime-stats/')) {
        return json({
          '11297492': [
            [
              1,
              {
                success: 990,
                failure: 5,
                failure_incident: 5,
                missed_window: 3,
              },
            ],
            [
              2,
              {
                success: 1000,
                failure: 0,
                failure_incident: 0,
                missed_window: 0,
              },
            ],
          ],
          // 11297493 has no checks -> omitted by Sentry
        });
      }
      return json({
        data: [
          { project: 'qezhet-server', 'count()': 12 },
          { project: 'qezhet-frontend', 'count()': 4 },
        ],
      });
    });

  it('returns null without calling Sentry when SENTRY_API_TOKEN is unset', async () => {
    const svc = new SentryMonitoringService(config({}));
    expect(await svc.getMonitoring('k', START, END, NOW)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('aggregates uptime and error counts on success', async () => {
    mockSentry();
    const svc = new SentryMonitoringService(
      config({ SENTRY_API_TOKEN: 'tok', SENTRY_ORG: 'code4romania' }),
    );
    const out = await svc.getMonitoring('k', START, END, NOW);

    expect(out).toEqual({
      uptime: [
        {
          name: 'qezhet.am website',
          url: 'https://www.qezhet.am/',
          uptimeShare: 0.995, // 1990 / 2000, missed_window excluded
        },
        {
          name: 'qezhet.am API',
          url: 'https://api.qezhet.am/api/version',
          uptimeShare: null,
        },
      ],
      errors: { server: 12, frontend: 4 },
      sentryUrl: 'https://code4romania.sentry.io/',
    });

    const calls = fetchMock.mock.calls as [string, RequestInit][];
    expect(calls).toHaveLength(2);
    for (const [, init] of calls) {
      expect(init.headers).toEqual({ Authorization: 'Bearer tok' });
      expect(init.signal).toBeDefined();
    }
    const uptimeUrl = new URL(calls.find(([u]) => u.includes('uptime'))![0]);
    expect(uptimeUrl.pathname).toBe(
      '/api/0/organizations/code4romania/uptime-stats/',
    );
    expect(uptimeUrl.searchParams.getAll('uptimeDetectorId')).toEqual([
      '11297492',
      '11297493',
    ]);
    expect(uptimeUrl.searchParams.get('since')).toBe(
      String(START.getTime() / 1000),
    );
    expect(uptimeUrl.searchParams.get('resolution')).toBe('24h');
    const eventsUrl = new URL(calls.find(([u]) => u.includes('/events/'))![0]);
    expect(eventsUrl.searchParams.get('dataset')).toBe('errors');
    expect(eventsUrl.searchParams.get('environment')).toBe('production');
    expect(eventsUrl.searchParams.getAll('project')).toEqual([
      'qezhet-server',
      'qezhet-frontend',
    ]);
    expect(eventsUrl.searchParams.get('end')).toBe(END.toISOString());
  });

  it('clamps the end to now and caches per key for 10 minutes', async () => {
    mockSentry();
    const svc = new SentryMonitoringService(config({ SENTRY_API_TOKEN: 't' }));
    const futureEnd = new Date('2026-12-16T20:00:00Z');
    await svc.getMonitoring('a', START, futureEnd, NOW);
    const eventsUrl = new URL(
      (fetchMock.mock.calls as [string][]).find(([u]) =>
        u.includes('/events/'),
      )![0],
    );
    expect(eventsUrl.searchParams.get('end')).toBe(NOW.toISOString());

    await svc.getMonitoring(
      'a',
      START,
      futureEnd,
      new Date(NOW.getTime() + 9 * 60_000),
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await svc.getMonitoring('b', START, futureEnd, NOW);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    await svc.getMonitoring(
      'a',
      START,
      futureEnd,
      new Date(NOW.getTime() + 11 * 60_000),
    );
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it('returns null and warns on HTTP errors', async () => {
    fetchMock.mockImplementation(() => json({ detail: 'nope' }, 403));
    const svc = new SentryMonitoringService(config({ SENTRY_API_TOKEN: 't' }));
    expect(await svc.getMonitoring('k', START, END, NOW)).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('HTTP 403'));
  });

  it('returns null on network errors / timeouts and does not cache failures', async () => {
    fetchMock.mockRejectedValue(
      new Error('The operation was aborted due to timeout'),
    );
    const svc = new SentryMonitoringService(config({ SENTRY_API_TOKEN: 't' }));
    expect(await svc.getMonitoring('k', START, END, NOW)).toBeNull();
    mockSentry();
    expect(await svc.getMonitoring('k', START, END, NOW)).not.toBeNull();
  });
});

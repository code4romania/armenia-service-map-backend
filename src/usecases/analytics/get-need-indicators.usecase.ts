import { Injectable } from '@nestjs/common';
import { AnalyticsService } from '../../modules/analytics/analytics.service.js';
import {
  SentryMonitoringService,
  type MonitoringIndicators,
} from '../../modules/analytics/sentry-monitoring.service.js';
import {
  computeNeedIndicators,
  toYerevanDay,
  yerevanPeriodBounds,
  yerevanToday,
  type NeedIndicators,
} from '../../modules/analytics/need-indicators.js';
import { DomainExceptionService } from '../../infrastructure/exceptions/domain-exception.service.js';

export type NeedIndicatorsResult = {
  period: { from: string; to: string };
} & NeedIndicators & { monitoring: MonitoringIndicators | null };

/** Indicator 2.2.1: functionality of the needs map (requests, delivery to NGOs, opened by NGOs, monitoring). */
@Injectable()
export class GetNeedIndicatorsUseCase {
  constructor(
    private readonly analyticsService: AnalyticsService,
    private readonly sentryMonitoring: SentryMonitoringService,
    private readonly exceptions: DomainExceptionService,
  ) {}

  async execute(
    query: { from?: string; to?: string },
    now: Date = new Date(),
  ): Promise<NeedIndicatorsResult> {
    const today = yerevanToday(now);
    const to = query.to ?? today;
    let from = query.from;
    if (!from) {
      const first = await this.analyticsService.getFirstNeedReportDate();
      from = first ? toYerevanDay(first) : today;
      if (from > to) from = to;
    }
    if (from > to) {
      throw this.exceptions.badRequest('from must be on or before to');
    }

    const { start, end } = yerevanPeriodBounds(from, to);
    const [rows, monitoring] = await Promise.all([
      this.analyticsService.getNeedIndicatorRows(start, end),
      this.sentryMonitoring.getMonitoring(`${from}|${to}`, start, end, now),
    ]);

    return {
      period: { from, to },
      ...computeNeedIndicators(rows, from, to),
      monitoring,
    };
  }
}

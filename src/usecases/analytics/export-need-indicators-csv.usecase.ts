import { Injectable } from '@nestjs/common';
import { toCsv } from '../../common/csv/to-csv.js';
import { share } from '../../modules/analytics/need-indicators.js';
import { GetNeedIndicatorsUseCase } from './get-need-indicators.usecase.js';

const HEADER = [
  'month',
  'total',
  'assigned',
  'assigned_share',
  'followed_up_outside',
  'followed_up_outside_share',
  'opened',
  'opened_share',
];

@Injectable()
export class ExportNeedIndicatorsCsvUseCase {
  constructor(private readonly getIndicators: GetNeedIndicatorsUseCase) {}

  async execute(
    query: { from?: string; to?: string },
    now: Date = new Date(),
  ): Promise<{ filename: string; csv: string }> {
    const ind = await this.getIndicators.execute(query, now);

    const monthly = ind.requests.monthly.map((m) => [
      m.month,
      m.total,
      m.assigned,
      share(m.assigned, m.total),
      m.followedUpOutside,
      share(m.followedUpOutside, m.total),
      m.opened,
      share(m.opened, m.assigned),
    ]);

    const summary: (string | number | null)[][] = [
      ['metric', 'value'],
      ['period_from', ind.period.from],
      ['period_to', ind.period.to],
      ['requests_total', ind.requests.total],
      ['assigned_count', ind.assigned.count],
      ['assigned_share', ind.assigned.share],
      ['followed_up_outside_count', ind.followedUpOutside.count],
      ['followed_up_outside_share', ind.followedUpOutside.share],
      ['opened_count', ind.opened.count],
      ['opened_share', ind.opened.share],
      ['opened_viewed', ind.opened.viewed],
      ['opened_with_action', ind.opened.withAction],
      ['median_hours_to_first_open', ind.opened.medianHoursToFirstOpen],
    ];
    if (ind.monitoring) {
      for (const u of ind.monitoring.uptime) {
        summary.push([`uptime_share (${u.name})`, u.uptimeShare]);
      }
      summary.push(['errors_server', ind.monitoring.errors.server]);
      summary.push(['errors_frontend', ind.monitoring.errors.frontend]);
    }

    const csv = toCsv(HEADER, [...monthly, [], ...summary]);
    return {
      filename: `indicators-${ind.period.from}-${ind.period.to}.csv`,
      csv,
    };
  }
}

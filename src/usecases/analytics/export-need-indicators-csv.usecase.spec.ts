import { ExportNeedIndicatorsCsvUseCase } from './export-need-indicators-csv.usecase';
import type { NeedIndicatorsResult } from './get-need-indicators.usecase';

const BASE: NeedIndicatorsResult = {
  period: { from: '2026-11-01', to: '2026-12-16' },
  requests: {
    total: 3,
    monthly: [
      {
        month: '2026-11',
        total: 3,
        assigned: 3,
        followedUpOutside: 1,
        opened: 2,
      },
      {
        month: '2026-12',
        total: 0,
        assigned: 0,
        followedUpOutside: 0,
        opened: 0,
      },
    ],
  },
  assigned: { count: 3, share: 1 },
  followedUpOutside: { count: 1, share: 0.3333 },
  opened: {
    count: 2,
    share: 0.6667,
    viewed: 2,
    withAction: 1,
    medianHoursToFirstOpen: 4.5,
  },
  monitoring: null,
};

const run = async (result: NeedIndicatorsResult) => {
  const get = { execute: jest.fn().mockResolvedValue(result) };
  const out = await new ExportNeedIndicatorsCsvUseCase(get as never).execute({
    from: '2026-11-01',
  });
  return { out, get, lines: out.csv.replace(/^\uFEFF/, '').split('\r\n') };
};

describe('ExportNeedIndicatorsCsvUseCase', () => {
  it('writes monthly rows, a blank line and summary rows', async () => {
    const { out, get, lines } = await run(BASE);
    expect(get.execute).toHaveBeenCalledWith(
      { from: '2026-11-01' },
      expect.any(Date),
    );
    expect(out.filename).toBe('indicators-2026-11-01-2026-12-16.csv');
    expect(out.csv.startsWith('\uFEFF')).toBe(true);
    expect(lines.slice(0, 4)).toEqual([
      '"month","total","assigned","assigned_share","followed_up_outside","followed_up_outside_share","opened","opened_share"',
      '"2026-11","3","3","1","1","0.3333","2","0.6667"',
      '"2026-12","0","0","0","0","0","0","0"',
      '',
    ]);
    expect(lines).toContain('"metric","value"');
    expect(lines).toContain('"requests_total","3"');
    expect(lines).toContain('"followed_up_outside_count","1"');
    expect(lines).toContain('"followed_up_outside_share","0.3333"');
    expect(lines).toContain('"median_hours_to_first_open","4.5"');
    expect(lines.join('\n')).not.toContain('uptime');
  });

  it('adds uptime and errors when monitoring is available', async () => {
    const { lines } = await run({
      ...BASE,
      monitoring: {
        uptime: [
          {
            name: 'qezhet.am website',
            url: 'https://www.qezhet.am/',
            uptimeShare: 0.9991,
          },
          {
            name: 'qezhet.am API',
            url: 'https://api.qezhet.am/api/version',
            uptimeShare: null,
          },
        ],
        errors: { server: 12, frontend: 4 },
        sentryUrl: 'https://code4romania.sentry.io/',
      },
    });
    expect(lines).toContain('"uptime_share (qezhet.am website)","0.9991"');
    expect(lines).toContain('"uptime_share (qezhet.am API)",""');
    expect(lines).toContain('"errors_server","12"');
    expect(lines).toContain('"errors_frontend","4"');
  });
});

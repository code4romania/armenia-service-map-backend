import { BadRequestException } from '@nestjs/common';
import { GetNeedIndicatorsUseCase } from './get-need-indicators.usecase';
import { DomainExceptionService } from '../../infrastructure/exceptions/domain-exception.service';

const NOW = new Date('2026-12-16T10:00:00Z'); // 2026-12-16 14:00 Yerevan

function setup(first: Date | null = new Date('2026-10-31T21:00:00Z')) {
  const analytics = {
    getFirstNeedReportDate: jest.fn().mockResolvedValue(first),
    getNeedIndicatorRows: jest.fn().mockResolvedValue([
      {
        month: '2026-11',
        assigned: true,
        viewed: true,
        withAction: false,
        hoursToOpen: 3,
      },
      {
        month: '2026-12',
        assigned: false,
        viewed: false,
        withAction: false,
        hoursToOpen: null,
      },
    ]),
  };
  const sentry = { getMonitoring: jest.fn().mockResolvedValue(null) };
  const uc = new GetNeedIndicatorsUseCase(
    analytics as never,
    sentry as never,
    new DomainExceptionService(),
  );
  return { uc, analytics, sentry };
}

describe('GetNeedIndicatorsUseCase', () => {
  it('defaults from = first report day (Yerevan) and to = today', async () => {
    const { uc, analytics, sentry } = setup();
    const out = await uc.execute({}, NOW);

    // 2026-10-31T21:00Z is 2026-11-01 01:00 in Yerevan
    expect(out.period).toEqual({ from: '2026-11-01', to: '2026-12-16' });
    expect(analytics.getNeedIndicatorRows).toHaveBeenCalledWith(
      new Date('2026-10-31T20:00:00Z'),
      new Date('2026-12-16T20:00:00Z'),
    );
    expect(sentry.getMonitoring).toHaveBeenCalledWith(
      '2026-11-01|2026-12-16',
      new Date('2026-10-31T20:00:00Z'),
      new Date('2026-12-16T20:00:00Z'),
      NOW,
    );
    expect(out).toEqual({
      period: { from: '2026-11-01', to: '2026-12-16' },
      requests: {
        total: 2,
        monthly: [
          {
            month: '2026-11',
            total: 1,
            assigned: 1,
            followedUpOutside: 0,
            opened: 1,
          },
          {
            month: '2026-12',
            total: 1,
            assigned: 0,
            followedUpOutside: 0,
            opened: 0,
          },
        ],
      },
      assigned: { count: 1, share: 0.5 },
      followedUpOutside: { count: 0, share: 0 },
      opened: {
        count: 1,
        share: 1,
        viewed: 1,
        withAction: 0,
        medianHoursToFirstOpen: 3,
      },
      monitoring: null,
    });
  });

  it('defaults from to today when there are no need reports', async () => {
    const { uc } = setup(null);
    const out = await uc.execute({}, NOW);
    expect(out.period).toEqual({ from: '2026-12-16', to: '2026-12-16' });
  });

  it('clamps the default from to an explicit earlier to', async () => {
    const { uc } = setup();
    const out = await uc.execute({ to: '2026-06-30' }, NOW);
    expect(out.period).toEqual({ from: '2026-06-30', to: '2026-06-30' });
  });

  it('uses explicit from/to without looking up the first report', async () => {
    const { uc, analytics } = setup();
    const out = await uc.execute({ from: '2026-01-01', to: '2026-03-31' }, NOW);
    expect(out.period).toEqual({ from: '2026-01-01', to: '2026-03-31' });
    expect(analytics.getFirstNeedReportDate).not.toHaveBeenCalled();
    expect(out.requests.monthly.map((m) => m.month)).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
      '2026-11',
      '2026-12',
    ]);
  });

  it('rejects from > to with 400', async () => {
    const { uc } = setup();
    await expect(
      uc.execute({ from: '2026-12-02', to: '2026-12-01' }, NOW),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('passes Sentry monitoring through when available', async () => {
    const { uc, sentry } = setup();
    const monitoring = {
      uptime: [],
      errors: { server: 1, frontend: 2 },
      sentryUrl: 'https://code4romania.sentry.io/',
    };
    sentry.getMonitoring.mockResolvedValue(monitoring);
    expect((await uc.execute({}, NOW)).monitoring).toBe(monitoring);
  });
});

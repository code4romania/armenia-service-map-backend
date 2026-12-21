import {
  computeNeedIndicators,
  median,
  monthsBetween,
  share,
  toYerevanDay,
  yerevanPeriodBounds,
  type NeedIndicatorRow,
} from './need-indicators';

const row = (r: Partial<NeedIndicatorRow>): NeedIndicatorRow => ({
  month: '2026-11',
  assigned: false,
  followedUpOutside: false,
  viewed: false,
  withAction: false,
  hoursToOpen: null,
  ...r,
});

describe('need indicators', () => {
  it('returns zeros, 0 shares and null median when there are no requests', () => {
    const out = computeNeedIndicators([], '2026-10-15', '2026-12-02');
    expect(out).toEqual({
      requests: {
        total: 0,
        monthly: [
          {
            month: '2026-10',
            total: 0,
            assigned: 0,
            followedUpOutside: 0,
            opened: 0,
          },
          {
            month: '2026-11',
            total: 0,
            assigned: 0,
            followedUpOutside: 0,
            opened: 0,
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
      assigned: { count: 0, share: 0 },
      followedUpOutside: { count: 0, share: 0 },
      opened: {
        count: 0,
        share: 0,
        viewed: 0,
        withAction: 0,
        medianHoursToFirstOpen: null,
      },
    });
  });

  it('counts assigned/opened per month, shares and median (even count)', () => {
    const rows = [
      row({ month: '2026-10' }), // unassigned
      row({ month: '2026-10', assigned: true }), // assigned, never opened
      row({ month: '2026-11', assigned: true, viewed: true, hoursToOpen: 2 }),
      row({
        month: '2026-11',
        assigned: true,
        viewed: true,
        withAction: true,
        hoursToOpen: 5,
      }),
      row({
        month: '2026-12',
        assigned: true,
        withAction: true,
        hoursToOpen: 10.04,
      }),
      row({ month: '2026-12', assigned: true, viewed: true, hoursToOpen: 1 }),
    ];
    const out = computeNeedIndicators(rows, '2026-09-01', '2026-12-31');
    expect(out.requests.total).toBe(6);
    expect(out.requests.monthly).toEqual([
      {
        month: '2026-09',
        total: 0,
        assigned: 0,
        followedUpOutside: 0,
        opened: 0,
      },
      {
        month: '2026-10',
        total: 2,
        assigned: 1,
        followedUpOutside: 0,
        opened: 0,
      },
      {
        month: '2026-11',
        total: 2,
        assigned: 2,
        followedUpOutside: 0,
        opened: 2,
      },
      {
        month: '2026-12',
        total: 2,
        assigned: 2,
        followedUpOutside: 0,
        opened: 2,
      },
    ]);
    expect(out.assigned).toEqual({ count: 5, share: 0.8333 });
    // median of [1, 2, 5, 10.04] = 3.5
    expect(out.opened).toEqual({
      count: 4,
      share: 0.8,
      viewed: 3,
      withAction: 2,
      medianHoursToFirstOpen: 3.5,
    });
  });

  it('ignores view/action flags on unassigned rows and rounds odd median to 1 decimal', () => {
    const out = computeNeedIndicators(
      [
        row({ viewed: true, hoursToOpen: 1 }),
        row({ assigned: true, viewed: true, hoursToOpen: 0.04 }),
        row({ assigned: true, withAction: true, hoursToOpen: 7.26 }),
        row({ assigned: true, viewed: true, hoursToOpen: 48.123 }),
      ],
      '2026-11-01',
      '2026-11-30',
    );
    expect(out.opened.count).toBe(3);
    expect(out.opened.viewed).toBe(2);
    expect(out.opened.medianHoursToFirstOpen).toBe(7.3);
  });

  it('counts requests followed up outside the platform, assigned or not', () => {
    const out = computeNeedIndicators(
      [
        row({ month: '2026-11', followedUpOutside: true }),
        row({ month: '2026-12', followedUpOutside: true, assigned: true }),
        row({ month: '2026-12' }),
        row({ month: '2026-12', assigned: true }),
      ],
      '2026-11-01',
      '2026-12-31',
    );
    expect(out.followedUpOutside).toEqual({ count: 2, share: 0.5 });
    expect(out.requests.monthly).toEqual([
      {
        month: '2026-11',
        total: 1,
        assigned: 0,
        followedUpOutside: 1,
        opened: 0,
      },
      {
        month: '2026-12',
        total: 3,
        assigned: 2,
        followedUpOutside: 1,
        opened: 0,
      },
    ]);
  });

  it('median / share helpers', () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(share(1, 3)).toBe(0.3333);
    expect(share(2, 3)).toBe(0.6667);
    expect(share(5, 0)).toBe(0);
  });

  it('lists months across a year boundary', () => {
    expect(monthsBetween('2025-11-30', '2026-02-01')).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
    expect(monthsBetween('2026-05-10', '2026-05-12')).toEqual(['2026-05']);
  });

  it('maps Yerevan days to UTC bounds (+04:00, inclusive end)', () => {
    const { start, end } = yerevanPeriodBounds('2026-01-01', '2026-01-31');
    expect(start.toISOString()).toBe('2025-12-31T20:00:00.000Z');
    expect(end.toISOString()).toBe('2026-01-31T20:00:00.000Z');
    expect(toYerevanDay(new Date('2026-12-16T20:30:00Z'))).toBe('2026-12-17');
    expect(toYerevanDay(new Date('2026-12-16T19:59:59Z'))).toBe('2026-12-16');
  });
});

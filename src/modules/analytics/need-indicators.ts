// Indicator 2.2.1 (functionality of the needs map): pure helpers, no I/O.
// Asia/Yerevan is a fixed UTC+4 (no DST); periods are inclusive YYYY-MM-DD days.

export const YEREVAN_OFFSET_MS = 4 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** One need report created in the period, as returned by AnalyticsService. */
export interface NeedIndicatorRow {
  /** YYYY-MM of createdAt in Yerevan time. */
  month: string;
  assigned: boolean;
  /** Marked as answered outside the platform (phone, in person, ...). */
  followedUpOutside: boolean;
  /** Viewed by a user of the assigned organisation. */
  viewed: boolean;
  /** At least one non-ASSIGNED event by a user of the assigned organisation. */
  withAction: boolean;
  /** Hours from creation to the earliest view/action by the assigned org; null if never opened. */
  hoursToOpen: number | null;
}

export interface MonthlyIndicator {
  month: string;
  total: number;
  assigned: number;
  followedUpOutside: number;
  opened: number;
}

export interface NeedIndicators {
  requests: { total: number; monthly: MonthlyIndicator[] };
  assigned: { count: number; share: number };
  /** Share is of all requests received in the period. */
  followedUpOutside: { count: number; share: number };
  opened: {
    count: number;
    share: number;
    viewed: number;
    withAction: number;
    medianHoursToFirstOpen: number | null;
  };
}

/** Today's calendar day in Yerevan, YYYY-MM-DD. */
export function yerevanToday(now: Date = new Date()): string {
  return toYerevanDay(now);
}

export function toYerevanDay(d: Date): string {
  return new Date(d.getTime() + YEREVAN_OFFSET_MS).toISOString().slice(0, 10);
}

/** UTC instants bounding the inclusive Yerevan day range [from, to]. */
export function yerevanPeriodBounds(
  from: string,
  to: string,
): { start: Date; end: Date } {
  const start = Date.parse(`${from}T00:00:00Z`) - YEREVAN_OFFSET_MS;
  const end = Date.parse(`${to}T00:00:00Z`) - YEREVAN_OFFSET_MS + DAY_MS;
  return { start: new Date(start), end: new Date(end) };
}

/** Every YYYY-MM from the month of `from` to the month of `to`, inclusive. */
export function monthsBetween(from: string, to: string): string[] {
  let year = Number(from.slice(0, 4));
  let month = Number(from.slice(5, 7));
  const endYear = Number(to.slice(0, 4));
  const endMonth = Number(to.slice(5, 7));
  const out: string[] = [];
  while (year < endYear || (year === endYear && month <= endMonth)) {
    out.push(`${year}-${String(month).padStart(2, '0')}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return out;
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function share(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.round((part / whole) * 10000) / 10000;
}

export function computeNeedIndicators(
  rows: NeedIndicatorRow[],
  from: string,
  to: string,
): NeedIndicators {
  const byMonth = new Map<string, MonthlyIndicator>(
    monthsBetween(from, to).map((month) => [
      month,
      { month, total: 0, assigned: 0, followedUpOutside: 0, opened: 0 },
    ]),
  );

  let assigned = 0;
  let followedUpOutside = 0;
  let opened = 0;
  let viewed = 0;
  let withAction = 0;
  const hours: number[] = [];

  for (const row of rows) {
    let bucket = byMonth.get(row.month);
    if (!bucket) {
      // Defensive: should not happen when rows come from the same period.
      bucket = {
        month: row.month,
        total: 0,
        assigned: 0,
        followedUpOutside: 0,
        opened: 0,
      };
      byMonth.set(row.month, bucket);
    }
    bucket.total += 1;
    if (row.followedUpOutside) {
      followedUpOutside += 1;
      bucket.followedUpOutside += 1;
    }
    if (!row.assigned) continue;

    assigned += 1;
    bucket.assigned += 1;
    if (row.viewed) viewed += 1;
    if (row.withAction) withAction += 1;
    if (row.viewed || row.withAction) {
      opened += 1;
      bucket.opened += 1;
      if (row.hoursToOpen !== null) hours.push(Math.max(0, row.hoursToOpen));
    }
  }

  const medianHours = median(hours);

  return {
    requests: {
      total: rows.length,
      monthly: [...byMonth.values()].sort((a, b) =>
        a.month.localeCompare(b.month),
      ),
    },
    assigned: { count: assigned, share: share(assigned, rows.length) },
    followedUpOutside: {
      count: followedUpOutside,
      share: share(followedUpOutside, rows.length),
    },
    opened: {
      count: opened,
      share: share(opened, assigned),
      viewed,
      withAction,
      medianHoursToFirstOpen:
        medianHours === null ? null : Math.round(medianHours * 10) / 10,
    },
  };
}

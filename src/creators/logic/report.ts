import type { CountryMonth, CountryPrices, MonthReport, Report, VideoTotals } from '../api/types';

/**
 * What the creator page shows for a chosen period. The backend sends whole months, newest first; a longer period is
 * the sum of its months, so every period describes the same payments.
 */

/** Countries shown at once; the rest are listed under "Other countries". */
const COUNTRIES_SHOWN = 5;
/** The backend's code for a country that is not known. */
const UNKNOWN_COUNTRY = 'ZZ';
const RECENT = [3, 6] as const;

export type Period = { readonly kind: 'total' } | { readonly kind: 'recent'; readonly months: number } | { readonly kind: 'month'; readonly month: string };

export const periodKey = (period: Period): string => (period.kind === 'total' ? 'total' : period.kind === 'recent' ? `last-${period.months}` : period.month);

/** Total first, then the last months, then each month. A period that would repeat another one is left out. */
export function periodChoices(months: readonly MonthReport[]): readonly Period[] {
  const single = months.map((month): Period => ({ kind: 'month', month: month.month }));
  if (months.length < 2) return single;
  const recent = RECENT.filter((count) => months.length > count).map((count): Period => ({ kind: 'recent', months: count }));
  return [{ kind: 'total' }, ...recent, ...single];
}

export interface PeriodCountry extends CountryMonth {
  /** What one subscriber means there; `null` where the backend has no price. */
  readonly prices: CountryPrices | null;
}

export type PayoutState = 'none' | 'paid' | 'open' | 'part';

export interface Bar {
  /** First and last day of the bar, UTC midnight. */
  readonly from: number;
  readonly to: number;
  readonly count: number;
}

export interface PeriodReport {
  readonly earnedCents: number;
  readonly paidCents: number;
  readonly subscribers: number;
  readonly payout: PayoutState;
  readonly videos: VideoTotals;
  /** The countries with the most subscribers. */
  readonly countries: readonly PeriodCountry[];
  /** All others, and what they add up to; `null` when there are none. */
  readonly otherCountries: { readonly subscribers: number; readonly earnedCents: number; readonly countries: readonly PeriodCountry[] } | null;
  /** New subscribers: a bar for each month of a longer period, or for the weeks of a single month. */
  readonly bars: readonly Bar[];
}

const sum = <Row,>(rows: readonly Row[], get: (row: Row) => number): number => rows.reduce((total, row) => total + get(row), 0);

function monthStart(month: string): number {
  const [year = 0, index = 1] = month.split('-').map(Number);
  return Date.UTC(year, index - 1, 1);
}

function monthEnd(month: string): number {
  const start = new Date(monthStart(month));
  return Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0);
}

const DAY = 86_400_000;

/** Days 1-7, 8-14, 15-21, 22-28 and the rest. The rest is left out in a month of 28 days, and while it has not begun. */
function weekBars(month: MonthReport, now: number): readonly Bar[] {
  const start = monthStart(month.month), end = monthEnd(month.month);
  return month.weeks.map((count, index) => ({ from: start + index * 7 * DAY, to: index < 4 ? start + (index * 7 + 6) * DAY : end, count }))
    .filter((bar) => bar.from <= end && (bar.from <= now || bar.count > 0));
}

function payoutState(earnedCents: number, paidCents: number): PayoutState {
  if (earnedCents <= 0) return 'none';
  return paidCents >= earnedCents ? 'paid' : paidCents > 0 ? 'part' : 'open';
}

export function periodReport(report: Report, period: Period, now: number): PeriodReport {
  const { months: all, prices } = report;
  const months = period.kind === 'total' ? all : period.kind === 'recent' ? all.slice(0, period.months) : all.filter((month) => month.month === period.month);
  const earnedCents = sum(months, (month) => month.earnedCents), paidCents = sum(months, (month) => month.paidCents);
  const totals = new Map<string, { subscribers: number; earnedCents: number }>();
  for (const row of months.flatMap((month) => month.countries)) {
    const total = totals.get(row.country) ?? { subscribers: 0, earnedCents: 0 };
    totals.set(row.country, { subscribers: total.subscribers + row.subscribers, earnedCents: total.earnedCents + row.earnedCents });
  }
  const ranked = [...totals].map(([country, total]): PeriodCountry => ({ country, ...total, prices: prices[country] ?? null }))
    .sort((a, b) => b.subscribers - a.subscribers || b.earnedCents - a.earnedCents || a.country.localeCompare(b.country));
  // An unknown country never takes the place of a known one.
  const named = ranked.filter((row) => row.country !== UNKNOWN_COUNTRY), shown = named.slice(0, COUNTRIES_SHOWN);
  const rest = [...named.slice(COUNTRIES_SHOWN), ...ranked.filter((row) => row.country === UNKNOWN_COUNTRY)];
  const only = months.length === 1 ? months[0] : undefined;
  return {
    earnedCents, paidCents, subscribers: sum(months, (month) => month.subscribers), payout: payoutState(earnedCents, paidCents),
    videos: { count: sum(months, (month) => month.videos.count), views: sum(months, (month) => month.videos.views),
      likes: sum(months, (month) => month.videos.likes), shares: sum(months, (month) => month.videos.shares) },
    countries: shown,
    otherCountries: rest.length > 0 ? { subscribers: sum(rest, (row) => row.subscribers), earnedCents: sum(rest, (row) => row.earnedCents), countries: rest } : null,
    bars: only ? weekBars(only, now) : [...months].reverse().map((month) => ({ from: monthStart(month.month), to: monthEnd(month.month), count: month.subscribers })),
  };
}

const STEPS = [1, 2, 5, 10, 20, 25, 50] as const;

/** Grid lines of the chart, from 0 to just above the tallest bar, at most four steps apart. */
export function axisTicks(tallest: number): readonly number[] {
  const most = Math.max(tallest * 1.05, 1);
  let scale = 1, step: number | undefined;
  while (step === undefined) {
    step = STEPS.map((size) => size * scale).find((size) => size * 4 >= most);
    scale *= 100;
  }
  const size = step;
  return Array.from({ length: Math.ceil(most / size) + 1 }, (_, index) => index * size);
}

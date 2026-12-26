import type { CreatorOffer, Followers, Statement, WeekPoint } from '../api/types';

export function formatMoney(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format(cents / 100);
}

export function formatCount(value: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(value);
}

/** `YYYY-MM` as "February 2027" in the page's language. */
export function formatMonth(month: string, locale: string): string {
  const [year, index] = month.split('-').map(Number);
  if (!year || !index) return month;
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(year, index - 1, 1));
}

export function formatDay(time: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(time);
}

export function formatDate(time: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(time);
}

/** Fills `{name}` placeholders. Unknown placeholders stay visible so a missing value is noticed. */
export function fill(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

/** The follower deal as one sentence: the free-week wording only when the offer has a free week. */
export function offerSentence(offer: CreatorOffer, withTrial: string, withoutTrial: string): string {
  return offer.trialDays > 0
    ? fill(withTrial, { days: offer.trialDays, percent: offer.percent })
    : fill(withoutTrial, { percent: offer.percent });
}

/** The follower deal in the admin's words (the admin page is English only). */
export function followerDeal(offer: CreatorOffer): string {
  return offerSentence(offer, '{days} days free, then {percent}% off their first year', '{percent}% off their first year of the yearly plan');
}

export interface FunnelRow {
  readonly key: 'added' | 'trials' | 'subscribed';
  readonly value: number;
  /** Bar width in percent of the widest row. */
  readonly width: number;
}

export function funnelRows(followers: Followers): readonly FunnelRow[] {
  const rows = [
    { key: 'added', value: followers.added },
    { key: 'trials', value: followers.trials },
    { key: 'subscribed', value: followers.subscribed },
  ] as const;
  const widest = Math.max(...rows.map((row) => row.value), 0);
  return rows.map((row) => ({ ...row, width: widest > 0 ? Math.max(Math.round((row.value / widest) * 100), row.value > 0 ? 2 : 0) : 0 }));
}

export interface ChartBar {
  readonly weekStart: number;
  readonly count: number;
  /** Bar height in percent of the tallest week. */
  readonly height: number;
  readonly current: boolean;
}

export function chartBars(weekly: readonly WeekPoint[]): readonly ChartBar[] {
  const tallest = Math.max(...weekly.map((week) => week.count), 0);
  return weekly.map((week, index) => ({
    ...week,
    height: tallest > 0 ? Math.max(Math.round((week.count / tallest) * 100), week.count > 0 ? 6 : 0) : 0,
    current: index === weekly.length - 1,
  }));
}

/** The latest twelve months that carry an amount, newest first. */
export function visibleStatements(statements: readonly Statement[]): readonly Statement[] {
  return [...statements]
    .filter((statement) => statement.amountCents !== 0)
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, 12);
}

/** Parses a typed amount such as "142.80" into cents; `null` when it is not a plain amount. */
export function parseCents(raw: string): number | null {
  const match = /^\s*(-?)(\d{1,7})(?:[.,](\d{1,2}))?\s*$/.exec(raw);
  if (!match) return null;
  const cents = Number(match[2]) * 100 + Number((match[3] ?? '').padEnd(2, '0'));
  return match[1] ? -cents : cents;
}

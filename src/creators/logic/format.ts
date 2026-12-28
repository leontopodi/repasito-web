import type { CreatorOffer } from '../api/types';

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

/** `YYYY-MM` as "Feb", for a button. */
export function formatMonthShort(month: string, locale: string): string {
  const [year = 0, index = 1] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(Date.UTC(year, index - 1, 1));
}

/** The month's name alone: "February". */
export function formatMonthName(time: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(time);
}

/** "1 – 7 December", as the language writes it. */
export function formatDays(from: number, to: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }).formatRange(from, to);
}

/** Counts from ten thousand in short: "45.6K". Smaller ones in full. */
export function formatShort(value: number, locale: string): string {
  if (value < 10_000) return formatCount(value, locale);
  return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: value < 100_000 ? 1 : 0 }).format(value);
}

/** Thousandths of a currency as a bare number: "639" or "69.99". `whole` leaves the decimals out. */
export function formatLocal(milli: number, currency: string, whole: boolean, locale: string): string {
  const digits = whole ? 0 : new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
  return new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(milli / 1000);
}

export function formatCountry(country: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: 'region' }).of(country) ?? country;
  } catch {
    return country;
  }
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

/** Parses a typed amount such as "142.80" into cents; `null` when it is not a plain amount. */
export function parseCents(raw: string): number | null {
  const match = /^\s*(-?)(\d{1,7})(?:[.,](\d{1,2}))?\s*$/.exec(raw);
  if (!match) return null;
  const cents = Number(match[2]) * 100 + Number((match[3] ?? '').padEnd(2, '0'));
  return match[1] ? -cents : cents;
}

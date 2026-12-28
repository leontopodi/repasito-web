import { describe, expect, it } from 'vitest';
import type { MonthReport, Report } from '../src/creators/api/types';
import { CREATOR_COPY } from '../src/creators/i18n';
import { EXAMPLE_COPY } from '../src/creators/i18n/example';
import { axisTicks, periodChoices, periodKey, periodReport } from '../src/creators/logic/report';

const NOW = Date.UTC(2027, 0, 16, 9);
const month = (name: string, extra: Partial<MonthReport> = {}): MonthReport => ({
  month: name, earnedCents: 0, paidCents: 0, subscribers: 0, weeks: [0, 0, 0, 0, 0], countries: [], videos: { count: 0, views: 0, likes: 0, shares: 0 }, ...extra,
});
const row = (country: string, subscribers: number, earnedCents = subscribers * 10): MonthReport['countries'][number] => ({ country, subscribers, earnedCents });
const report = (...months: MonthReport[]): Report => ({ months, prices: {}, videos: [] });

describe('periods of the creator page', () => {
  const keys = (count: number): readonly string[] =>
    periodChoices(Array.from({ length: count }, (_, index) => month(`2027-${String(count - index).padStart(2, '0')}`))).map(periodKey);

  it('offers the total, the last months and each month, and none that says the same twice', () => {
    expect(keys(1)).toEqual(['2027-01']);
    expect(keys(3)).toEqual(['total', '2027-03', '2027-02', '2027-01']);
    expect(keys(4)).toEqual(['total', 'last-3', '2027-04', '2027-03', '2027-02', '2027-01']);
    expect(keys(7).slice(0, 4)).toEqual(['total', 'last-3', 'last-6', '2027-07']);
  });

  it('adds months up, whatever the period', () => {
    const data = report(
      month('2027-01', { earnedCents: 500, subscribers: 3, weeks: [1, 2, 0, 0, 0], countries: [row('US', 2, 400), row('MX', 1, 100)], videos: { count: 1, views: 900, likes: 80, shares: 7 } }),
      month('2026-12', { earnedCents: 300, paidCents: 300, subscribers: 2, countries: [row('MX', 2, 300)], videos: { count: 2, views: 100, likes: 8, shares: 1 } }),
      month('2026-11'), month('2026-10', { earnedCents: 100, paidCents: 100, subscribers: 1, countries: [row('ZZ', 1, 100)] }));
    const total = periodReport(data, { kind: 'total' }, NOW);
    expect([total.earnedCents, total.paidCents, total.subscribers, total.payout]).toEqual([900, 400, 6, 'part']);
    expect(total.videos).toEqual({ count: 3, views: 1000, likes: 88, shares: 8 });
    expect(total.countries.map(({ country, subscribers, earnedCents }) => [country, subscribers, earnedCents])).toEqual([['MX', 3, 400], ['US', 2, 400]]);
    expect(total.otherCountries).toEqual({ subscribers: 1, earnedCents: 100, countries: [{ country: 'ZZ', subscribers: 1, earnedCents: 100, prices: null }] });
    expect(total.bars.map((bar) => bar.count)).toEqual([1, 0, 2, 3]);
    expect(periodReport(data, { kind: 'recent', months: 3 }, NOW)).toMatchObject({ earnedCents: 800, subscribers: 5, otherCountries: null });
    expect(['2027-01', '2026-12', '2026-11'].map((name) => periodReport(data, { kind: 'month', month: name }, NOW).payout)).toEqual(['open', 'paid', 'none']);
  });

  it('draws the weeks of one month, up to today and to its last day', () => {
    const days = (name: string, now: number): readonly (readonly number[])[] =>
      periodReport(report(month(name)), { kind: 'month', month: name }, now).bars.map((bar) => [new Date(bar.from).getUTCDate(), new Date(bar.to).getUTCDate()]);
    expect(days('2027-01', NOW)).toEqual([[1, 7], [8, 14], [15, 21]]);
    expect(days('2026-12', NOW)).toEqual([[1, 7], [8, 14], [15, 21], [22, 28], [29, 31]]);
    expect(days('2027-02', Date.UTC(2027, 5, 1))).toHaveLength(4);
    expect(days('2028-02', Date.UTC(2028, 5, 1))[4]).toEqual([29, 29]);
  });

  it('shows five countries and lists the rest under "other countries", an unknown one last', () => {
    const with_ = (count: number): Report => report(month('2027-01', { countries: Array.from({ length: count }, (_, index) => row(`A${String.fromCharCode(65 + index)}`, 20 - index)) }));
    const shown = (count: number): readonly [number, number | undefined] => {
      const { countries, otherCountries } = periodReport(with_(count), { kind: 'total' }, NOW);
      return [countries.length, otherCountries?.subscribers];
    };
    expect(shown(5)).toEqual([5, undefined]);
    expect(shown(6)).toEqual([5, 15]);
    expect(shown(8)).toEqual([5, 15 + 14 + 13]);
    const mixed = report(month('2027-01', { countries: [row('ZZ', 30), ...['US', 'MX', 'ES', 'CO', 'DE', 'PT', 'AR'].map((country, index) => row(country, 9 - index))] }));
    const { countries, otherCountries } = periodReport(mixed, { kind: 'total' }, NOW);
    expect(countries.map(({ country }) => country)).toEqual(['US', 'MX', 'ES', 'CO', 'DE']);
    expect(otherCountries).toMatchObject({ subscribers: 4 + 3 + 30, countries: [{ country: 'PT' }, { country: 'AR' }, { country: 'ZZ' }] });
  });

  it('puts the grid lines on round numbers above the tallest bar', () => {
    expect(axisTicks(0)).toEqual([0, 1]);
    expect(axisTicks(3)).toEqual([0, 1, 2, 3, 4]);
    expect(axisTicks(20)).toEqual([0, 10, 20, 30]);
    expect(axisTicks(55)).toEqual([0, 20, 40, 60]);
    for (const tallest of [7, 114, 999, 25_000]) {
      const ticks = axisTicks(tallest);
      expect(ticks[ticks.length - 1]).toBeGreaterThan(tallest);
      expect(ticks.length).toBeLessThanOrEqual(5);
    }
  });
});

describe('example page', () => {
  it('has its own text in every language and never a percentage', () => {
    expect(Object.keys(EXAMPLE_COPY).sort()).toEqual(Object.keys(CREATOR_COPY).sort());
    for (const copy of Object.values(EXAMPLE_COPY)) {
      for (const text of Object.values(copy)) expect(text.trim()).not.toBe('');
      expect(Object.values(copy).join(' ')).not.toMatch(/%|％/);
    }
  });
});

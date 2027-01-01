import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { CreatorNumbers, CreatorState, CountryPrices, Earnings } from '../api/types';
import type { CreatorCopy } from '../i18n';
import { fill, formatCount, formatCountry, formatDays, formatLocal, formatMoney, formatMonth, formatMonthShort, formatShort } from '../logic/format';
import { axisTicks, periodChoices, periodKey, periodReport, type Bar, type Period, type PeriodCountry, type PeriodReport } from '../logic/report';
import { FollowerPictures, type LoadSet } from './Assets';
import { Chevron, CopyButton } from './shared';

interface Props {
  readonly code: string;
  readonly state: CreatorState;
  readonly numbers: CreatorNumbers;
  readonly copy: CreatorCopy;
  readonly htmlLang: string;
  /** The link for a creator's bio, as they would type it; `null` on the example page, whose code doesn't exist. */
  readonly link: string | null;
  /** The creator's pictures. Left out in the admin's view. */
  readonly pictures?: { readonly loadSet: LoadSet; readonly language: string; readonly onOpen: () => void };
  /** Opens the list of videos. Left out in the admin's view. */
  readonly onOpenVideos?: () => void;
}

const capitalized = (text: string, locale: string): string => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

/** A creator's code, money and months. Their own page, the example page and the admin's view all show this. */
export function NumbersView({ code, state, numbers, copy, htmlLang, link, pictures, onOpenVideos }: Props): JSX.Element {
  return (
    <>
      {state !== 'active' && <p class="cx-notice" role="status">{state === 'paused' ? copy.pausedNotice : copy.endedNotice}</p>}
      <CodeCard code={code} link={link} copy={copy} pictures={pictures} />
      <MoneyCard earnings={numbers.earnings} note={numbers.terms?.payoutNote} copy={copy} htmlLang={htmlLang} />
      <Months numbers={numbers} copy={copy} htmlLang={htmlLang} onOpenVideos={onOpenVideos} />
    </>
  );
}

/** The code, and below it in the same card how to show followers where to enter it. */
function CodeCard({ code, link, copy, pictures }: Pick<Props, 'code' | 'link' | 'copy' | 'pictures'>): JSX.Element {
  return (
    <section class="cx-card cx-card--slim">
      <div class="cx-row">
        <div class="cx-stack cx-stack--tight">
          <h2 class="cx-tiny cx-muted">{copy.yourCode}</h2>
          <span class="cx-code">{code}</span>
        </div>
        <CopyButton class="cx-btn cx-btn--primary cx-btn--small" text={code} label={copy.copyCode} copiedLabel={copy.copied} />
      </div>
      {link && (
        <div class="cx-row cx-divider">
          <div class="cx-stack cx-stack--tight">
            <span class="cx-tiny cx-muted">{copy.bioLink}</span>
            <span class="cx-strong cx-break">{link}</span>
          </div>
          <CopyButton class="cx-btn cx-btn--small" text={`https://${link}`} label={copy.copyLink} copiedLabel={copy.copied} />
        </div>
      )}
      {pictures && <FollowerPictures copy={copy} {...pictures} />}
    </section>
  );
}

function MoneyCard({ earnings, note, copy, htmlLang }: { earnings: Earnings; note: string | undefined; copy: CreatorCopy; htmlLang: string }): JSX.Element {
  return (
    <section class="cx-card">
      <div>
        <div class="cx-small cx-muted">{copy.ready}</div>
        <div class="cx-num--hero">{formatMoney(earnings.readyCents, htmlLang)}</div>
      </div>
      <div class="cx-grid2 cx-divider">
        <div><div class="cx-small cx-muted">{copy.pending}</div><div class="cx-num">{formatMoney(earnings.pendingCents, htmlLang)}</div></div>
        <div><div class="cx-small cx-muted">{copy.paidOut}</div><div class="cx-num">{formatMoney(earnings.paidCents, htmlLang)}</div></div>
      </div>
      {note && <p class="cx-small cx-muted">{note}</p>}
    </section>
  );
}

function Months({ numbers, copy, htmlLang, onOpenVideos }: Pick<Props, 'numbers' | 'copy' | 'htmlLang' | 'onOpenVideos'>): JSX.Element | null {
  const { report, updatedAt } = numbers;
  const choices = useMemo(() => periodChoices(report.months), [report]);
  const [chosen, setChosen] = useState<string | null>(null);
  const period = choices.find((choice) => periodKey(choice) === chosen) ?? choices[0];
  const shown = useMemo(() => period && periodReport(report, period, updatedAt), [report, period, updatedAt]);
  if (!period || !shown) return null;

  const current = report.months[0]?.month;
  const button = (choice: Period): string => choice.kind === 'total' ? copy.total
    : choice.kind === 'recent' ? fill(copy.lastMonthsShort, { count: choice.months }) : capitalized(formatMonthShort(choice.month, htmlLang), htmlLang);
  const title = period.kind === 'total' ? copy.total : period.kind === 'recent' ? fill(copy.lastMonths, { count: period.months })
    : capitalized(period.month === current ? fill(copy.soFar, { month: formatMonth(period.month, htmlLang) }) : formatMonth(period.month, htmlLang), htmlLang);
  const key = periodKey(period);

  return (
    <>
      {choices.length > 1 && (
        <div class="cx-periods" role="group" aria-label={copy.earned}>
          {choices.map((choice) => (
            <button key={periodKey(choice)} type="button" aria-pressed={choice === period} onClick={() => setChosen(periodKey(choice))}>{button(choice)}</button>
          ))}
        </div>
      )}
      <section class="cx-card" aria-live="polite">
        <h2 class="cx-h2">{title}</h2>
        <div class="cx-pair">
          <div><div class="cx-num--tile">{formatMoney(shown.earnedCents, htmlLang)}</div><div class="cx-small cx-muted">{copy.earned}</div></div>
          <div><div class="cx-num--tile">{formatCount(shown.subscribers, htmlLang)}</div><div class="cx-small cx-muted">{copy.paidSubscribers}</div></div>
        </div>
        <Payout report={shown} copy={copy} htmlLang={htmlLang} />
        <Videos report={shown} any={report.videos.length > 0} copy={copy} htmlLang={htmlLang} onOpen={onOpenVideos} />
        {/* A new period starts with no bar and no country open. */}
        <Chart key={`chart-${key}`} bars={shown.bars} weeks={period.kind === 'month' || report.months.length === 1} copy={copy} htmlLang={htmlLang} />
        {(shown.countries.length > 0 || shown.otherCountries) && (
          <Countries key={`countries-${key}`} report={shown} percent={numbers.followerDiscountPercent} copy={copy} htmlLang={htmlLang} />
        )}
      </section>
    </>
  );
}

function Payout({ report, copy, htmlLang }: { report: PeriodReport; copy: CreatorCopy; htmlLang: string }): JSX.Element | null {
  if (report.payout === 'none') return null;
  const text = report.payout === 'paid' ? copy.paid : report.payout === 'open' ? copy.unpaid
    : fill(copy.partPaid, { paid: formatMoney(report.paidCents, htmlLang), open: formatMoney(report.earnedCents - report.paidCents, htmlLang) });
  return <p class={report.payout === 'open' ? 'cx-payout cx-payout--open' : 'cx-payout'}>{text}</p>;
}

interface VideosProps {
  readonly report: PeriodReport;
  /** Whether the creator has any video at all, in whatever period. */
  readonly any: boolean;
  readonly copy: CreatorCopy;
  readonly htmlLang: string;
  readonly onOpen: (() => void) | undefined;
}

function Videos({ report: { videos }, any, copy, htmlLang, onOpen }: VideosProps): JSX.Element {
  const figures = [[copy.videos, videos.count], [copy.views, videos.views], [copy.likes, videos.likes], [copy.shares, videos.shares]] as const;
  return (
    <div class="cx-divider cx-stack">
      <h3 class="cx-h3">{copy.videosTitle}</h3>
      {any ? (
        <>
          <div class="cx-figures">
            {figures.map(([label, value]) => (
              <div key={label}><div class="cx-num">{formatShort(value, htmlLang)}</div><div class="cx-tiny cx-muted">{label}</div></div>
            ))}
          </div>
          {onOpen && <button type="button" class="cx-linkbtn cx-linkbtn--start" onClick={onOpen}>{copy.videosEach}</button>}
        </>
      ) : <p class="cx-small cx-muted">{copy.videosHint}</p>}
    </div>
  );
}

/** Labels under the bars that fit side by side on a phone; with more bars only some carry one. */
const LABELS_SHOWN = 7;

function Chart({ bars, weeks, copy, htmlLang }: { bars: readonly Bar[]; weeks: boolean; copy: CreatorCopy; htmlLang: string }): JSX.Element {
  const [picked, setPicked] = useState<number | null>(null);
  const tallest = Math.max(...bars.map((bar) => bar.count), 0);
  const ticks = axisTicks(tallest);
  const top = ticks[ticks.length - 1] ?? 1;
  const every = Math.ceil(bars.length / LABELS_SHOWN);
  const day = (time: number): number => new Date(time).getUTCDate();
  const monthOf = (bar: Bar): string => new Date(bar.from).toISOString().slice(0, 7);
  const short = (bar: Bar): string => !weeks ? formatMonthShort(monthOf(bar), htmlLang) : day(bar.from) === day(bar.to) ? String(day(bar.from)) : `${day(bar.from)}-${day(bar.to)}`;
  const full = (bar: Bar): string => `${weeks ? formatDays(bar.from, bar.to, htmlLang) : formatMonth(monthOf(bar), htmlLang)}: ${formatCount(bar.count, htmlLang)}`;
  const open = picked === null ? undefined : bars[picked];
  return (
    <div class="cx-divider cx-stack">
      <div class="cx-between"><h3 class="cx-h3">{copy.newSubscribers}</h3><span class="cx-small cx-muted">{open && full(open)}</span></div>
      {tallest === 0 ? <div class="cx-chart-empty">{copy.noSubscribers}</div> : (
        <div class="cx-chart">
          <div class="cx-chart__axis" aria-hidden="true">
            {ticks.map((tick) => <span key={tick} style={{ bottom: `${(tick / top) * 100}%` }}>{formatCount(tick, htmlLang)}</span>)}
          </div>
          <div class="cx-chart__plot">
            {ticks.map((tick) => <span key={tick} class="cx-chart__line" style={{ bottom: `${(tick / top) * 100}%` }} aria-hidden="true" />)}
            <div class="cx-chart__bars">
              {bars.map((bar, index) => (
                <button key={bar.from} type="button" aria-label={full(bar)} aria-pressed={index === picked} onClick={() => setPicked(index === picked ? null : index)}>
                  {bars.length <= LABELS_SHOWN * 2 && <span class="cx-chart__value">{formatCount(bar.count, htmlLang)}</span>}
                  <span class="cx-chart__bar" style={{ height: `${(bar.count / top) * 100}%` }} />
                </button>
              ))}
            </div>
          </div>
          <div class="cx-chart__labels" aria-hidden="true">
            {bars.map((bar, index) => <span key={bar.from}>{(bars.length - 1 - index) % every === 0 ? short(bar) : ''}</span>)}
          </div>
        </div>
      )}
    </div>
  );
}

function Countries({ report, percent, copy, htmlLang }: { report: PeriodReport; percent: number; copy: CreatorCopy; htmlLang: string }): JSX.Element {
  const [open, setOpen] = useState<string | null>(null);
  const [othersOpen, setOthersOpen] = useState(false);
  const cells = (row: { readonly subscribers: number; readonly earnedCents: number }): JSX.Element => (
    <><span class="cx-small cx-muted">{formatCount(row.subscribers, htmlLang)}</span><strong class="cx-country__money">{formatMoney(row.earnedCents, htmlLang)}</strong></>
  );
  const rows = (countries: readonly PeriodCountry[]): readonly JSX.Element[] => countries.map((row) => (
    <CountryRow key={row.country} row={row} cells={cells(row)} open={open === row.country} percent={percent} copy={copy} htmlLang={htmlLang}
      onToggle={() => setOpen(open === row.country ? null : row.country)} />
  ));
  const others = report.otherCountries;
  return (
    <div class="cx-divider">
      <div class="cx-country cx-country--head">
        <h3 class="cx-h3">{copy.countries}</h3>
        <span class="cx-tiny cx-muted">{copy.subscribers}</span>
        <span class="cx-country__money cx-tiny cx-muted">{copy.earned}</span>
        <span class="cx-country__end" />
      </div>
      {rows(report.countries)}
      {others && (
        <div class="cx-country-block">
          <button type="button" class="cx-country" aria-expanded={othersOpen} onClick={() => setOthersOpen(!othersOpen)}>
            <span class="cx-strong">{copy.otherCountries}</span>{cells(others)}<Chevron open={othersOpen} />
          </button>
          {othersOpen && <div class="cx-country-others">{rows(others.countries)}</div>}
        </div>
      )}
    </div>
  );
}

interface CountryRowProps {
  readonly row: PeriodCountry;
  readonly cells: JSX.Element;
  readonly open: boolean;
  readonly percent: number;
  readonly copy: CreatorCopy;
  readonly htmlLang: string;
  readonly onToggle: () => void;
}

function CountryRow({ row, cells, open, percent, copy, htmlLang, onToggle }: CountryRowProps): JSX.Element {
  const name = <span class="cx-strong">{capitalized(formatCountry(row.country, htmlLang), htmlLang)}</span>;
  if (!row.prices) return <div class="cx-country">{name}{cells}<span class="cx-country__end" /></div>;
  return (
    <div class="cx-country-block">
      <button type="button" class="cx-country" aria-expanded={open} onClick={onToggle}>{name}{cells}<Chevron open={open} /></button>
      {open && <PriceTable prices={row.prices} percent={percent} copy={copy} htmlLang={htmlLang} />}
    </div>
  );
}

/** What a subscriber of the country pays and what is left of it, in the local currency and in US dollars. */
function PriceTable({ prices, percent, copy, htmlLang }: { prices: CountryPrices; percent: number; copy: CreatorCopy; htmlLang: string }): JSX.Element {
  const foreign = prices.currency !== 'USD';
  const rows = [
    { label: copy.priceYearly, amount: prices.yearly },
    ...(prices.follower ? [{ label: fill(copy.priceCode, { percent }), amount: prices.follower }] : []),
    { label: copy.priceNet, amount: prices.net },
  ];
  // "639" and "77,900" are written without decimals where the store's own prices have none.
  const whole = [prices.yearly, prices.follower ?? prices.yearly].every((amount) => amount.local % 1000 === 0);
  return (
    <table class="cx-prices">
      <thead><tr><td />{foreign && <th scope="col">{prices.currency}</th>}<th scope="col">USD</th></tr></thead>
      <tbody>
        {rows.map(({ label, amount }) => (
          <tr key={label}><th scope="row">{label}</th>{foreign && <td>{formatLocal(amount.local, prices.currency, whole, htmlLang)}</td>}<td>{formatMoney(amount.usdCents, htmlLang)}</td></tr>
        ))}
      </tbody>
      <tfoot><tr><th scope="row">{copy.priceEarn}</th>{foreign && <td>{formatLocal(prices.earnsLocal, prices.currency, whole, htmlLang)}</td>}<td>{formatMoney(prices.earnsCents, htmlLang)}</td></tr></tfoot>
    </table>
  );
}

import type { JSX } from 'preact';
import type { CreatorCopy } from '../i18n';
import type { Dashboard, Period } from '../api/types';
import { chartBars, fill, formatCount, formatDay, formatMoney, formatMonth, funnelRows, visibleStatements } from '../logic/format';
import { CopyButton } from './shared';

interface Props {
  readonly dashboard: Dashboard;
  readonly period: Period;
  readonly onPeriod: (period: Period) => void;
  readonly copy: CreatorCopy;
  readonly htmlLang: string;
  /** Whether creator links exist; without them the card shows the code alone, with no bio link. */
  readonly linksEnabled: boolean;
  /** Host and base path without scheme, as a creator would type it. */
  readonly siteHost: string;
  /** Opens the creator's screenshots and recordings. Given on the creator's own page only. */
  readonly onOpenAssets?: () => void;
}

const STATEMENT_CHIP = { paid: 'cx-chip', due: 'cx-chip cx-chip--amber', open: 'cx-chip cx-chip--muted' } as const;

/** What a creator sees about their code. The admin page shows the same component for any creator. */
export function DashboardView({ dashboard, period, onPeriod, copy, htmlLang, linksEnabled, siteHost, onOpenAssets }: Props): JSX.Element | null {
  const { creator, earnings, followers, terms } = dashboard;
  if (!creator) return null;
  const link = `${siteHost}/i/${creator.slug}`;
  const rows = funnelRows(followers);
  const bars = chartBars(dashboard.weekly);
  const statements = visibleStatements(dashboard.statements);
  const hasSubscribers = bars.some((bar) => bar.count > 0);
  const labels = { added: copy.added, trials: copy.trials, subscribed: copy.subscribed } as const;
  const statementLabels = { paid: copy.paid, due: copy.due, open: copy.open } as const;
  const firstWeek = bars[0];
  const thisWeek = bars[bars.length - 1];

  return (
    <>
      {creator.state !== 'active' && <p class="cx-notice" role="status">{creator.state === 'paused' ? copy.pausedNotice : copy.endedNotice}</p>}

      <section class="cx-code-card" aria-label={copy.yourCode}>
        <div class="cx-stack cx-stack--tight">
          <span class="cx-label">{copy.yourCode}</span>
          <span class="cx-code">{creator.code}</span>
        </div>
        {terms?.offer && <p>{terms.offer}</p>}
        {linksEnabled ? (
          <>
            <div class="cx-linkbox">
              <span>{copy.bioLink}</span>
              <span>{link}</span>
            </div>
            <div class="cx-grid2">
              <CopyButton class="cx-btn cx-btn--primary" text={`https://${link}`} label={copy.copyLink} copiedLabel={copy.copied} />
              <CopyButton class="cx-btn cx-btn--ghost" text={creator.code} label={copy.copyCode} copiedLabel={copy.copied} />
            </div>
          </>
        ) : (
          <CopyButton class="cx-btn cx-btn--primary cx-btn--block" text={creator.code} label={copy.copyCode} copiedLabel={copy.copied} />
        )}
      </section>

      {onOpenAssets && (
        <section class="cx-card">
          <div class="cx-stack cx-stack--tight">
            <h2 class="cx-h2">{copy.assetsTitle}</h2>
            <p class="cx-small cx-muted">{copy.assetsBody}</p>
          </div>
          <button type="button" class="cx-btn cx-btn--block" onClick={onOpenAssets}>{copy.assetsOpen}</button>
        </section>
      )}

      <section class="cx-card">
        <div class="cx-stack cx-stack--tight">
          <span class="cx-small cx-muted">{copy.ready}</span>
          <span class="cx-num--hero">{formatMoney(earnings.readyCents, htmlLang)}</span>
          {terms && <span class="cx-small cx-muted">{terms.readyNote}</span>}
        </div>
        <div class="cx-grid2 cx-divider">
          <div class="cx-stack cx-stack--tight">
            <span class="cx-tiny cx-muted">{copy.pending}</span>
            <span class="cx-num">{formatMoney(earnings.pendingCents, htmlLang)}</span>
            {terms && <span class="cx-tiny cx-muted">{terms.pendingNote}</span>}
          </div>
          <div class="cx-stack cx-stack--tight">
            <span class="cx-tiny cx-muted">{copy.paidOut}</span>
            <span class="cx-num">{formatMoney(earnings.paidCents, htmlLang)}</span>
          </div>
        </div>
      </section>

      <section class="cx-card">
        <h2 class="cx-h2">{copy.followers}</h2>
        <div class="cx-seg" role="group" aria-label={copy.followers}>
          <button type="button" aria-pressed={period === 'month'} onClick={() => onPeriod('month')}>{copy.thisMonth}</button>
          <button type="button" aria-pressed={period === 'all'} onClick={() => onPeriod('all')}>{copy.allTime}</button>
        </div>
        <div class="cx-funnel">
          {rows.map((row) => (
            <div class="cx-funnel__row" key={row.key}>
              <div class="cx-funnel__head">
                <span>{labels[row.key]}</span>
                <span class="cx-num">{formatCount(row.value, htmlLang)}</span>
              </div>
              <div class={row.key === 'subscribed' ? 'cx-track cx-track--deep' : 'cx-track'} aria-hidden="true">
                <span style={{ width: `${row.width}%` }} />
              </div>
            </div>
          ))}
        </div>
        {followers.refunded > 0 && <p class="cx-tiny cx-muted cx-divider">{fill(copy.refunded, { count: formatCount(followers.refunded, htmlLang) })}</p>}
      </section>

      <section class="cx-card">
        <div class="cx-row">
          <h2 class="cx-h2">{copy.newSubscribers}</h2>
          <span class="cx-tiny cx-muted">{copy.lastWeeks}</span>
        </div>
        {hasSubscribers && firstWeek && thisWeek ? (
          <>
            <div class="cx-chart" role="img" aria-label={`${copy.newSubscribers}, ${copy.lastWeeks}: ${bars.map((bar) => bar.count).join(', ')}`}>
              {bars.map((bar) => <span key={bar.weekStart} style={{ height: `${bar.height}%` }} data-current={bar.current || undefined} />)}
            </div>
            <div class="cx-row cx-tiny cx-muted">
              <span>{fill(copy.weekOf, { date: formatDay(firstWeek.weekStart, htmlLang) })}</span>
              <span>{fill(copy.thisWeek, { count: formatCount(thisWeek.count, htmlLang) })}</span>
            </div>
          </>
        ) : (
          <div class="cx-chart-empty">{copy.noSubscribers}</div>
        )}
      </section>

      {statements.length > 0 && (
        <section class="cx-card cx-card--list">
          <h2 class="cx-h2" style={{ paddingTop: '0.85rem' }}>{copy.statements}</h2>
          <div>
            {statements.map((statement) => (
              <div class="cx-line" key={statement.month}>
                <span class="cx-strong">{formatMonth(statement.month, htmlLang)}</span>
                <span class="cx-row">
                  <span class={STATEMENT_CHIP[statement.state]}>{statementLabels[statement.state]}</span>
                  <span class="cx-strong">{formatMoney(statement.amountCents, htmlLang)}</span>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {terms && <p class="cx-tiny cx-muted cx-pad">{terms.share}</p>}
    </>
  );
}

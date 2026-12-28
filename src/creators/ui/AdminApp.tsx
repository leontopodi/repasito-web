import type { JSX } from 'preact';
import { useCallback, useEffect, useReducer, useState } from 'preact/hooks';
import type { CreatorCopy } from '../i18n';
import { ApiError, type AdminCreator, type AdminCreatorDetail, type AdminList, type Backend, type InvitationResult } from '../api/types';
import { adminReducer, creatorLinks, initialAdminState, invitationMailto, parseRoute, routeHash, type AdminRoute } from '../logic/adminMachine';
import { describeSettings } from '../logic/assetSettings';
import { formatCount, formatDate, formatMoney } from '../logic/format';
import { AddCreatorForm, EditCreatorDialog, PayoutDialog } from './AdminForms';
import { DemoLogins } from './AdminDemos';
import { NumbersView } from './Numbers';
import { Brand, CopyButton, Dialog, siteUrlOf, Skeleton, StateChip, useBackend, type ShellProps } from './shared';

interface Props extends ShellProps {
  /** English creator copy: the admin sees a creator's dashboard as the creator does. */
  readonly creatorCopy: CreatorCopy;
  readonly pagePath: string;
}

const STATE_LABELS = { active: 'Active', paused: 'Paused', ended: 'Ended' } as const;
const RATES_URL = 'https://www.exchangerate-api.com';

export default function AdminApp(props: Props): JSX.Element {
  const backend = useBackend(props.config);
  if (backend.status === 'ready') return <Console {...props} backend={backend.backend} />;
  return (
    <>
      <TopBar {...props} email={null} onSignOut={() => undefined} />
      <main class="cx-wide" id="main">
        {backend.status === 'failed' ? <p class="cx-notice cx-notice--error" role="alert">The admin page could not start. Reload to try again.</p> : <Skeleton heights={[6, 7, 18]} />}
      </main>
    </>
  );
}

function TopBar({ iconUrl, basePath, pagePath, email, onSignOut }: Pick<Props, 'iconUrl' | 'basePath' | 'pagePath'> & { email: string | null; onSignOut: () => void }): JSX.Element {
  return (
    <header class="cx-bar">
      <div class="cx-bar__in cx-row">
        <Brand iconUrl={iconUrl} chip="Admin" href={`${basePath}${pagePath}`} />
        {email && (
          <div class="cx-row">
            <span class="cx-small cx-muted cx-break">{email}</span>
            <button type="button" class="cx-btn cx-btn--small" onClick={onSignOut}>Sign out</button>
          </div>
        )}
      </div>
    </header>
  );
}

function Console({ backend, config, htmlLang, iconUrl, basePath, pagePath, creatorCopy }: Props & { backend: Backend }): JSX.Element {
  const siteUrl = siteUrlOf(config, basePath);
  const [state, dispatch] = useReducer(adminReducer, undefined, () => initialAdminState(parseRoute(window.location.hash)));
  const [invitations, setInvitations] = useState<Readonly<Record<string, InvitationState>>>({});
  const [listToken, setListToken] = useState(0);
  const [signInFailed, setSignInFailed] = useState(false);
  const links = (code: string) => creatorLinks(siteUrl, code);
  const go = (route: AdminRoute): void => { window.location.hash = routeHash(route); };
  const refreshList = useCallback(() => setListToken((count) => count + 1), []);

  const sendInvitation = useCallback(async (id: string): Promise<void> => {
    setInvitations((current) => ({ ...current, [id]: { phase: 'sending' } }));
    try {
      const result = await backend.api.adminSendInvitation(id);
      setInvitations((current) => ({ ...current, [id]: { phase: 'done', result } }));
    } catch {
      setInvitations((current) => ({ ...current, [id]: { phase: 'error' } }));
    }
  }, [backend]);

  useEffect(() => backend.auth.subscribe((session) => dispatch({ type: 'session', session })), [backend]);
  useEffect(() => {
    const onHash = (): void => dispatch({ type: 'route', route: parseRoute(window.location.hash) });
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const email = state.session?.email;
  useEffect(() => {
    if (!email) return;
    let live = true;
    backend.api.adminList().then(
      (list) => { if (live) dispatch({ type: 'listLoaded', list }); },
      (error: unknown) => {
        if (!live) return;
        dispatch(error instanceof ApiError && (error.code === 'permission-denied' || error.code === 'unauthenticated') ? { type: 'denied' } : { type: 'listFailed' });
      },
    );
    return () => { live = false; };
  }, [backend, email, listToken]);

  const routeId = state.route.name === 'creator' || state.route.name === 'added' ? state.route.id : null;
  const allowed = state.access === 'allowed';
  const hasDetail = routeId ? Boolean(state.details[routeId]) : true;
  useEffect(() => {
    if (!allowed || !routeId || hasDetail) return;
    let live = true;
    backend.api.adminGet(routeId).then(
      (detail) => { if (live) dispatch({ type: 'detailLoaded', detail }); },
      () => { if (live) dispatch({ type: 'detailFailed' }); },
    );
    return () => { live = false; };
  }, [backend, allowed, routeId, hasDetail]);

  const changed = (id: string): void => { dispatch({ type: 'invalidate', id }); refreshList(); };
  const bar = <TopBar iconUrl={iconUrl} basePath={basePath} pagePath={pagePath} email={state.access === 'signedOut' ? null : email ?? null} onSignOut={() => void backend.auth.signOut()} />;

  if (state.access === 'loading' || (state.access === 'checking' && !state.listFailed)) {
    return <>{bar}<main class="cx-wide" id="main"><Skeleton heights={[6, 7, 18]} /></main></>;
  }

  if (state.access === 'signedOut') {
    const signIn = async (): Promise<void> => {
      setSignInFailed(false);
      try { await backend.auth.signInWithGoogle(); } catch { setSignInFailed(true); }
    };
    return (
      <>{bar}
        <main class="cx-phone" id="main">
          <section class="cx-card">
            <h1 class="cx-h1">Creators admin</h1>
            <p class="cx-small cx-muted">Sign in with the Google account that manages RePasito.</p>
            {signInFailed && <p class="cx-notice cx-notice--error" role="alert">Sign-in did not complete. Try again.</p>}
            <button type="button" class="cx-btn cx-btn--primary cx-btn--block" onClick={() => void signIn()}>Sign in with Google</button>
          </section>
        </main>
      </>
    );
  }

  if (state.access === 'denied') {
    return (
      <>{bar}
        <main class="cx-phone" id="main">
          <section class="cx-card">
            <h1 class="cx-h1">This account has no access</h1>
            <p class="cx-small cx-muted cx-break">You are signed in as {email}.</p>
            <button type="button" class="cx-btn" onClick={() => void backend.auth.signOut()}>Sign out</button>
          </section>
        </main>
      </>
    );
  }

  if (!state.list) {
    return (
      <>{bar}
        <main class="cx-wide" id="main">
          <div class="cx-notice cx-notice--error cx-row" role="alert">
            <span>The creators could not be loaded. Check your connection.</span>
            <button type="button" class="cx-btn cx-btn--small" onClick={refreshList}>Retry</button>
          </div>
        </main>
      </>
    );
  }

  const list = state.list;
  const money = (cents: number): string => formatMoney(cents, htmlLang);
  const detail = routeId ? state.details[routeId] : undefined;

  if (state.route.name === 'add') {
    return (
      <>{bar}
        <main class="cx-phone" id="main">
          <BackLink onClick={() => go({ name: 'list' })} />
          <AddCreatorForm api={backend.api} offer={config.offer} linksEnabled={config.linksEnabled} links={links}
            onCreated={(creator) => { dispatch({ type: 'creatorSaved', creator }); refreshList(); void sendInvitation(creator.id); go({ name: 'added', id: creator.id }); }} />
        </main>
      </>
    );
  }

  if (routeId && !detail) {
    return (
      <>{bar}
        <main class="cx-phone" id="main">
          <BackLink onClick={() => go({ name: 'list' })} />
          {state.detailFailed ? <p class="cx-notice cx-notice--error" role="alert">This creator could not be loaded.</p> : <Skeleton heights={[10, 14]} />}
        </main>
      </>
    );
  }

  if (state.route.name === 'added' && detail) {
    return (
      <>{bar}
        <main class="cx-phone" id="main">
          <AddedView creator={detail.creator} links={links(detail.creator.code)} linksEnabled={config.linksEnabled} htmlLang={htmlLang}
            invitation={invitations[detail.creator.id]} onInvite={() => void sendInvitation(detail.creator.id)}
            onAddAnother={() => go({ name: 'add' })} onList={() => go({ name: 'list' })} />
        </main>
      </>
    );
  }

  if (state.route.name === 'creator' && detail) {
    return (
      <>{bar}
        <main class="cx-phone" id="main">
          <BackLink onClick={() => go({ name: 'list' })} />
          <CreatorDetailView detail={detail} api={backend.api} config={config} htmlLang={htmlLang} siteUrl={siteUrl}
            creatorCopy={creatorCopy} invitation={invitations[detail.creator.id]} onInvite={() => void sendInvitation(detail.creator.id)}
            onChanged={() => changed(detail.creator.id)} />
        </main>
      </>
    );
  }

  return (
    <>{bar}
      <main class="cx-wide" id="main">
        <ListView list={list} htmlLang={htmlLang} money={money} onAdd={() => go({ name: 'add' })} onOpen={(id) => go({ name: 'creator', id })} />
        <DemoLogins api={backend.api} htmlLang={htmlLang} page={`${siteUrl.replace(/^https?:\/\//, '')}/creators/demo`} />
        <footer class="cx-footer">
          <p>Open a creator to see their page, pause or end their code, change their share or record a payout. Owed is what can be paid out now. Updated every hour.</p>
          <p><a href={RATES_URL} rel="noopener">Rates By Exchange Rate API</a></p>
        </footer>
      </main>
    </>
  );
}

function BackLink({ onClick }: { onClick: () => void }): JSX.Element {
  return (
    <div>
      <button type="button" class="cx-linkbtn" onClick={onClick}>
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style={{ marginRight: '0.3rem', verticalAlign: '-0.1em' }}><path d="M9 2L4 7l5 5" /></svg>
        Creators
      </button>
    </div>
  );
}

interface ListProps {
  readonly list: AdminList;
  readonly htmlLang: string;
  readonly money: (cents: number) => string;
  readonly onAdd: () => void;
  readonly onOpen: (id: string) => void;
}

function ListView({ list, htmlLang, money, onAdd, onOpen }: ListProps): JSX.Element {
  const count = (value: number): string => formatCount(value, htmlLang);
  const active = list.creators.filter((creator) => creator.state === 'active').length;
  const paused = list.creators.filter((creator) => creator.state === 'paused').length;
  const open = (id: string) => (event: Event): void => { event.preventDefault(); onOpen(id); };
  return (
    <>
      <div class="cx-row" style={{ alignItems: 'flex-end' }}>
        <div class="cx-stack cx-stack--tight">
          <h1 class="cx-h1 cx-h1--big">Creators</h1>
          <p class="cx-muted">Codes, what they brought in and what you owe.</p>
        </div>
        <button type="button" class="cx-btn cx-btn--primary" onClick={onAdd}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 3v10M3 8h10" /></svg>
          Add creator
        </button>
      </div>

      {list.creators.length === 0 ? (
        <section class="cx-card">
          <h2 class="cx-h2">No creators yet</h2>
          <p class="cx-muted">Add the first creator to give them a code and a page.</p>
        </section>
      ) : (
        <>
          <div class="cx-tiles">
            <div class="cx-tile"><span class="cx-small cx-muted">Active creators</span><span class="cx-num--tile">{count(active)}</span><small>{paused > 0 ? `${count(paused)} paused` : 'None paused'}</small></div>
            <div class="cx-tile"><span class="cx-small cx-muted">Added a code</span><span class="cx-num--tile">{count(list.totals.added)}</span><small>+{count(list.month.added)} this month</small></div>
            <div class="cx-tile"><span class="cx-small cx-muted">Subscribed</span><span class="cx-num--tile">{count(list.totals.subscribed)}</span><small>+{count(list.month.subscribed)} this month</small></div>
            <div class="cx-tile"><span class="cx-small cx-muted">You owe creators</span><span class="cx-num--tile">{money(list.totals.owedCents)}</span><small>{list.payoutsDue === 1 ? '1 payout due' : `${count(list.payoutsDue)} payouts due`}</small></div>
          </div>

          <div class="cx-card cx-card--flush cx-scroll">
            <table class="cx-table">
              <thead>
                <tr>
                  <th scope="col">Creator</th><th scope="col" class="cx-left">Code</th><th scope="col" class="cx-left">Status</th><th scope="col">Share</th>
                  <th scope="col">Code added</th><th scope="col">Free weeks</th><th scope="col">Subscribed</th><th scope="col">Refunds</th>
                  <th scope="col">Earned</th><th scope="col">Owed</th>
                </tr>
              </thead>
              <tbody>
                {list.creators.map((creator) => (
                  <tr key={creator.id} data-dim={creator.state === 'active' ? undefined : ''}>
                    <th scope="row">
                      <span class="cx-name">
                        <span class="cx-initial" aria-hidden="true">{creator.name.charAt(0).toUpperCase()}</span>
                        <a href={routeHash({ name: 'creator', id: creator.id })} onClick={open(creator.id)}>{creator.name}</a>
                        {creator.needsAttention > 0 && <span class="cx-chip cx-chip--amber">{count(creator.needsAttention)} to check</span>}
                      </span>
                    </th>
                    <td class="cx-left"><span class="cx-codepill">{creator.code}</span></td>
                    <td class="cx-left"><StateChip state={creator.state} labels={STATE_LABELS} /></td>
                    <td>{creator.sharePercent}%</td>
                    <td>{count(creator.added)}</td><td>{count(creator.trials)}</td><td>{count(creator.subscribed)}</td><td>{count(creator.refunded)}</td>
                    <td>{money(creator.earnedCents)}</td>
                    <td class="cx-keep cx-strong">{money(creator.owedCents)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">All creators</th><td /><td /><td />
                  <td>{count(list.totals.added)}</td><td>{count(list.totals.trials)}</td><td>{count(list.totals.subscribed)}</td><td>{count(list.totals.refunded)}</td>
                  <td>{money(list.totals.earnedCents)}</td><td>{money(list.totals.owedCents)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div class="cx-cards">
            {list.creators.map((creator) => (
              <a class="cx-card" key={creator.id} href={routeHash({ name: 'creator', id: creator.id })} onClick={open(creator.id)} style={{ color: 'inherit', textDecoration: 'none' }}>
                <div class="cx-row">
                  <span class="cx-name"><span class="cx-initial" aria-hidden="true">{creator.name.charAt(0).toUpperCase()}</span><span class="cx-strong">{creator.name}</span></span>
                  <StateChip state={creator.state} labels={STATE_LABELS} />
                </div>
                <div class="cx-row"><span class="cx-codepill">{creator.code}</span><span class="cx-small cx-muted">{count(creator.subscribed)} subscribed</span></div>
                <div class="cx-row cx-divider"><span class="cx-small cx-muted">Owed</span><span class="cx-num">{money(creator.owedCents)}</span></div>
              </a>
            ))}
          </div>
        </>
      )}
    </>
  );
}

interface AddedProps {
  readonly creator: AdminCreator;
  readonly links: { readonly invite: string; readonly page: string };
  /** Whether creator links exist, so there is a link for the creator's bio. */
  readonly linksEnabled: boolean;
  readonly htmlLang: string;
  readonly invitation: InvitationState | undefined;
  readonly onInvite: () => void;
  readonly onAddAnother: () => void;
  readonly onList: () => void;
}

/** Where one creator's invitation stands in this visit: being sent, answered by the backend, or the request itself failed. */
export type InvitationState = { readonly phase: 'sending' } | { readonly phase: 'done'; readonly result: InvitationResult } | { readonly phase: 'error' };

interface InvitationProps {
  readonly creator: Pick<AdminCreator, 'name' | 'email' | 'invitedAt' | 'state'>;
  readonly state: InvitationState | undefined;
  readonly htmlLang: string;
  readonly onSend: () => void;
}

/** The invitation mail: its status, a way to send it (again), and the text to send by hand when the mail could not go out. */
function InvitationCard({ creator, state, htmlLang, onSend }: InvitationProps): JSX.Element {
  const result = state?.phase === 'done' ? state.result : null;
  const invitedAt = result?.invitedAt ?? creator.invitedAt;
  const sending = state?.phase === 'sending';
  const byHand = result && result.status !== 'sent' ? result : null;
  return (
    <section class="cx-card">
      <h2 class="cx-h2">Invitation</h2>
      {sending && <p class="cx-small cx-muted" role="status">Sending the invitation to {creator.email}.</p>}
      {result?.status === 'sent' && <p class="cx-notice cx-notice--ok" role="status">Invitation sent to {creator.email}.</p>}
      {state?.phase === 'error' && <p class="cx-notice cx-notice--error" role="alert">The invitation could not be sent. Try again.</p>}
      {result?.status === 'failed' && <p class="cx-notice cx-notice--error" role="alert">The invitation could not be mailed. Send it yourself, or try again.</p>}
      {result?.status === 'off' && <p class="cx-small cx-muted" role="status">Automatic invitations are off. Send {creator.name} this text yourself.</p>}
      {!state && <p class="cx-small cx-muted">{invitedAt ? `Last sent to ${creator.email} on ${formatDate(invitedAt, htmlLang)}.` : `No invitation has been sent to ${creator.email} yet.`}</p>}
      {byHand && (
        <>
          <p class="cx-quote">{byHand.text}</p>
          <div class="cx-grid2">
            <a class="cx-btn cx-btn--primary" href={invitationMailto(creator.email, byHand)}>Open in mail app</a>
            <CopyButton text={byHand.text} label="Copy text" copiedLabel="Copied" />
          </div>
        </>
      )}
      {creator.state !== 'ended' && result?.status !== 'off' && (
        <button type="button" class="cx-btn cx-btn--block" disabled={sending} onClick={onSend}>{invitedAt || state ? 'Send invitation again' : 'Send invitation'}</button>
      )}
    </section>
  );
}

function CopyRow({ label, value, copyValue, code }: { label: string; value: string; copyValue?: string; code?: boolean }): JSX.Element {
  return (
    <div class="cx-line cx-line--tall">
      <div class="cx-stack cx-stack--tight" style={{ minWidth: 0 }}>
        <span class="cx-tiny cx-muted">{label}</span>
        <span class={code ? 'cx-codepill' : 'cx-strong cx-break'} style={code ? { fontSize: '1rem', justifySelf: 'start' } : undefined}>{value}</span>
      </div>
      <CopyButton class="cx-btn cx-btn--small" text={copyValue ?? value} label="Copy" copiedLabel="Copied" />
    </div>
  );
}

function AddedView({ creator, links, linksEnabled, htmlLang, invitation, onInvite, onAddAnother, onList }: AddedProps): JSX.Element {
  return (
    <>
      <div class="cx-stack cx-pad" style={{ paddingTop: '0.5rem' }}>
        <span class="cx-check" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.5l4.5 4.5L18 6" /></svg>
        </span>
        <h1 class="cx-h1">{creator.name} is in</h1>
        <p class="cx-small cx-muted">{creator.name} signs in on the creator page with {creator.email}. The apps accept creator codes from version 2.1.0; followers get the discount from 2.1.2.</p>
      </div>
      <section class="cx-card cx-card--list">
        <CopyRow label="Code" value={creator.code} code />
        {linksEnabled && <CopyRow label="Link for their bio" value={links.invite} copyValue={`https://${links.invite}`} />}
        <CopyRow label="Their creator page" value={links.page} copyValue={`https://${links.page}`} />
      </section>
      <InvitationCard creator={creator} state={invitation} htmlLang={htmlLang} onSend={onInvite} />
      <div class="cx-grid2">
        <button type="button" class="cx-btn" onClick={onAddAnother}>Add another</button>
        <button type="button" class="cx-btn" onClick={onList}>All creators</button>
      </div>
    </>
  );
}

interface DetailProps {
  readonly detail: AdminCreatorDetail;
  readonly api: Backend['api'];
  readonly config: Props['config'];
  readonly htmlLang: string;
  readonly siteUrl: string;
  readonly creatorCopy: CreatorCopy;
  readonly invitation: InvitationState | undefined;
  readonly onInvite: () => void;
  readonly onChanged: () => void;
}

const ATTENTION = { price: 'The store gave no price', tax_rate: 'No tax rate for this storefront', exchange_rate: 'No exchange rate yet' } as const;

function CreatorDetailView({ detail, api, config, htmlLang, siteUrl, creatorCopy, invitation, onInvite, onChanged }: DetailProps): JSX.Element {
  const { creator } = detail;
  const count = (value: number): string => formatCount(value, htmlLang);
  const [dialog, setDialog] = useState<'edit' | 'payout' | 'end' | null>(null);
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const money = (cents: number): string => formatMoney(cents, htmlLang);

  const setState = async (next: AdminCreator['state']): Promise<void> => {
    setWorking(true);
    setFailed(false);
    try {
      await api.adminUpdate(creator.id, { state: next });
      setDialog(null);
      onChanged();
    } catch {
      setFailed(true);
    } finally {
      setWorking(false);
    }
  };

  return (
    <>
      <div class="cx-stack cx-pad">
        <div class="cx-row">
          <h1 class="cx-h1">{creator.name}</h1>
          <StateChip state={creator.state} labels={STATE_LABELS} />
        </div>
        <p class="cx-small cx-muted cx-break">
          {creator.email}{creator.instagram ? ` · @${creator.instagram}` : ''} · {creator.sharePercent}% · {describeSettings(creator, 'en')}
        </p>
      </div>

      {failed && <p class="cx-notice cx-notice--error" role="alert">That change was not saved. Try again.</p>}

      <section class="cx-card">
        <div class="cx-row">
          <div class="cx-stack cx-stack--tight">
            <span class="cx-small cx-muted">You owe {creator.name}</span>
            <span class="cx-num--tile">{money(creator.owedCents)}</span>
          </div>
          <button type="button" class="cx-btn cx-btn--primary" disabled={creator.owedCents <= 0} onClick={() => setDialog('payout')}>Pay out</button>
        </div>
        <div class="cx-grid2 cx-divider">
          <button type="button" class="cx-btn" onClick={() => setDialog('edit')}>Edit</button>
          {creator.state === 'active' && <button type="button" class="cx-btn" disabled={working} onClick={() => void setState('paused')}>Pause code</button>}
          {creator.state === 'paused' && <button type="button" class="cx-btn" disabled={working} onClick={() => void setState('active')}>Resume code</button>}
          {creator.state !== 'ended' && <button type="button" class="cx-btn cx-btn--danger" onClick={() => setDialog('end')}>End code</button>}
        </div>
      </section>

      <InvitationCard creator={creator} state={invitation} htmlLang={htmlLang} onSend={onInvite} />

      {detail.attention.length > 0 && (
        <section class="cx-card">
          <h2 class="cx-h2">Payments to check</h2>
          <p class="cx-small cx-muted">These payments are not in the numbers yet.</p>
          <div>
            {detail.attention.map((item) => (
              <div class="cx-line" key={item.id}><span>{ATTENTION[item.reason]}</span><span class="cx-small cx-muted">{formatDate(item.paidAt, htmlLang)}</span></div>
            ))}
          </div>
        </section>
      )}

      <section class="cx-card">
        <h2 class="cx-h2">What followers did with {creator.code}</h2>
        <div class="cx-figures">
          {([['Added it', creator.added], ['Free weeks', creator.trials], ['Subscribed', creator.subscribed], ['Refunds', creator.refunded]] as const).map(([label, value]) => (
            <div key={label}><div class="cx-num">{count(value)}</div><div class="cx-tiny cx-muted">{label}</div></div>
          ))}
        </div>
      </section>

      <h2 class="cx-h2 cx-pad">What {creator.name} sees</h2>
      <NumbersView code={creator.code} state={creator.state} copy={creatorCopy} htmlLang={htmlLang} link={config.linksEnabled ? creatorLinks(siteUrl, creator.code).invite : null}
        numbers={{ earnings: { readyCents: creator.owedCents, pendingCents: creator.pendingCents, paidCents: creator.paidCents }, report: detail.report,
          followerDiscountPercent: detail.followerDiscountPercent, updatedAt: Date.now() }} />

      {detail.payouts.length > 0 && (
        <section class="cx-card cx-card--list">
          <h2 class="cx-h2" style={{ paddingTop: '0.85rem' }}>Payouts</h2>
          <div>
            {detail.payouts.map((payout) => (
              <div class="cx-line cx-line--tall" key={payout.id}>
                <div class="cx-stack cx-stack--tight"><span class="cx-strong">{formatDate(payout.paidAt, htmlLang)}</span>{payout.note && <span class="cx-tiny cx-muted cx-break">{payout.note}</span>}</div>
                <span class="cx-strong">{money(payout.amountCents)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {dialog === 'edit' && <EditCreatorDialog api={api} creator={creator} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); onChanged(); }} />}
      {dialog === 'payout' && <PayoutDialog api={api} creator={creator} htmlLang={htmlLang} onClose={() => setDialog(null)} onPaid={() => { setDialog(null); onChanged(); }} onStale={() => { setDialog(null); onChanged(); }} />}
      {dialog === 'end' && (
        <Dialog title={`End ${creator.code}?`} onClose={() => setDialog(null)}>
          <p class="cx-small cx-muted">Nobody can add this code any more, and it cannot be switched back on. What {creator.name} has earned stays and can still be paid out.</p>
          <div class="cx-grid2">
            <button type="button" class="cx-btn" onClick={() => setDialog(null)}>Keep it</button>
            <button type="button" class="cx-btn cx-btn--danger" disabled={working} onClick={() => void setState('ended')}>End code</button>
          </div>
        </Dialog>
      )}
    </>
  );
}

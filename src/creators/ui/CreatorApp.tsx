import type { JSX } from 'preact';
import { useEffect, useReducer, useRef, useState } from 'preact/hooks';
import type { CreatorCopy } from '../i18n';
import type { Backend } from '../api/types';
import { isEmail } from '../logic/code';
import { creatorReducer, INITIAL_CREATOR_VIEW, resendWait, shownDashboard, type CreatorView } from '../logic/creatorMachine';
import { fill } from '../logic/format';
import { AssetsView } from './Assets';
import { DashboardView } from './Dashboard';
import { Brand, Field, siteUrlOf, Skeleton, useBackend, type ShellProps } from './shared';

interface Props extends ShellProps {
  readonly copy: CreatorCopy;
  /** Path of this page under the base path, e.g. `/es/creators/`. The sign-in link returns here. */
  readonly pagePath: string;
  /** The page's language as the site names it, e.g. `es-es`. The backend words the creator's terms in it. */
  readonly locale: string;
}

const ASSETS_HASH = '#assets';

const RATES_URL = 'https://www.exchangerate-api.com';

export default function CreatorApp(props: Props): JSX.Element {
  const backend = useBackend(props.config);
  return (
    <main class="cx-phone" id="main">
      {backend.status === 'ready' ? (
        <Signed {...props} backend={backend.backend} />
      ) : (
        <>
          <header class="cx-row"><Brand iconUrl={props.iconUrl} chip={props.copy.chip} href={`${props.basePath}${props.pagePath}`} /></header>
          {backend.status === 'failed' ? <p class="cx-notice cx-notice--error" role="alert">{props.copy.loadFailed}</p> : <Skeleton heights={[14, 11, 16]} />}
        </>
      )}
    </main>
  );
}

function Signed({ backend, copy, config, htmlLang, iconUrl, basePath, pagePath, locale }: Props & { backend: Backend }): JSX.Element {
  const [state, dispatch] = useReducer(creatorReducer, INITIAL_CREATOR_VIEW);
  const [reload, setReload] = useState(0);
  // The screenshots are a second view of this page, kept in the address so the browser's Back button leaves it.
  const [assetsOpen, setAssetsOpen] = useState(() => window.location.hash === ASSETS_HASH);
  useEffect(() => {
    const sync = (): void => setAssetsOpen(window.location.hash === ASSETS_HASH);
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const openAssets = (): void => { window.location.hash = ASSETS_HASH; window.scrollTo(0, 0); };
  const closeAssets = (): void => { window.history.replaceState(null, '', window.location.pathname); setAssetsOpen(false); window.scrollTo(0, 0); };
  const siteUrl = siteUrlOf(config, basePath);
  const returnUrl = `${window.location.origin}${basePath}${pagePath}`;
  const siteHost = siteUrl.replace(/^https?:\/\//, '');

  // Finish an email-link sign-in first, so the sign-in form never flashes before the dashboard.
  useEffect(() => {
    let live = true;
    let unsubscribe: (() => void) | undefined;
    void backend.auth.completeSignInLink(window.location.href).then((result) => {
      if (!live) return;
      if (result === 'needs_email') dispatch({ type: 'linkNeedsEmail' });
      if (result === 'invalid') dispatch({ type: 'linkInvalid' });
      if (result === 'signed_in' || result === 'invalid') window.history.replaceState(null, '', window.location.pathname);
      unsubscribe = backend.auth.subscribe((session) => dispatch({ type: 'session', session }));
    });
    return () => { live = false; unsubscribe?.(); };
  }, [backend]);

  const signedIn = state.view === 'signedIn' ? state : null;
  const email = signedIn?.session.email;
  const period = signedIn?.period;
  const missing = signedIn ? !signedIn.data[signedIn.period] : false;
  useEffect(() => {
    if (!email || !period || (!missing && reload === 0)) return;
    let live = true;
    dispatch({ type: 'loadStarted' });
    backend.api.dashboard(period, locale).then(
      (dashboard) => { if (live) dispatch({ type: 'loaded', period, dashboard }); },
      () => { if (live) dispatch({ type: 'loadFailed' }); },
    );
    return () => { live = false; };
    // `missing` is derived from state this effect fills, so it is read here and not a dependency.
  }, [backend, email, period, reload, locale]);

  const send = async (address: string, resend: boolean): Promise<void> => {
    const trimmed = address.trim().toLowerCase();
    if (!isEmail(trimmed)) { dispatch({ type: 'sendRejected', reason: 'invalid_email' }); return; }
    dispatch({ type: resend ? 'resendStarted' : 'sendStarted' });
    try {
      await backend.auth.sendSignInLink(trimmed, returnUrl);
      dispatch({ type: 'linkSent', email: trimmed, at: Date.now() });
    } catch {
      dispatch({ type: 'sendRejected', reason: 'send_failed' });
    }
  };

  const confirm = async (address: string): Promise<void> => {
    dispatch({ type: 'confirmStarted' });
    const result = await backend.auth.completeSignInLink(window.location.href, address.trim().toLowerCase());
    if (result === 'signed_in') window.history.replaceState(null, '', window.location.pathname);
    else if (result === 'needs_email') dispatch({ type: 'linkNeedsEmail' });
    else dispatch({ type: 'linkInvalid' });
  };

  const header = (
    <header class="cx-row">
      <Brand iconUrl={iconUrl} chip={copy.chip} href={`${basePath}${pagePath}`} />
      {signedIn && <AccountMenu email={signedIn.session.email} copy={copy} onSignOut={() => void backend.auth.signOut()} />}
    </header>
  );

  if (state.view === 'loading') return <>{header}<Skeleton heights={[14, 11, 16]} /></>;

  if (state.view === 'signedOut') {
    return <>{header}<SignInCard copy={copy} state={state} onSubmit={(address) => void send(address, false)} /><p class="cx-small cx-muted cx-pad">{copy.notCreator}</p></>;
  }

  if (state.view === 'linkSent') {
    return (
      <>
        {header}
        <LinkSentCard copy={copy} state={state} onResend={() => void send(state.email, true)} onOther={() => dispatch({ type: 'useAnotherEmail' })}
          onDemoOpen={backend.auth.openDemoLink ? () => void backend.auth.openDemoLink?.() : undefined} />
      </>
    );
  }

  if (state.view === 'confirmEmail') {
    return <>{header}<ConfirmCard copy={copy} state={state} onSubmit={(address) => void confirm(address)} /></>;
  }

  const dashboard = shownDashboard(state);
  const footer = (
    <footer class="cx-footer cx-pad">
      <p>{copy.totalsNote}</p>
      <p><a href={RATES_URL} rel="noopener">{copy.rates}</a></p>
    </footer>
  );

  if (!dashboard) {
    return (
      <>
        {header}
        {state.failed
          ? <RetryNotice copy={copy} onRetry={() => setReload((count) => count + 1)} />
          : <Skeleton heights={[14, 11, 16]} />}
      </>
    );
  }

  if (!dashboard.creator) {
    return (
      <>
        {header}
        <section class="cx-card">
          <h1 class="cx-h1">{copy.notLinkedTitle}</h1>
          <p class="cx-muted cx-break">{fill(copy.signedInAs, { email: state.session.email })}</p>
          <button type="button" class="cx-btn" onClick={() => void backend.auth.signOut()}>{copy.signOut}</button>
        </section>
        <p class="cx-small cx-muted cx-pad">{copy.notCreator}</p>
      </>
    );
  }

  if (assetsOpen) {
    return <>{header}<AssetsView copy={copy} slug={dashboard.creator.slug} locale={locale} basePath={basePath} onBack={closeAssets} /></>;
  }

  return (
    <>
      {header}
      <div class="cx-stack cx-stack--tight cx-pad">
        <h1 class="cx-h1">{fill(copy.hi, { name: dashboard.creator.name })}</h1>
        <p class="cx-small cx-muted">{copy.subtitle}</p>
      </div>
      {state.failed && <RetryNotice copy={copy} onRetry={() => setReload((count) => count + 1)} />}
      <DashboardView dashboard={dashboard} period={state.period} onPeriod={(next) => dispatch({ type: 'periodChosen', period: next })}
        copy={copy} htmlLang={htmlLang} linksEnabled={config.linksEnabled} siteHost={siteHost} onOpenAssets={openAssets} />
      {footer}
    </>
  );
}

function RetryNotice({ copy, onRetry }: { copy: CreatorCopy; onRetry: () => void }): JSX.Element {
  return (
    <div class="cx-notice cx-notice--error cx-row" role="alert">
      <span>{copy.loadFailed}</span>
      <button type="button" class="cx-btn cx-btn--small" onClick={onRetry}>{copy.retry}</button>
    </div>
  );
}

function AccountMenu({ email, copy, onSignOut }: { email: string; copy: CreatorCopy; onSignOut: () => void }): JSX.Element {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: Event): void => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  return (
    <div class="cx-menu-wrap" ref={wrap}>
      <button type="button" class="cx-avatar" aria-label={copy.account} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {email.charAt(0).toUpperCase()}
      </button>
      {open && (
        <div class="cx-menu">
          <span class="cx-small cx-muted cx-break">{fill(copy.signedInAs, { email })}</span>
          <button type="button" class="cx-btn cx-btn--small" onClick={onSignOut}>{copy.signOut}</button>
        </div>
      )}
    </div>
  );
}

function SignInCard({ copy, state, onSubmit }: { copy: CreatorCopy; state: Extract<CreatorView, { view: 'signedOut' }>; onSubmit: (email: string) => void }): JSX.Element {
  const [email, setEmail] = useState('');
  const fieldError = state.error === 'invalid_email' ? copy.invalidEmail : null;
  const notice = state.error === 'send_failed' ? copy.sendFailed : state.error === 'link_invalid' ? copy.linkInvalid : null;
  return (
    <section class="cx-card">
      <div class="cx-stack">
        <h1 class="cx-h1">{copy.signInTitle}</h1>
        <p class="cx-small cx-muted">{copy.signInBody}</p>
      </div>
      {notice && <p class="cx-notice cx-notice--error" role="alert">{notice}</p>}
      <form class="cx-stack" noValidate onSubmit={(event) => { event.preventDefault(); onSubmit(email); }}>
        <Field id="creator-email" label={copy.email} error={fieldError}>
          <input id="creator-email" class="cx-input" type="email" name="email" autocomplete="email" inputMode="email" required value={email}
            aria-invalid={fieldError ? 'true' : undefined} aria-describedby={fieldError ? 'creator-email-note' : undefined}
            onInput={(event) => setEmail(event.currentTarget.value)} />
        </Field>
        <button type="submit" class="cx-btn cx-btn--primary cx-btn--block" disabled={state.sending}>{copy.sendLink}</button>
      </form>
      <p class="cx-tiny cx-muted">{copy.staySignedIn}</p>
    </section>
  );
}

interface LinkSentProps {
  readonly copy: CreatorCopy;
  readonly state: Extract<CreatorView, { view: 'linkSent' }>;
  readonly onResend: () => void;
  readonly onOther: () => void;
  readonly onDemoOpen: (() => void) | undefined;
}

function LinkSentCard({ copy, state, onResend, onOther, onDemoOpen }: LinkSentProps): JSX.Element {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const wait = resendWait(state.sentAt, now);
  return (
    <section class="cx-card">
      <div class="cx-stack">
        <h1 class="cx-h1">{copy.sentTitle}</h1>
        <p class="cx-muted cx-break" role="status">{fill(copy.sentBody, { email: state.email })}</p>
      </div>
      <div class="cx-stack">
        {onDemoOpen && <button type="button" class="cx-btn cx-btn--primary cx-btn--block" onClick={onDemoOpen}>{copy.demoOpenLink}</button>}
        <button type="button" class="cx-btn cx-btn--block" disabled={wait > 0 || state.resending} onClick={onResend}>
          {wait > 0 ? fill(copy.sendAgainIn, { seconds: wait }) : copy.sendAgain}
        </button>
        <button type="button" class="cx-linkbtn" onClick={onOther}>{copy.otherEmail}</button>
      </div>
    </section>
  );
}

function ConfirmCard({ copy, state, onSubmit }: { copy: CreatorCopy; state: Extract<CreatorView, { view: 'confirmEmail' }>; onSubmit: (email: string) => void }): JSX.Element {
  const [email, setEmail] = useState('');
  return (
    <section class="cx-card">
      <div class="cx-stack">
        <h1 class="cx-h1">{copy.confirmTitle}</h1>
        <p class="cx-small cx-muted">{copy.confirmBody}</p>
      </div>
      <form class="cx-stack" noValidate onSubmit={(event) => { event.preventDefault(); if (isEmail(email)) onSubmit(email); }}>
        <Field id="confirm-email" label={copy.email} error={state.error ? copy.confirmError : null}>
          <input id="confirm-email" class="cx-input" type="email" name="email" autocomplete="email" inputMode="email" required value={email}
            aria-invalid={state.error ? 'true' : undefined} onInput={(event) => setEmail(event.currentTarget.value)} />
        </Field>
        <button type="submit" class="cx-btn cx-btn--primary cx-btn--block" disabled={state.working || !isEmail(email)}>{copy.continue}</button>
      </form>
    </section>
  );
}

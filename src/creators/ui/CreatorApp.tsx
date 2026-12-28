import type { JSX } from 'preact';
import { useEffect, useReducer, useRef, useState } from 'preact/hooks';
import type { CreatorCopy } from '../i18n';
import type { AssetSettings, Backend } from '../api/types';
import { drawableSettings } from '../logic/assetSettings';
import { creatorLinks } from '../logic/adminMachine';
import { isEmail } from '../logic/code';
import { creatorReducer, INITIAL_CREATOR_VIEW, resendWait, type CreatorView } from '../logic/creatorMachine';
import { fill } from '../logic/format';
import { AssetsView } from './Assets';
import { NumbersView } from './Numbers';
import { VideosView } from './Videos';
import { Brand, Field, NumbersFooter, siteUrlOf, Skeleton, useBackend, useHashView, type ShellProps } from './shared';

interface Props extends ShellProps {
  readonly copy: CreatorCopy;
  /** Path of this page under the base path, e.g. `/es/creators/`. The sign-in link returns here. */
  readonly pagePath: string;
  /** The page's language as the site names it, e.g. `es-es`. The backend words the creator's terms in it. */
  readonly locale: string;
}

const VIEWS = ['assets', 'videos'] as const;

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
  const { view, open, close } = useHashView(VIEWS);
  // Settings saved since the dashboard was loaded.
  const [savedAssets, setSavedAssets] = useState<AssetSettings | null>(null);
  const siteUrl = siteUrlOf(config, basePath);
  const returnUrl = `${window.location.origin}${basePath}${pagePath}`;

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
  const missing = signedIn ? !signedIn.dashboard : false;
  useEffect(() => {
    if (!email || (!missing && reload === 0)) return;
    let live = true;
    dispatch({ type: 'loadStarted' });
    backend.api.dashboard(locale).then(
      (dashboard) => {
        if (!live) return;
        dispatch({ type: 'loaded', dashboard });
        // Only creators set up on the admin page have a page here. Anyone else is not kept signed in.
        if (!dashboard.creator) void backend.auth.signOut();
      },
      () => { if (live) dispatch({ type: 'loadFailed' }); },
    );
    return () => { live = false; };
    // `missing` is derived from state this effect fills, so it is read here and not a dependency.
  }, [backend, email, reload, locale]);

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

  const { dashboard } = state;
  if (!dashboard) {
    return (
      <>
        {header}
        {state.failed
          ? <RetryNotice copy={copy} onRetry={() => setReload((count) => count + 1)} />
          : <Skeleton heights={[6, 3, 14, 30]} />}
      </>
    );
  }

  const { creator } = dashboard;
  const settings = drawableSettings(savedAssets ?? creator.assets);
  if (view === 'assets') {
    return <>{header}<AssetsView copy={copy} loadSet={backend.api.media} locale={locale} language={settings.language} editing={{ api: backend.api, settings, onSaved: setSavedAssets }} onBack={close} /></>;
  }
  if (view === 'videos') return <>{header}<VideosView videos={dashboard.report.videos} copy={copy} htmlLang={htmlLang} onBack={close} /></>;

  return (
    <>
      {header}
      <h1 class="cx-h1 cx-pad">{fill(copy.hi, { name: creator.name })}</h1>
      {state.failed && <RetryNotice copy={copy} onRetry={() => setReload((count) => count + 1)} />}
      <NumbersView code={creator.code} state={creator.state} numbers={dashboard} copy={copy} htmlLang={htmlLang}
        link={config.linksEnabled ? creatorLinks(siteUrl, creator.code).invite : null}
        pictures={{ loadSet: backend.api.media, language: settings.language, onOpen: () => open('assets') }} onOpenVideos={() => open('videos')} />
      <NumbersFooter copy={copy} />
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
  const notice = state.error === 'send_failed' ? copy.sendFailed : state.error === 'link_invalid' ? copy.linkInvalid : state.error === 'not_linked' ? copy.notLinkedTitle : null;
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

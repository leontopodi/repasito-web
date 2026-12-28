import type { JSX } from 'preact';
import { useCallback, useEffect, useState } from 'preact/hooks';
import { ApiError, type Backend, type ExampleDashboard } from '../api/types';
import type { CreatorCopy } from '../i18n';
import type { ExampleCopy } from '../i18n/example';
import { pictureLanguage } from '../logic/assets';
import { fill } from '../logic/format';
import { AssetsView } from './Assets';
import { NumbersView } from './Numbers';
import { VideosView } from './Videos';
import { Brand, Field, NumbersFooter, Skeleton, useBackend, useHashView, type ShellProps } from './shared';

interface Props extends ShellProps {
  readonly copy: CreatorCopy;
  readonly example: ExampleCopy;
  /** Path of this page under the base path. */
  readonly pagePath: string;
  readonly locale: string;
}

interface Login {
  readonly username: string;
  readonly password: string;
}

/** Kept until the tab is closed, so that a reload does not ask again. It opens nothing but the example. */
const LOGIN_KEY = 'repasito.creators.example';

function keptLogin(): Login | null {
  try {
    const value: unknown = JSON.parse(window.sessionStorage.getItem(LOGIN_KEY) ?? 'null');
    return typeof value === 'object' && value !== null && 'username' in value && 'password' in value
      ? { username: String(value.username), password: String(value.password) } : null;
  } catch {
    return null;
  }
}

function keepLogin(login: Login | null): void {
  try {
    if (login) window.sessionStorage.setItem(LOGIN_KEY, JSON.stringify(login));
    else window.sessionStorage.removeItem(LOGIN_KEY);
  } catch {
    // Private browsing: a reload asks for the login again.
  }
}

/**
 * The creator page with invented numbers, for creators who don't have a code yet. The numbers come from the backend
 * after a demo login: they follow the program's terms, which this public repository never states.
 */
export default function ExampleApp(props: Props): JSX.Element {
  const backend = useBackend(props.config);
  return (
    <main class="cx-phone" id="main">
      {backend.status === 'ready' ? <Example {...props} backend={backend.backend} /> : (
        <>
          <Header {...props} />
          {backend.status === 'failed' ? <p class="cx-notice cx-notice--error" role="alert">{props.copy.loadFailed}</p> : <Skeleton heights={[20]} />}
        </>
      )}
    </main>
  );
}

function Header({ iconUrl, basePath, pagePath, copy, example, onSignOut }: Props & { onSignOut?: () => void }): JSX.Element {
  return (
    <header class="cx-head">
      <Brand iconUrl={iconUrl} chip={onSignOut ? example.label : example.chip} tone="amber" href={`${basePath}${pagePath}`} />
      {onSignOut && <button type="button" class="cx-linkbtn cx-linkbtn--quiet" onClick={onSignOut}>{copy.signOut}</button>}
    </header>
  );
}

type SignInError = 'refused' | 'unavailable';

function Example({ backend, ...props }: Props & { backend: Backend }): JSX.Element {
  const { copy, example, htmlLang, locale } = props;
  const [opened, setOpened] = useState<{ readonly dashboard: ExampleDashboard; readonly login: Login } | null>(null);
  const [opening, setOpening] = useState(() => keptLogin() !== null);
  const [error, setError] = useState<SignInError | null>(null);
  const { view, open, close } = useHashView(['assets', 'videos'] as const);

  const signIn = async (login: Login): Promise<void> => {
    setOpening(true);
    setError(null);
    try {
      setOpened({ dashboard: await backend.api.exampleDashboard(login.username, login.password, locale), login });
      keepLogin(login);
    } catch (problem) {
      const refused = problem instanceof ApiError && problem.code === 'permission-denied';
      if (refused) keepLogin(null);
      setError(refused ? 'refused' : 'unavailable');
    }
    setOpening(false);
  };
  useEffect(() => {
    const login = keptLogin();
    if (login) void signIn(login);
  }, []);
  const signOut = (): void => { keepLogin(null); setOpened(null); setError(null); close(); };

  const loadSet = useCallback(async () => (opened ? backend.api.exampleMedia(opened.login.username, opened.login.password) : null), [backend, opened]);

  if (!opened) {
    return <><Header {...props} /><SignInCard copy={copy} example={example} error={error} working={opening} onSignIn={(login) => void signIn(login)} /></>;
  }
  const header = <Header {...props} onSignOut={signOut} />;
  const { dashboard } = opened, { creator } = dashboard, language = pictureLanguage(locale);
  if (view === 'assets') return <>{header}<AssetsView copy={copy} loadSet={loadSet} locale={locale} language={language} onBack={close} /></>;
  if (view === 'videos') return <>{header}<VideosView videos={dashboard.report.videos} copy={copy} htmlLang={htmlLang} onBack={close} /></>;
  return (
    <>
      {header}
      <h1 class="cx-h1 cx-pad">{fill(copy.hi, { name: creator.name })}</h1>
      <NumbersView code={creator.code} state="active" numbers={dashboard} copy={copy} htmlLang={htmlLang} link={null}
        pictures={{ loadSet, language, onOpen: () => open('assets') }} onOpenVideos={() => open('videos')} />
      <NumbersFooter copy={copy} />
    </>
  );
}

/** `?user=SALSABOB` fills in the username, so a creator only types the password. */
const usernameInAddress = (): string => new URLSearchParams(window.location.search).get('user') ?? '';

interface SignInProps {
  readonly copy: CreatorCopy;
  readonly example: ExampleCopy;
  readonly error: SignInError | null;
  readonly working: boolean;
  readonly onSignIn: (login: Login) => void;
}

function SignInCard({ copy, example, error, working, onSignIn }: SignInProps): JSX.Element {
  const [username, setUsername] = useState(usernameInAddress);
  const [password, setPassword] = useState('');
  // The password comes from a message and opens an example: it is shown as typed, and password managers are asked to leave it alone.
  const plain = { autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: false, required: true } as const;
  const refused = error === 'refused' ? 'true' : undefined;
  return (
    <section class="cx-card">
      <div class="cx-stack">
        <h1 class="cx-h1 cx-phrases">{example.title}</h1>
        <p class="cx-small cx-muted">{example.body}</p>
      </div>
      {error && <p class="cx-notice cx-notice--error" role="alert">{error === 'refused' ? example.signInError : copy.loadFailed}</p>}
      <form class="cx-stack" onSubmit={(event) => { event.preventDefault(); onSignIn({ username: username.trim(), password: password.trim() }); }}>
        <Field id="example-username" label={example.username} hint={example.usernameHint}>
          <input {...plain} id="example-username" class="cx-input" type="text" value={username} aria-describedby="example-username-note"
            aria-invalid={refused} onInput={(event) => setUsername(event.currentTarget.value)} />
        </Field>
        <Field id="example-password" label={example.password}>
          <input {...plain} id="example-password" class="cx-input" type="text" value={password} aria-invalid={refused} onInput={(event) => setPassword(event.currentTarget.value)} />
        </Field>
        <button type="submit" class="cx-btn cx-btn--primary cx-btn--block" disabled={working}>{example.signIn}</button>
      </form>
    </section>
  );
}

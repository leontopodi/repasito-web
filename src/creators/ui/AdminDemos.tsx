import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { ApiError, type CreatorsApi, type DemoLogin } from '../api/types';
import { creatorCodeProblem, normalizeCreatorCode } from '../logic/code';
import { formatCount, formatDate } from '../logic/format';
import { CopyButton, Field, Skeleton, StateChip } from './shared';

interface Props {
  readonly api: CreatorsApi;
  readonly htmlLang: string;
  /** The example page as a creator would type it, e.g. "repasito.app/creators/demo". */
  readonly page: string;
}

/** A password that was just made. It is shown until the page is left, and cannot be read again. */
interface Issued {
  readonly username: string;
  readonly password: string;
}

const LABELS = { active: 'Active', paused: 'Off', ended: 'Off' } as const;

/** The logins for the example page: who has one, whether they looked, and the way to switch one off. */
export function DemoLogins({ api, htmlLang, page }: Props): JSX.Element {
  const [demos, setDemos] = useState<readonly DemoLogin[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [working, setWorking] = useState(false);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [draft, setDraft] = useState({ username: '', name: '' });
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    let live = true;
    api.adminDemoList().then((list) => { if (live) setDemos(list.demos); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [api]);

  const saved = (login: DemoLogin): void => setDemos((current) => [login, ...(current ?? []).filter((entry) => entry.username !== login.username)]
    .sort((a, b) => b.createdAt - a.createdAt || a.username.localeCompare(b.username)));
  const run = async (action: () => Promise<void>): Promise<boolean> => {
    setWorking(true);
    setFailed(false);
    try {
      await action();
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'invalid') setInvalid(true);
      else setFailed(true);
      return false;
    } finally {
      setWorking(false);
    }
  };
  const issue = (input: { username: string; name?: string }): Promise<boolean> => run(async () => {
    const { login, password } = await api.adminDemoIssue(input);
    saved(login);
    setIssued({ username: login.username, password });
  });
  const add = async (event: Event): Promise<void> => {
    event.preventDefault();
    const username = normalizeCreatorCode(draft.username), name = draft.name.trim();
    if (creatorCodeProblem(username) || !name) { setInvalid(true); return; }
    if (await issue({ username, name })) setDraft({ username: '', name: '' });
  };
  const edit = (patch: Partial<typeof draft>): void => { setDraft({ ...draft, ...patch }); setInvalid(false); };

  return (
    <section class="cx-card">
      <div class="cx-stack cx-stack--tight">
        <h2 class="cx-h2">Example page logins</h2>
        <p class="cx-small cx-muted">One per creator, for {page}. It shows invented numbers with the username as their code. Switch a login off when it gets around.</p>
      </div>
      {failed && <p class="cx-notice cx-notice--error" role="alert">That did not work. Try again.</p>}
      {issued && (
        <div class="cx-notice cx-notice--ok cx-row" role="status">
          <span>{issued.username}: <strong>{issued.password}</strong> (shown only now)</span>
          <CopyButton class="cx-btn cx-btn--small" text={`${page}\nUsername: ${issued.username}\nPassword: ${issued.password}`} label="Copy login" copiedLabel="Copied" />
        </div>
      )}
      {demos === null && !failed ? <Skeleton heights={[6]} /> : (
        <div>
          {(demos ?? []).map((demo) => (
            <div class="cx-line cx-line--tall cx-row" key={demo.username}>
              <div class="cx-stack cx-stack--tight">
                <span class="cx-row cx-row--start"><strong>{demo.username}</strong><StateChip state={demo.state === 'active' ? 'active' : 'paused'} labels={LABELS} /></span>
                <span class="cx-tiny cx-muted">
                  {demo.name}{demo.instagram ? ` (@${demo.instagram})` : ''}, {demo.openedAt === null ? 'never opened' : `opened ${formatCount(demo.openings, htmlLang)} times, last on ${formatDate(demo.openedAt, htmlLang)}`}
                </span>
              </div>
              <div class="cx-row">
                <button type="button" class="cx-btn cx-btn--small" disabled={working} onClick={() => void issue({ username: demo.username })}>New password</button>
                <button type="button" class="cx-btn cx-btn--small" disabled={working}
                  onClick={() => void run(async () => saved((await api.adminDemoState(demo.username, demo.state === 'active' ? 'off' : 'active')).login))}>
                  {demo.state === 'active' ? 'Switch off' : 'Switch on'}
                </button>
              </div>
            </div>
          ))}
          {demos?.length === 0 && <p class="cx-small cx-muted">No logins yet. The outreach job makes one when it sends an example page to a creator.</p>}
        </div>
      )}
      <form class="cx-demo-form cx-divider" noValidate onSubmit={(event) => void add(event)}>
        <Field id="demo-username" label="Example code" error={invalid ? 'Enter a code of 4 to 16 letters or numbers, and a name.' : null}>
          <input id="demo-username" class="cx-input" type="text" autocomplete="off" autocapitalize="characters" spellcheck={false} value={draft.username} onInput={(event) => edit({ username: event.currentTarget.value })} />
        </Field>
        <Field id="demo-name" label="First name">
          <input id="demo-name" class="cx-input" type="text" autocomplete="off" value={draft.name} onInput={(event) => edit({ name: event.currentTarget.value })} />
        </Field>
        <button type="submit" class="cx-btn" disabled={working}>Make a login</button>
      </form>
    </section>
  );
}

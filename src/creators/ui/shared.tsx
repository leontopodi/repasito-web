import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { CreatorsConfig } from '../config';
import { loadBackend } from '../api';
import type { Backend, CreatorState } from '../api/types';
import type { CreatorCopy } from '../i18n';

export interface ShellProps {
  readonly config: CreatorsConfig;
  /** BCP 47 tag of the page, for number and date formatting. */
  readonly htmlLang: string;
  readonly iconUrl: string;
  /** Base path the site is served under, without a trailing slash; empty at the root. */
  readonly basePath: string;
}

/** Origin and base path the page is running on. Demo builds show the public address in links. */
export function siteUrlOf(config: CreatorsConfig, basePath: string): string {
  return config.demo ? 'https://repasito.app' : `${window.location.origin}${basePath}`;
}

export type BackendState = { readonly status: 'loading' } | { readonly status: 'ready'; readonly backend: Backend } | { readonly status: 'failed' };

export function useBackend(config: CreatorsConfig): BackendState {
  const [state, setState] = useState<BackendState>({ status: 'loading' });
  useEffect(() => {
    let live = true;
    loadBackend(config).then(
      (backend) => { if (live) setState({ status: 'ready', backend }); },
      () => { if (live) setState({ status: 'failed' }); },
    );
    return () => { live = false; };
  }, [config]);
  return state;
}

export function Brand({ iconUrl, chip, href, tone }: { iconUrl: string; chip: string; href: string; tone?: 'amber' }): JSX.Element {
  return (
    <a class="cx-brand" href={href}>
      <img src={iconUrl} alt="" width="30" height="30" />
      <strong>RePasito</strong>
      <span class={tone ? `cx-chip cx-chip--${tone}` : 'cx-chip'}>{chip}</span>
    </a>
  );
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

interface CopyButtonProps {
  readonly text: string;
  readonly label: string;
  readonly copiedLabel: string;
  readonly class?: string;
}

/** Copies on click and says so in place for two seconds. When the clipboard is refused the label stays, so nothing false is shown. */
export function CopyButton({ text, label, copiedLabel, class: className = 'cx-btn' }: CopyButtonProps): JSX.Element {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const onClick = async (): Promise<void> => {
    if (!(await copyText(text))) return;
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button type="button" class={className} onClick={onClick}>
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  );
}

export function StateChip({ state, labels }: { state: CreatorState; labels: Readonly<Record<CreatorState, string>> }): JSX.Element {
  return (
    <span class={state === 'active' ? 'cx-chip' : 'cx-chip cx-chip--muted'}>
      <span class="cx-chip__dot" aria-hidden="true" />
      {labels[state]}
    </span>
  );
}

interface FieldProps {
  readonly id: string;
  readonly label: string;
  readonly hint?: ComponentChildren;
  readonly error?: string | null;
  readonly children: ComponentChildren;
}

export function Field({ id, label, hint, error, children }: FieldProps): JSX.Element {
  return (
    <div class="cx-field">
      <label for={id}>{label}</label>
      {children}
      {error ? <span class="cx-hint cx-hint--bad" id={`${id}-note`} role="alert">{error}</span> : hint ? <span class="cx-hint" id={`${id}-note`}>{hint}</span> : null}
    </div>
  );
}

interface DialogProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ComponentChildren;
}

/** A modal on the native dialog element: focus is trapped and Escape closes it. */
export function Dialog({ title, onClose, children }: DialogProps): JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog class="cx-dialog" ref={ref} aria-label={title} onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <div class="cx-stack">
        <h2 class="cx-h2">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export function Skeleton({ heights }: { heights: readonly number[] }): JSX.Element {
  return (
    <div class="cx-stack" aria-hidden="true">
      {heights.map((height, index) => <div class="cx-skeleton" style={{ height: `${height}rem` }} key={index} />)}
    </div>
  );
}

export function CheckIcon(): JSX.Element {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M2.5 7.5l3 3 6-7" />
    </svg>
  );
}

/** Points down on a closed row and up on an open one. */
export function Chevron({ open }: { open: boolean }): JSX.Element {
  return (
    <svg class="cx-chevron" data-open={open || undefined} aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M2.5 5 7 9.5 11.5 5" />
    </svg>
  );
}

/** A second view of a page, kept in the address (`#videos`) so the browser's Back button leaves it. */
export function useHashView<Name extends string>(names: readonly Name[]): { readonly view: Name | null; readonly open: (name: Name) => void; readonly close: () => void } {
  const read = (): Name | null => names.find((name) => window.location.hash === `#${name}`) ?? null;
  const [view, setView] = useState<Name | null>(read);
  useEffect(() => {
    const sync = (): void => setView(read());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
    // The names are the same on every render of a page.
  }, []);
  return {
    view,
    open: (name) => { window.location.hash = name; window.scrollTo(0, 0); },
    close: () => { window.history.replaceState(null, '', window.location.pathname + window.location.search); setView(null); window.scrollTo(0, 0); },
  };
}

const RATES_URL = 'https://www.exchangerate-api.com';
const CONTACT = 'creators@repasito.app';

/** The end of a creator's page: how fresh the numbers are, what is never shown, and who to ask. */
export function NumbersFooter({ copy }: { copy: CreatorCopy }): JSX.Element {
  const [before, after] = copy.questions.split('{email}');
  return (
    <footer class="cx-footer cx-pad">
      <p>{copy.totalsNote}</p>
      <p>{before}<a href={`mailto:${CONTACT}`}>{CONTACT}</a>{after}</p>
      <p><a href={RATES_URL} rel="noopener">{copy.rates}</a></p>
    </footer>
  );
}

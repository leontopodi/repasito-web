import type { JSX, TargetedEvent } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { ApiError, type AdminCreator, type CodeCheck, type CodeProblem, type CreatorOffer, type CreatorsApi, type ShareMonths } from '../api/types';
import { creatorCodeProblem, creatorSlug, isEmail, normalizeCreatorCode, normalizeInstagram } from '../logic/code';
import { formatMoney } from '../logic/format';
import { CheckIcon, Dialog, Field } from './shared';

const CODE_PROBLEMS: Readonly<Record<CodeProblem, string>> = {
  format: '4 to 16 letters and numbers.',
  reserved: 'That word is reserved.',
  invite_form: 'That looks like an invite code. Pick another.',
  taken: 'That code is taken.',
};

const MONTH_OPTIONS: readonly { readonly value: string; readonly months: ShareMonths; readonly label: string }[] = [
  { value: '12', months: 12, label: '12 months' },
  { value: '24', months: 24, label: '24 months' },
  { value: 'all', months: null, label: 'Every payment' },
];

const monthsValue = (months: ShareMonths): string => (months === null ? 'all' : String(months));
const monthsOf = (value: string): ShareMonths => MONTH_OPTIONS.find((option) => option.value === value)?.months ?? 12;

/** A whole percent from 1 to 100, or null. */
export function parseShare(raw: string): number | null {
  if (!/^\d{1,3}$/.test(raw.trim())) return null;
  const share = Number(raw);
  return share >= 1 && share <= 100 ? share : null;
}

interface DetailsValue {
  readonly name: string;
  readonly email: string;
  readonly instagram: string;
  readonly share: string;
  readonly months: string;
}

interface DetailsErrors {
  readonly name: string | null;
  readonly email: string | null;
  readonly instagram: string | null;
  readonly share: string | null;
}

function detailsErrors(value: DetailsValue): DetailsErrors {
  const name = value.name.trim();
  return {
    name: name.length >= 1 && name.length <= 60 ? null : 'Enter a name, 60 characters at most.',
    email: isEmail(value.email) ? null : 'Enter a valid email address.',
    instagram: normalizeInstagram(value.instagram) === null ? 'Letters, numbers, dots and underscores only.' : null,
    share: parseShare(value.share) === null ? 'A whole number from 1 to 100.' : null,
  };
}

const hasError = (errors: DetailsErrors): boolean => Object.values(errors).some(Boolean);

interface DetailsFieldsProps {
  readonly value: DetailsValue;
  readonly onChange: (value: DetailsValue) => void;
  readonly errors: DetailsErrors | null;
  readonly firstName: string;
}

function DetailsFields({ value, onChange, errors, firstName }: DetailsFieldsProps): JSX.Element {
  const set = (key: keyof DetailsValue) => (event: TargetedEvent<HTMLInputElement | HTMLSelectElement>): void =>
    onChange({ ...value, [key]: event.currentTarget.value });
  const who = firstName || 'The creator';
  return (
    <>
      <Field id="creator-name" label="Name" error={errors?.name}>
        <input id="creator-name" class="cx-input" type="text" autocomplete="off" maxLength={60} value={value.name} aria-invalid={errors?.name ? 'true' : undefined} onInput={set('name')} />
      </Field>
      <Field id="creator-email" label="Email" error={errors?.email} hint={`${who} signs in with this and gets the invitation here.`}>
        <input id="creator-email" class="cx-input" type="email" autocomplete="off" inputMode="email" value={value.email} aria-invalid={errors?.email ? 'true' : undefined} onInput={set('email')} />
      </Field>
      <Field id="creator-instagram" label="Instagram" error={errors?.instagram}>
        <input id="creator-instagram" class="cx-input" type="text" autocomplete="off" autoCapitalize="none" placeholder="@handle" value={value.instagram} aria-invalid={errors?.instagram ? 'true' : undefined} onInput={set('instagram')} />
      </Field>
      <div class="cx-stack" style={{ gap: '0.4rem' }}>
        <div class="cx-grid2" style={{ gap: '0.75rem' }}>
          <Field id="creator-share" label="Share (%)" error={errors?.share}>
            <input id="creator-share" class="cx-input" type="text" inputMode="numeric" autocomplete="off" value={value.share} aria-invalid={errors?.share ? 'true' : undefined} onInput={set('share')} />
          </Field>
          <Field id="creator-months" label="For how long">
            <select id="creator-months" class="cx-input" value={value.months} onChange={set('months')}>
              {MONTH_OPTIONS.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
            </select>
          </Field>
        </div>
        <span class="cx-hint">Of what RePasito receives after tax and store fees, counted from each subscriber's first payment. It applies to subscribers who join from now on.</span>
      </div>
    </>
  );
}

interface AddProps {
  readonly api: CreatorsApi;
  readonly offer: CreatorOffer;
  readonly links: (slug: string) => { readonly invite: string };
  readonly onCreated: (creator: AdminCreator) => void;
}

type CodeStatus = { readonly kind: 'idle' } | { readonly kind: 'checking' } | { readonly kind: 'done'; readonly check: CodeCheck } | { readonly kind: 'failed' };

export function AddCreatorForm({ api, offer, links, onCreated }: AddProps): JSX.Element {
  const [code, setCode] = useState('');
  const [details, setDetails] = useState<DetailsValue>({ name: '', email: '', instagram: '', share: '', months: '12' });
  const [status, setStatus] = useState<CodeStatus>({ kind: 'idle' });
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const normalized = normalizeCreatorCode(code);
  const localProblem = normalized ? creatorCodeProblem(normalized) : null;

  // Ask the server once typing pauses; a newer keystroke cancels the older answer.
  useEffect(() => {
    if (!normalized || localProblem) { setStatus({ kind: 'idle' }); return; }
    let live = true;
    setStatus({ kind: 'checking' });
    const timer = window.setTimeout(() => {
      api.adminCheckCode(normalized).then(
        (check) => { if (live) setStatus({ kind: 'done', check }); },
        () => { if (live) setStatus({ kind: 'failed' }); },
      );
    }, 350);
    return () => { live = false; window.clearTimeout(timer); };
  }, [api, normalized, localProblem]);

  const errors = detailsErrors(details);
  const serverProblem = status.kind === 'done' && !status.check.available ? status.check.reason ?? 'taken' : null;
  const codeProblem = localProblem ?? serverProblem;
  const codeFree = status.kind === 'done' && status.check.available && status.check.code === normalized;
  const valid = codeFree && !hasError(errors);

  const submit = async (event: Event): Promise<void> => {
    event.preventDefault();
    setSubmitted(true);
    const share = parseShare(details.share);
    const instagram = normalizeInstagram(details.instagram);
    if (!valid || share === null || instagram === null) return;
    setSaving(true);
    setSaveError(null);
    try {
      onCreated(await api.adminCreate({
        code: normalized, name: details.name.trim(), email: details.email.trim().toLowerCase(), instagram, sharePercent: share, shareMonths: monthsOf(details.months),
      }));
    } catch (error) {
      setSaveError(error instanceof ApiError && error.code === 'invalid'
        ? 'The code or the email is already in use. Check both and try again.'
        : 'The creator was not added. Check your connection and try again.');
      setSaving(false);
    }
  };

  const codeNote = codeProblem && (submitted || normalized.length >= 4 || localProblem !== 'format')
    ? <span class="cx-hint cx-hint--bad" role="alert">{CODE_PROBLEMS[codeProblem]}</span>
    : codeFree
      ? <span class="cx-hint cx-hint--ok" role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}><CheckIcon />{normalized} is free</span>
      : status.kind === 'failed'
        ? <span class="cx-hint cx-hint--bad" role="alert">The code could not be checked. Check your connection.</span>
        : <span class="cx-hint">{CODE_PROBLEMS.format}</span>;
  const firstName = details.name.trim().split(/\s+/)[0] ?? '';

  return (
    <>
      <h1 class="cx-h1 cx-pad">Add a creator</h1>
      <form class="cx-card" noValidate onSubmit={(event) => void submit(event)}>
        <div class="cx-field">
          <label for="creator-code">Code</label>
          <input id="creator-code" class="cx-input cx-input--code" type="text" autocomplete="off" autoCapitalize="characters" spellcheck={false} maxLength={24}
            value={code} aria-invalid={codeProblem ? 'true' : undefined} onInput={(event) => setCode(event.currentTarget.value)} />
          {codeNote}
        </div>
        <DetailsFields value={details} onChange={setDetails} errors={submitted ? errors : null} firstName={firstName} />
        <div class="cx-soft">
          <div class="cx-stack cx-stack--tight"><span class="cx-label">Their followers get</span><span class="cx-strong">{offer.trialDays} days free, then {offer.percent}% off their first year</span></div>
          <div class="cx-stack cx-stack--tight"><span class="cx-label">Their link</span><span class="cx-strong cx-break">{links(creatorSlug(normalized || 'code')).invite}</span></div>
        </div>
        {saveError && <p class="cx-notice cx-notice--error" role="alert">{saveError}</p>}
        <button type="submit" class="cx-btn cx-btn--primary cx-btn--block" disabled={saving || (submitted && !valid)}>Add creator and send invitation</button>
      </form>
    </>
  );
}

interface EditProps {
  readonly api: CreatorsApi;
  readonly creator: AdminCreator;
  readonly onClose: () => void;
  readonly onSaved: () => void;
}

export function EditCreatorDialog({ api, creator, onClose, onSaved }: EditProps): JSX.Element {
  const [details, setDetails] = useState<DetailsValue>({
    name: creator.name, email: creator.email, instagram: creator.instagram ? `@${creator.instagram}` : '', share: String(creator.sharePercent), months: monthsValue(creator.shareMonths),
  });
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const errors = detailsErrors(details);

  const submit = async (event: Event): Promise<void> => {
    event.preventDefault();
    setSubmitted(true);
    const share = parseShare(details.share);
    const instagram = normalizeInstagram(details.instagram);
    if (hasError(errors) || share === null || instagram === null) return;
    setSaving(true);
    setFailed(false);
    try {
      await api.adminUpdate(creator.id, { name: details.name.trim(), email: details.email.trim().toLowerCase(), instagram, sharePercent: share, shareMonths: monthsOf(details.months) });
      onSaved();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <Dialog title={`Edit ${creator.name}`} onClose={onClose}>
      <form noValidate onSubmit={(event) => void submit(event)}>
        <DetailsFields value={details} onChange={setDetails} errors={submitted ? errors : null} firstName={details.name.trim().split(/\s+/)[0] ?? ''} />
        {failed && <p class="cx-notice cx-notice--error" role="alert">Not saved. The email may belong to another creator.</p>}
        <div class="cx-grid2">
          <button type="button" class="cx-btn" onClick={onClose}>Cancel</button>
          <button type="submit" class="cx-btn cx-btn--primary" disabled={saving}>Save</button>
        </div>
      </form>
    </Dialog>
  );
}

interface PayoutProps {
  readonly api: CreatorsApi;
  readonly creator: AdminCreator;
  readonly htmlLang: string;
  readonly onClose: () => void;
  readonly onPaid: () => void;
  /** Closing after the server refused a stale amount: the caller closes the dialog and reloads the creator. */
  readonly onStale: () => void;
}

const isoDay = (time: number): string => new Date(time).toISOString().slice(0, 10);

export function PayoutDialog({ api, creator, htmlLang, onClose, onPaid, onStale }: PayoutProps): JSX.Element {
  const [day, setDay] = useState(() => isoDay(Date.now()));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<'stale' | 'failed' | null>(null);
  const paidAt = Date.parse(`${day}T12:00:00Z`);
  const dayValid = Number.isFinite(paidAt) && paidAt <= Date.now() + 86_400_000;

  const submit = async (event: Event): Promise<void> => {
    event.preventDefault();
    if (!dayValid) return;
    setSaving(true);
    setError(null);
    try {
      await api.adminRecordPayout(creator.id, creator.owedCents, paidAt, note.trim());
      onPaid();
    } catch (failure) {
      setError(failure instanceof ApiError && failure.code === 'stale' ? 'stale' : 'failed');
      setSaving(false);
    }
  };

  return (
    <Dialog title={`Pay out ${creator.name}`} onClose={onClose}>
      <form noValidate onSubmit={(event) => void submit(event)}>
        <div class="cx-stack cx-stack--tight">
          <span class="cx-small cx-muted">Amount</span>
          <span class="cx-num--tile">{formatMoney(creator.owedCents, htmlLang)}</span>
          <span class="cx-hint">Record this after you have sent the money. It marks everything owed today as paid.</span>
        </div>
        <Field id="payout-day" label="Paid on" error={dayValid ? null : 'Pick a date that is not in the future.'}>
          <input id="payout-day" class="cx-input" type="date" value={day} max={isoDay(Date.now())} onInput={(event) => setDay(event.currentTarget.value)} />
        </Field>
        <Field id="payout-note" label="Note" hint="For example the payment reference.">
          <input id="payout-note" class="cx-input" type="text" maxLength={200} autocomplete="off" value={note} onInput={(event) => setNote(event.currentTarget.value)} />
        </Field>
        {error === 'stale' && <p class="cx-notice cx-notice--error" role="alert">The amount owed has changed. Close this to see the new amount, then try again.</p>}
        {error === 'failed' && <p class="cx-notice cx-notice--error" role="alert">The payout was not recorded. Try again.</p>}
        <div class="cx-grid2">
          <button type="button" class="cx-btn" onClick={error === 'stale' ? onStale : onClose}>{error === 'stale' ? 'Close' : 'Cancel'}</button>
          <button type="submit" class="cx-btn cx-btn--primary" disabled={saving || !dayValid || error === 'stale'}>Record payout</button>
        </div>
      </form>
    </Dialog>
  );
}

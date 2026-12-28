import type { JSX, TargetedEvent } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { ApiError, type AdminCreator, type AssetSettings, type CodeCheck, type CodeProblem, type CreatorOffer, type CreatorsApi } from '../api/types';
import { DEFAULT_ASSET_SETTINGS, describeSettings, drawableSettings, languageChoices, priceCountryChoices, styleChoices, type Choice } from '../logic/assetSettings';
import { creatorCodeProblem, isEmail, normalizeCreatorCode, normalizeInstagram } from '../logic/code';
import { followerDeal, formatMoney } from '../logic/format';
import { CheckIcon, Dialog, Field } from './shared';

const CODE_PROBLEMS: Readonly<Record<CodeProblem, string>> = {
  format: '4 to 16 letters and numbers.',
  reserved: 'That word is reserved.',
  invite_form: 'That looks like an invite code. Pick another.',
  taken: 'That code is taken.',
};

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
  /** Empty means: not chosen here. On the add form the creator database, or else the default, then decides. */
  readonly style: string;
  readonly language: string;
  readonly priceCountry: string;
}

const ASSET_FIELDS: readonly { readonly key: keyof AssetSettings; readonly label: string; readonly choices: readonly Choice[] }[] = [
  { key: 'style', label: 'Dance style', choices: styleChoices() },
  { key: 'language', label: 'Language', choices: languageChoices() },
  { key: 'priceCountry', label: 'Prices and currency', choices: priceCountryChoices('en') },
];

/** The settings chosen in the form; one left on "automatic" is not in the answer. */
function chosenAssets(value: DetailsValue): Partial<AssetSettings> {
  return Object.fromEntries(ASSET_FIELDS.map(({ key }) => [key, value[key]]).filter(([, chosen]) => chosen !== ''));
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
  /** On the add form: what a setting left on "automatic" will be, as far as it is known. */
  readonly automatic?: string;
}

function DetailsFields({ value, onChange, errors, firstName, automatic }: DetailsFieldsProps): JSX.Element {
  const set = (key: 'name' | 'email' | 'instagram' | 'share') => (event: TargetedEvent<HTMLInputElement>): void =>
    onChange({ ...value, [key]: event.currentTarget.value });
  const who = firstName || 'The creator';
  return (
    <>
      <Field id="creator-name" label="Name" error={errors?.name}>
        <input id="creator-name" class="cx-input" type="text" autocomplete="off" maxLength={60} value={value.name} aria-invalid={errors?.name ? 'true' : undefined} onInput={set('name')} />
      </Field>
      <Field id="creator-email" label="Email" error={errors?.email} hint={`${who} signs in to the creator page with this address.`}>
        <input id="creator-email" class="cx-input" type="email" autocomplete="off" inputMode="email" value={value.email} aria-invalid={errors?.email ? 'true' : undefined} onInput={set('email')} />
      </Field>
      <Field id="creator-instagram" label="Instagram" error={errors?.instagram}>
        <input id="creator-instagram" class="cx-input" type="text" autocomplete="off" autoCapitalize="none" placeholder="@handle" value={value.instagram} aria-invalid={errors?.instagram ? 'true' : undefined} onInput={set('instagram')} />
      </Field>
      <div class="cx-stack" style={{ gap: '0.4rem' }}>
        <Field id="creator-share" label="Share (%)" error={errors?.share}>
          <input id="creator-share" class="cx-input" type="text" inputMode="numeric" autocomplete="off" value={value.share} aria-invalid={errors?.share ? 'true' : undefined} onInput={set('share')} />
        </Field>
        <span class="cx-hint">It applies to subscribers who join from now on.</span>
      </div>
      <fieldset class="cx-stack" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend class="cx-label" style={{ padding: 0 }}>Their screenshots and recording</legend>
        <span class="cx-hint">The songs on the home screen, the app language and the prices shown. {who} can change these on the creator page.</span>
        {ASSET_FIELDS.map(({ key, label, choices }) => (
          <Field key={key} id={`creator-${key}`} label={label}>
            <select id={`creator-${key}`} class="cx-input" value={value[key]} onChange={(event) => onChange({ ...value, [key]: event.currentTarget.value })}>
              {automatic !== undefined && <option value="">Automatic</option>}
              {choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
            </select>
          </Field>
        ))}
        {automatic !== undefined && <span class="cx-hint" role="status">{automatic}</span>}
      </fieldset>
    </>
  );
}

interface AddProps {
  readonly api: CreatorsApi;
  /** The follower deal and bio link once they are live. */
  readonly offer: CreatorOffer;
  readonly linksEnabled: boolean;
  readonly links: (code: string) => { readonly invite: string };
  readonly onCreated: (creator: AdminCreator) => void;
}

type LeadStatus = { readonly kind: 'none' } | { readonly kind: 'looking' } | { readonly kind: 'failed' } | { readonly kind: 'done'; readonly found: Partial<AssetSettings> };

/** What "Automatic" will give: the creator database's answer for the handle, completed with the defaults. */
function automaticNote(lead: LeadStatus, handle: string): string {
  const fallback = describeSettings(DEFAULT_ASSET_SETTINGS, 'en');
  if (lead.kind === 'none') return `Automatic uses the creator database, by Instagram handle. Without a handle: ${fallback}.`;
  if (lead.kind === 'looking') return `Looking up @${handle} in the creator database…`;
  if (lead.kind === 'failed') return 'The creator database could not be read. Automatic settings are filled in when you add the creator.';
  if (Object.keys(lead.found).length === 0) return `@${handle} is not in the creator database. Automatic: ${fallback}.`;
  return `Automatic, from the creator database: ${describeSettings(drawableSettings(lead.found), 'en')}.`;
}

type CodeStatus = { readonly kind: 'idle' } | { readonly kind: 'checking' } | { readonly kind: 'done'; readonly check: CodeCheck } | { readonly kind: 'failed' };

export function AddCreatorForm({ api, offer, linksEnabled, links, onCreated }: AddProps): JSX.Element {
  const [code, setCode] = useState('');
  const [details, setDetails] = useState<DetailsValue>({ name: '', email: '', instagram: '', share: '', style: '', language: '', priceCountry: '' });
  const [status, setStatus] = useState<CodeStatus>({ kind: 'idle' });
  const [lead, setLead] = useState<LeadStatus>({ kind: 'none' });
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

  // Look the handle up in the creator database once typing pauses.
  const handle = normalizeInstagram(details.instagram) ?? '';
  useEffect(() => {
    if (!handle) { setLead({ kind: 'none' }); return; }
    let live = true;
    setLead({ kind: 'looking' });
    const timer = window.setTimeout(() => {
      api.adminLead(handle).then(
        (found) => { if (live) setLead({ kind: 'done', found }); },
        () => { if (live) setLead({ kind: 'failed' }); },
      );
    }, 450);
    return () => { live = false; window.clearTimeout(timer); };
  }, [api, handle]);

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
        code: normalized, name: details.name.trim(), email: details.email.trim().toLowerCase(), instagram, sharePercent: share, ...chosenAssets(details),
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
        <DetailsFields value={details} onChange={setDetails} errors={submitted ? errors : null} firstName={firstName} automatic={automaticNote(lead, handle)} />
        <div class="cx-soft">
          <div class="cx-stack cx-stack--tight"><span class="cx-label">Their followers get</span><span class="cx-strong">{followerDeal(offer)}</span></div>
          {linksEnabled && <div class="cx-stack cx-stack--tight"><span class="cx-label">Their link</span><span class="cx-strong cx-break">{links(normalized || 'CODE').invite}</span></div>}
        </div>
        {saveError && <p class="cx-notice cx-notice--error" role="alert">{saveError}</p>}
        <button type="submit" class="cx-btn cx-btn--primary cx-btn--block" disabled={saving || (submitted && !valid)}>Add creator</button>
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
    name: creator.name, email: creator.email, instagram: creator.instagram ? `@${creator.instagram}` : '', share: String(creator.sharePercent), ...drawableSettings(creator),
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
      await api.adminUpdate(creator.id, { name: details.name.trim(), email: details.email.trim().toLowerCase(), instagram, sharePercent: share, ...chosenAssets(details) });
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

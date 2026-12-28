import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { AssetSettings, CreatorsApi, MediaSet } from '../api/types';
import type { CreatorCopy } from '../i18n';
import { fill } from '../logic/format';
import { ASSET_VARIANTS, assetSet, availableVariant, drawnWith, initialLanguage, parseManifest, savingUrl, type AssetManifest, type AssetVariant } from '../logic/assets';
import { languageChoices, priceCountryChoices, sameSettings, styleChoices, type Choice } from '../logic/assetSettings';
import { Chevron, Field, Skeleton } from './shared';

/** Where a creator's own choices for their set are read and saved. */
interface Editing {
  readonly api: CreatorsApi;
  /** The settings as last saved. */
  readonly settings: AssetSettings;
  readonly onSaved: (settings: AssetSettings) => void;
}

/** Gets the set from the backend. Keep the same function between renders: a new one loads again. */
export type LoadSet = () => Promise<MediaSet | null>;

interface Props {
  readonly copy: CreatorCopy;
  readonly loadSet: LoadSet;
  /** The page's language. */
  readonly locale: string;
  /** The language wanted for the pictures. */
  readonly language: string;
  /** Left out on the example page: there is nothing to choose there. */
  readonly editing?: Editing;
  readonly onBack: () => void;
}

type Load = { readonly status: 'loading' } | { readonly status: 'missing' } | { readonly status: 'failed' } | { readonly status: 'ready'; readonly manifest: AssetManifest; readonly base: string };

/** @param wanted nothing is loaded while this is false */
function useSet(loadSet: LoadSet, wanted: boolean): readonly [Load, () => void] {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    setLoad({ status: 'loading' });
    loadSet().then((set): Load => {
      const manifest = set && parseManifest(set.manifest);
      return manifest ? { status: 'ready', manifest, base: set.base } : { status: 'missing' };
    }).catch((): Load => ({ status: 'failed' })).then((next) => { if (live) setLoad(next); });
    return () => { live = false; };
  }, [loadSet, attempt, wanted]);
  return [load, () => setAttempt((count) => count + 1)];
}

/** The last pictures of every set show the code being entered: the plans, the code typed in, and the discounted plan. */
const PREVIEWED = 3;

interface PicturesProps {
  readonly copy: CreatorCopy;
  readonly loadSet: LoadSet;
  readonly language: string;
  readonly onOpen: () => void;
}

/** The lower part of the code card, closed at first. Opened, it shows three of the pictures and the way to all of them. */
export function FollowerPictures({ copy, loadSet, language, onOpen }: PicturesProps): JSX.Element {
  const [open, setOpen] = useState(false);
  const [load] = useSet(loadSet, open);
  const stills = load.status === 'ready' ? assetSet(load.manifest, initialLanguage(load.manifest, language), 'arrows', load.base).stills : [];
  const shown = stills.slice(-PREVIEWED);
  return (
    <div class="cx-card__foot">
      <button type="button" class="cx-disclosure" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{copy.assetsWhere}</span><Chevron open={open} />
      </button>
      {open && (
        <div class="cx-stack cx-disclosure__body">
          {load.status === 'loading' ? <Skeleton heights={[10]} /> : shown.length > 0 && (
            <div class="cx-thumbs">{shown.map((still, index) => <img key={still} src={still} alt={`${copy.assetsScreenshots} ${index + 1}`} width="480" height="700" />)}</div>
          )}
          <button type="button" class="cx-linkbtn" onClick={onOpen}>{copy.assetsAll}</button>
        </div>
      )}
    </div>
  );
}

interface SettingsProps extends Editing {
  readonly copy: CreatorCopy;
  readonly locale: string;
  /** The set shown was drawn with other settings. */
  readonly redrawing: boolean;
}

/** The creator's three choices. Saving them has the set drawn again. */
function SettingsCard({ api, copy, locale, settings, onSaved, redrawing }: SettingsProps): JSX.Element {
  const [draft, setDraft] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => setDraft(settings), [settings]);

  const fields: readonly { readonly key: keyof AssetSettings; readonly label: string; readonly choices: readonly Choice[] }[] = [
    { key: 'style', label: copy.assetsStyle, choices: styleChoices(copy.assetsStyleMixed) },
    { key: 'language', label: copy.assetsLanguage, choices: languageChoices() },
    { key: 'priceCountry', label: copy.assetsPrices, choices: priceCountryChoices(locale) },
  ];
  const changed = !sameSettings(draft, settings);
  const save = async (event: Event): Promise<void> => {
    event.preventDefault();
    setSaving(true);
    setFailed(false);
    try {
      onSaved(await api.saveAssets(draft));
    } catch {
      setFailed(true);
    }
    setSaving(false);
  };

  return (
    <form class="cx-card" noValidate onSubmit={(event) => void save(event)}>
      <p class="cx-small cx-muted">{copy.assetsSettingsHint}</p>
      {fields.map(({ key, label, choices }) => (
        <Field key={key} id={`assets-${key}`} label={label}>
          <select id={`assets-${key}`} class="cx-input" value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: event.currentTarget.value })}>
            {choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
          </select>
        </Field>
      ))}
      {failed && <p class="cx-notice cx-notice--error" role="alert">{copy.assetsSaveFailed}</p>}
      {!changed && redrawing && <p class="cx-notice" role="status">{copy.assetsRedrawing}</p>}
      <button type="submit" class="cx-btn cx-btn--primary cx-btn--block" disabled={saving || !changed}>{copy.assetsSave}</button>
    </form>
  );
}

/** A creator's screenshots and recording: choose what they show, then watch, save or download. */
export function AssetsView({ copy, loadSet, locale, language: wanted, editing, onBack }: Props): JSX.Element {
  const [load, retry] = useSet(loadSet, true);
  const [variant, setVariant] = useState<AssetVariant>('arrows');

  const intro = (
    <>
      <button type="button" class="cx-linkbtn cx-back" onClick={onBack}>‹ {copy.assetsBack}</button>
      <div class="cx-stack cx-stack--tight cx-pad">
        <h1 class="cx-h1">{copy.assetsTitle}</h1>
        <p class="cx-small cx-muted">{copy.assetsBody}</p>
      </div>
    </>
  );
  const settingsCard = (redrawing: boolean): JSX.Element | null =>
    editing ? <SettingsCard {...editing} copy={copy} locale={locale} redrawing={redrawing} /> : null;

  if (load.status === 'loading') return <>{intro}<Skeleton heights={[8, 24]} /></>;
  // No set yet: the workflow draws it shortly after a creator is added.
  if (load.status === 'missing') return <>{intro}{settingsCard(false)}<p class="cx-notice" role="status">{copy.assetsPreparing}</p></>;
  if (load.status === 'failed') {
    return (
      <>
        {intro}
        <div class="cx-notice cx-notice--error cx-row" role="alert">
          <span>{copy.loadFailed}</span>
          <button type="button" class="cx-btn cx-btn--small" onClick={retry}>{copy.retry}</button>
        </div>
      </>
    );
  }

  const { manifest, base } = load;
  // Until the new set is drawn, the one before it is shown: it may be in another language than the one chosen.
  const language = initialLanguage(manifest, wanted);
  const shown = availableVariant(manifest, language, variant);
  const set = assetSet(manifest, language, shown, base);
  const labels: Readonly<Record<AssetVariant, string>> = { arrows: copy.assetsArrows, clean: copy.assetsClean };

  return (
    <>
      {intro}
      {settingsCard(!!editing && !drawnWith(manifest, editing.settings))}
      <div class="cx-seg cx-pad" role="group" aria-label={copy.assetsArrows}>
        {ASSET_VARIANTS.map((option) => (
          <button key={option} type="button" aria-pressed={shown === option} disabled={!manifest.languages[language]?.[option]} onClick={() => setVariant(option)}>{labels[option]}</button>
        ))}
      </div>

      {set.video && (
        <section class="cx-card">
          <h2 class="cx-h2">{copy.assetsRecording}</h2>
          {/* The key restarts the player when the variant changes. */}
          <video key={set.video} class="cx-video" src={set.video} poster={set.stills[0]} controls playsInline muted preload="metadata" />
          <a class="cx-btn cx-btn--primary cx-btn--block" href={savingUrl(set.video)} download>{copy.assetsDownload}</a>
        </section>
      )}

      {set.stills.length > 0 && (
        <section class="cx-card">
          <h2 class="cx-h2">{copy.assetsScreenshots}</h2>
          <div class="cx-shots">
            {set.stills.map((still, index) => (
              <figure class="cx-shot" key={still}>
                <img src={still} alt={`${copy.assetsScreenshots} ${index + 1}`} loading="lazy" width="1206" height="2622" />
                <a class="cx-btn cx-btn--small" href={savingUrl(still)} download>{copy.assetsDownload}</a>
              </figure>
            ))}
          </div>
        </section>
      )}

      <p class="cx-tiny cx-muted cx-pad">{fill(copy.assetsVersion, { version: manifest.appVersion })}</p>
    </>
  );
}

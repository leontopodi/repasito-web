import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { LOCALES } from '../../i18n';
import type { CreatorCopy } from '../i18n';
import { fill } from '../logic/format';
import { ASSET_VARIANTS, assetLanguages, assetSet, availableVariant, creatorMediaBase, initialLanguage, parseManifest, type AssetManifest, type AssetVariant } from '../logic/assets';
import { Field, Skeleton } from './shared';

interface Props {
  readonly copy: CreatorCopy;
  readonly slug: string;
  /** The page's language; the pictures start in it when the set has it. */
  readonly locale: string;
  readonly basePath: string;
  readonly onBack: () => void;
}

type Load = { readonly status: 'loading' } | { readonly status: 'missing' } | { readonly status: 'failed' } | { readonly status: 'ready'; readonly manifest: AssetManifest };

const SITE_ORDER = LOCALES.map((locale) => locale.slug);
const nameOf = (language: string): string => LOCALES.find((locale) => locale.slug === language)?.nativeName ?? language;

/** A creator's screenshots and recording: pick the language and with or without arrows, then watch, save or download. */
export function AssetsView({ copy, slug, locale, basePath, onBack }: Props): JSX.Element {
  const base = creatorMediaBase(basePath, slug);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [language, setLanguage] = useState(locale);
  const [variant, setVariant] = useState<AssetVariant>('arrows');

  useEffect(() => {
    let live = true;
    setLoad({ status: 'loading' });
    fetch(`${base}/manifest.json`, { cache: 'no-cache' }).then(
      async (response) => {
        // No set yet: the workflow draws it within the hour after a creator is added.
        const manifest = response.ok ? parseManifest(await response.json().catch(() => null)) : null;
        if (!live) return;
        if (manifest) { setLanguage(initialLanguage(manifest, locale)); setLoad({ status: 'ready', manifest }); } else setLoad({ status: 'missing' });
      },
      () => { if (live) setLoad({ status: 'failed' }); },
    );
    return () => { live = false; };
  }, [base, locale, attempt]);

  const intro = (
    <>
      <button type="button" class="cx-linkbtn cx-back" onClick={onBack}>‹ {copy.assetsBack}</button>
      <div class="cx-stack cx-stack--tight cx-pad">
        <h1 class="cx-h1">{copy.assetsTitle}</h1>
        <p class="cx-small cx-muted">{copy.assetsBody}</p>
      </div>
    </>
  );

  if (load.status === 'loading') return <>{intro}<Skeleton heights={[8, 24]} /></>;
  if (load.status === 'missing') return <>{intro}<p class="cx-notice" role="status">{copy.assetsPreparing}</p></>;
  if (load.status === 'failed') {
    return (
      <>
        {intro}
        <div class="cx-notice cx-notice--error cx-row" role="alert">
          <span>{copy.loadFailed}</span>
          <button type="button" class="cx-btn cx-btn--small" onClick={() => setAttempt((count) => count + 1)}>{copy.retry}</button>
        </div>
      </>
    );
  }

  const { manifest } = load;
  const shown = availableVariant(manifest, language, variant);
  const set = assetSet(manifest, language, shown, base);
  const labels: Readonly<Record<AssetVariant, string>> = { arrows: copy.assetsArrows, clean: copy.assetsClean };

  return (
    <>
      {intro}
      <section class="cx-card">
        <Field id="assets-language" label={copy.assetsLanguage}>
          <select id="assets-language" class="cx-input" value={language} onChange={(event) => setLanguage(event.currentTarget.value)}>
            {assetLanguages(manifest, SITE_ORDER).map((option) => <option key={option} value={option} lang={option}>{nameOf(option)}</option>)}
          </select>
        </Field>
        <div class="cx-seg" role="group" aria-label={copy.assetsArrows}>
          {ASSET_VARIANTS.map((option) => (
            <button key={option} type="button" aria-pressed={shown === option} disabled={!manifest.languages[language]?.[option]} onClick={() => setVariant(option)}>{labels[option]}</button>
          ))}
        </div>
      </section>

      {set.video && (
        <section class="cx-card">
          <h2 class="cx-h2">{copy.assetsRecording}</h2>
          {/* The key restarts the player when the language or variant changes. */}
          <video key={set.video} class="cx-video" src={set.video} poster={set.stills[0]} controls playsInline muted preload="metadata" />
          <a class="cx-btn cx-btn--primary cx-btn--block" href={set.video} download>{copy.assetsDownload}</a>
        </section>
      )}

      {set.stills.length > 0 && (
        <section class="cx-card">
          <h2 class="cx-h2">{copy.assetsScreenshots}</h2>
          <div class="cx-shots">
            {set.stills.map((still, index) => (
              <figure class="cx-shot" key={still}>
                <img src={still} alt={`${copy.assetsScreenshots} ${index + 1}`} loading="lazy" width="1206" height="2622" />
                <a class="cx-btn cx-btn--small" href={still} download>{copy.assetsDownload}</a>
              </figure>
            ))}
          </div>
        </section>
      )}

      <p class="cx-tiny cx-muted cx-pad">{fill(copy.assetsVersion, { version: manifest.appVersion })}</p>
    </>
  );
}

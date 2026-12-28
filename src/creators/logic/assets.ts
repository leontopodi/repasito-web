/**
 * A creator's screenshots and recordings. The Creator assets workflow draws them and stores them in the backend with a
 * manifest (see `creator-assets/README.md`); the backend gives a signed-in creator their own.
 */

export const ASSET_VARIANTS = ['arrows', 'clean'] as const;
export type AssetVariant = (typeof ASSET_VARIANTS)[number];

export interface AssetManifest {
  readonly appVersion: string;
  /** What the set was drawn with; sets from before these settings existed have neither. */
  readonly style: string | null;
  readonly priceCountry: string | null;
  /** Language to variant to file paths. */
  readonly languages: Readonly<Record<string, Readonly<Partial<Record<AssetVariant, readonly string[]>>>>>;
}

export interface AssetSet {
  readonly video: string | null;
  readonly stills: readonly string[];
}

/** Paths the generator writes: lower-case folders and names, never a way out of the set's own address. */
const FILE = /^[a-z0-9][a-z0-9.-]*(?:\/[a-z0-9][a-z0-9.-]*)*\.(?:jpg|png|mp4)$/;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The app language to draw for a page in this language: the two kinds of Spanish share one. */
export const pictureLanguage = (locale: string): string => (locale === 'es-es' ? 'es' : locale);

/** Reads a manifest, keeping only what this page shows. `null` when it is not one. */
export function parseManifest(value: unknown): AssetManifest | null {
  if (!isRecord(value) || typeof value.appVersion !== 'string' || !isRecord(value.languages)) return null;
  const languages: Record<string, Partial<Record<AssetVariant, readonly string[]>>> = {};
  for (const [language, variants] of Object.entries(value.languages)) {
    if (!isRecord(variants)) return null;
    const kept: Partial<Record<AssetVariant, readonly string[]>> = {};
    for (const variant of ASSET_VARIANTS) {
      const files = variants[variant];
      if (files === undefined) continue;
      if (!Array.isArray(files)) return null;
      const paths = files.map((entry) => (isRecord(entry) && typeof entry.file === 'string' && FILE.test(entry.file) ? entry.file : null));
      if (paths.some((path) => path === null)) return null;
      kept[variant] = paths as string[];
    }
    if (Object.keys(kept).length > 0) languages[language] = kept;
  }
  const text = (field: unknown): string | null => (typeof field === 'string' ? field : null);
  return Object.keys(languages).length > 0 ? { appVersion: value.appVersion, style: text(value.style), priceCountry: text(value.priceCountry), languages } : null;
}

/** True when the set is the one these settings give: same style and price country, in that one language. */
export function drawnWith(manifest: AssetManifest, settings: { readonly style: string; readonly language: string; readonly priceCountry: string }): boolean {
  return manifest.style === settings.style && manifest.priceCountry === settings.priceCountry && Object.keys(manifest.languages).join() === settings.language;
}

/** The wanted language when the set has it, else English, else whatever there is. */
export function initialLanguage(manifest: AssetManifest, locale: string): string {
  if (manifest.languages[locale]) return locale;
  return manifest.languages.en ? 'en' : Object.keys(manifest.languages).sort()[0] ?? locale;
}

/** The variant to show: the wanted one, or the other when the set has only that. */
export function availableVariant(manifest: AssetManifest, language: string, wanted: AssetVariant): AssetVariant {
  const variants = manifest.languages[language] ?? {};
  return variants[wanted] ? wanted : ASSET_VARIANTS.find((variant) => variants[variant]) ?? wanted;
}

export function assetSet(manifest: AssetManifest, language: string, variant: AssetVariant, base: string): AssetSet {
  const files = [...(manifest.languages[language]?.[variant] ?? [])].sort();
  const url = (file: string): string => `${base}/${file}`;
  return { video: files.filter((file) => file.endsWith('.mp4')).map(url)[0] ?? null, stills: files.filter((file) => !file.endsWith('.mp4')).map(url) };
}

/** The address that has the browser save a file instead of showing it. */
export const savingUrl = (url: string): string => `${url}?save`;

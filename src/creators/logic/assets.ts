/**
 * A creator's screenshots and recordings, as the site serves them under `/creator-media/<slug>/`.
 * The Creator assets workflow draws them and writes `manifest.json` (see `creator-assets/README.md`).
 */

export const ASSET_VARIANTS = ['arrows', 'clean'] as const;
export type AssetVariant = (typeof ASSET_VARIANTS)[number];

export interface AssetManifest {
  readonly appVersion: string;
  /** Language to variant to file paths under the creator's folder. */
  readonly languages: Readonly<Record<string, Readonly<Partial<Record<AssetVariant, readonly string[]>>>>>;
}

export interface AssetSet {
  readonly video: string | null;
  readonly stills: readonly string[];
}

/** Paths the generator writes: lower-case folders and names, never a way out of the creator's folder. */
const FILE = /^[a-z0-9][a-z0-9.-]*(?:\/[a-z0-9][a-z0-9.-]*)*\.(?:jpg|png|mp4)$/;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

export function creatorMediaBase(basePath: string, slug: string): string {
  return `${basePath}/creator-media/${slug}`;
}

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
  return Object.keys(languages).length > 0 ? { appVersion: value.appVersion, languages } : null;
}

/** The manifest's languages in the site's order, unknown ones last. */
export function assetLanguages(manifest: AssetManifest, siteOrder: readonly string[]): readonly string[] {
  const rank = (language: string): number => { const index = siteOrder.indexOf(language); return index < 0 ? siteOrder.length : index; };
  return Object.keys(manifest.languages).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

/** The page's language when the set has it, else English, else whatever there is. */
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

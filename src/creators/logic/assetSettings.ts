/**
 * What a creator's screenshots and recording are drawn with, and the choices for each setting.
 * The choices come from the generator's own data (`creator-assets/data/`), so this page offers what it can draw.
 */
import songCatalog from '../../../creator-assets/data/songs.json';
import priceCatalog from '../../../creator-assets/data/prices.json';
import type { AssetSettings } from '../api/types';

export interface Choice {
  readonly value: string;
  readonly label: string;
}

const STYLE_LABELS: ReadonlyMap<string, string> = new Map(Object.entries(songCatalog.styles).map(([id, style]) => [id, style.label]));
const CURRENCIES: ReadonlyMap<string, string> = new Map(Object.entries(priceCatalog.countries).map(([country, prices]) => [country, prices.currency]));
/** The app's languages, each under its own name. */
const LANGUAGE_NAMES: ReadonlyMap<string, string> = new Map([
  ['en', 'English'], ['es', 'Español'], ['pt-br', 'Português (Brasil)'], ['fr', 'Français'], ['it', 'Italiano'], ['de', 'Deutsch'],
  ['pl', 'Polski'], ['ru', 'Русский'], ['ja', '日本語'], ['ko', '한국어'], ['zh-hans', '简体中文'],
]);

export const DEFAULT_ASSET_SETTINGS: AssetSettings = { style: songCatalog.default, language: 'en', priceCountry: priceCatalog.default };

/** Settings as the generator draws them: a value it does not know is drawn as its default. */
export function drawableSettings(settings: Partial<AssetSettings> | null | undefined): AssetSettings {
  const known = <Value,>(value: string | undefined, values: ReadonlyMap<string, Value>, fallback: string): string => (value !== undefined && values.has(value) ? value : fallback);
  return {
    style: known(settings?.style, STYLE_LABELS, DEFAULT_ASSET_SETTINGS.style),
    language: known(settings?.language, LANGUAGE_NAMES, DEFAULT_ASSET_SETTINGS.language),
    priceCountry: known(settings?.priceCountry, CURRENCIES, DEFAULT_ASSET_SETTINGS.priceCountry),
  };
}

/** @param mixedLabel the page's word for the style that mixes the others; the other styles are names */
export function styleChoices(mixedLabel?: string): readonly Choice[] {
  return [...STYLE_LABELS].map(([value, label]) => ({ value, label: value === songCatalog.default && mixedLabel ? mixedLabel : label }));
}

export const languageChoices = (): readonly Choice[] => [...LANGUAGE_NAMES].map(([value, label]) => ({ value, label }));

function countryName(country: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: 'region' }).of(country) ?? country;
  } catch {
    return country;
  }
}

/** Every country with App Store prices, by its name in the page's language: "Spain (EUR)". */
export function priceCountryChoices(locale: string): readonly Choice[] {
  return [...CURRENCIES].map(([value, currency]) => ({ value, label: `${countryName(value, locale)} (${currency})` }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}

/** "K-pop · 日本語 · Japan (JPY)" */
export function describeSettings(settings: AssetSettings, locale: string, mixedLabel?: string): string {
  const { style, language, priceCountry } = drawableSettings(settings);
  const styleLabel = style === songCatalog.default && mixedLabel ? mixedLabel : STYLE_LABELS.get(style);
  return `${styleLabel} · ${LANGUAGE_NAMES.get(language)} · ${countryName(priceCountry, locale)} (${CURRENCIES.get(priceCountry)})`;
}

export function sameSettings(a: AssetSettings, b: AssetSettings): boolean {
  return a.style === b.style && a.language === b.language && a.priceCountry === b.priceCountry;
}

import { describe, expect, it } from 'vitest';
import songCatalog from '../creator-assets/data/songs.json';
import priceCatalog from '../creator-assets/data/prices.json';
import { createDemoBackend } from '../src/creators/api/demo';
import { DEFAULT_ASSET_SETTINGS, describeSettings, drawableSettings, languageChoices, priceCountryChoices, sameSettings, styleChoices } from '../src/creators/logic/assetSettings';

describe('what a creator\'s screenshots and recording are drawn with', () => {
  it('offers the generator\'s own styles, the app\'s languages and every country with prices', () => {
    expect(styleChoices().map((choice) => choice.value)).toEqual(Object.keys(songCatalog.styles));
    expect(styleChoices().find((choice) => choice.value === 'kpop')?.label).toBe('K-pop');
    expect(styleChoices('Gemischt').find((choice) => choice.value === 'mixed')?.label).toBe('Gemischt');
    expect(languageChoices().map((choice) => choice.value).sort()).toEqual(['de', 'en', 'es', 'fr', 'it', 'ja', 'ko', 'pl', 'pt-br', 'ru', 'zh-hans']);
    const countries = priceCountryChoices('en');
    expect(countries).toHaveLength(Object.keys(priceCatalog.countries).length);
    expect(countries.find((choice) => choice.value === 'ES')?.label).toBe('Spain (EUR)');
    expect(priceCountryChoices('de').find((choice) => choice.value === 'ES')?.label).toBe('Spanien (EUR)');
    expect(countries.map((choice) => choice.label)).toEqual([...countries.map((choice) => choice.label)].sort((a, b) => a.localeCompare(b, 'en')));
  });
  it('reads a value the generator cannot draw as its default', () => {
    expect(DEFAULT_ASSET_SETTINGS).toEqual({ style: 'mixed', language: 'en', priceCountry: 'US' });
    expect(drawableSettings({ style: 'tango', language: 'xx', priceCountry: 'ZZ' })).toEqual(DEFAULT_ASSET_SETTINGS);
    expect(drawableSettings({ style: 'heels', priceCountry: 'FR' })).toEqual({ style: 'heels', language: 'en', priceCountry: 'FR' });
    expect([drawableSettings(undefined), drawableSettings(null)]).toEqual([DEFAULT_ASSET_SETTINGS, DEFAULT_ASSET_SETTINGS]);
  });
  it('says the settings in one line', () => {
    expect(describeSettings({ style: 'kpop', language: 'ja', priceCountry: 'JP' }, 'en')).toBe('K-pop · 日本語 · Japan (JPY)');
    expect(describeSettings(DEFAULT_ASSET_SETTINGS, 'en')).toBe('Mixed · English · United States (USD)');
    expect(sameSettings(DEFAULT_ASSET_SETTINGS, { ...DEFAULT_ASSET_SETTINGS })).toBe(true);
    expect(sameSettings(DEFAULT_ASSET_SETTINGS, { ...DEFAULT_ASSET_SETTINGS, language: 'es' })).toBe(false);
  });
});

describe('the demo backend\'s asset settings', () => {
  const signedIn = async (email: string, google = false) => {
    const backend = createDemoBackend(Date.now, 0);
    if (google) await backend.auth.signInWithGoogle();
    else { await backend.auth.sendSignInLink(email, 'https://example.com'); await backend.auth.openDemoLink?.(); }
    return backend;
  };
  it('lets a creator change their own settings and shows them on the dashboard', async () => {
    const backend = await signedIn('bob@example.com');
    expect((await backend.api.dashboard('en')).creator?.assets).toEqual(DEFAULT_ASSET_SETTINGS);
    expect(await backend.api.saveAssets({ style: 'salsa', priceCountry: 'ES' })).toEqual({ style: 'salsa', language: 'en', priceCountry: 'ES' });
    expect((await backend.api.dashboard('en')).creator?.assets).toEqual({ style: 'salsa', language: 'en', priceCountry: 'ES' });
  });
  it('fills a new creator\'s open settings from the creator database', async () => {
    const backend = await signedIn('admin', true);
    expect(await backend.api.adminLead('@Mina.K')).toEqual({ style: 'kpop', language: 'ja', priceCountry: 'JP' });
    expect(await backend.api.adminLead('nobody')).toEqual({});
    const mina = await backend.api.adminCreate({ code: 'MINADANCE', name: 'Mina', email: 'mina@example.com', instagram: 'mina.k', sharePercent: 40, language: 'ko' });
    expect([mina.style, mina.language, mina.priceCountry]).toEqual(['kpop', 'ko', 'JP']);
  });
});

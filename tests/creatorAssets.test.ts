import { describe, expect, it } from 'vitest';
import { assetLanguages, assetSet, availableVariant, creatorMediaBase, initialLanguage, parseManifest } from '../src/creators/logic/assets';

const file = (path: string): { file: string; bytes: number } => ({ file: path, bytes: 1 });
const RAW = {
  code: 'SALSABOB', name: 'Bob', style: 'salsa', skin: '2.1.2', appVersion: '2.1.2', steps: ['home', 'deal'],
  languages: {
    ja: { arrows: [file('2.1.2/ja/02-deal.jpg'), file('2.1.2/ja/01-home.jpg'), file('2.1.2/ja/flow.mp4')], clean: [file('2.1.2/ja/01-home-clean.jpg'), file('2.1.2/ja/flow-clean.mp4')] },
    en: { arrows: [file('2.1.2/en/01-home.jpg')] },
    'es-es': { clean: [file('2.1.2/es-es/01-home-clean.jpg')] },
  },
};

describe('a creator\'s screenshots and recordings', () => {
  it('reads the manifest the generator writes', () => {
    const manifest = parseManifest(RAW);
    expect(manifest?.appVersion).toBe('2.1.2');
    expect(manifest?.languages.ja?.arrows).toEqual(['2.1.2/ja/02-deal.jpg', '2.1.2/ja/01-home.jpg', '2.1.2/ja/flow.mp4']);
  });
  it('refuses anything that is not a manifest, and any path that leaves the creator\'s folder', () => {
    for (const bad of [null, [], 'x', {}, { appVersion: '2.1.2' }, { appVersion: '2.1.2', languages: {} }, { appVersion: 1, languages: RAW.languages },
      { appVersion: '2.1.2', languages: { en: { arrows: 'x' } } }, { appVersion: '2.1.2', languages: { en: [] } }]) expect(parseManifest(bad)).toBeNull();
    for (const path of ['../secret.jpg', '/etc/passwd.jpg', 'https://example.com/a.jpg', '2.1.2/en/a.html', '2.1.2//a.jpg', 'a b.jpg']) {
      expect(parseManifest({ appVersion: '2.1.2', languages: { en: { arrows: [file(path)] } } }), path).toBeNull();
    }
  });
  it('lists the languages in the site\'s order and starts in the page\'s language, else English', () => {
    const manifest = parseManifest(RAW)!;
    expect(assetLanguages(manifest, ['en', 'es', 'es-es', 'ja'])).toEqual(['en', 'es-es', 'ja']);
    expect(assetLanguages(manifest, ['ja'])).toEqual(['ja', 'en', 'es-es']);
    expect(initialLanguage(manifest, 'ja')).toBe('ja');
    expect(initialLanguage(manifest, 'de')).toBe('en');
    expect(initialLanguage(parseManifest({ appVersion: '1', languages: { ko: RAW.languages.ja } })!, 'de')).toBe('ko');
  });
  it('gives the recording and the screenshots of one language and variant, in step order', () => {
    const manifest = parseManifest(RAW)!;
    const base = creatorMediaBase('', 'salsabob');
    expect(base).toBe('/creator-media/salsabob');
    expect(assetSet(manifest, 'ja', 'arrows', base)).toEqual({ video: '/creator-media/salsabob/2.1.2/ja/flow.mp4',
      stills: ['/creator-media/salsabob/2.1.2/ja/01-home.jpg', '/creator-media/salsabob/2.1.2/ja/02-deal.jpg'] });
    expect(assetSet(manifest, 'en', 'arrows', creatorMediaBase('/preview', 'salsabob'))).toEqual({ video: null, stills: ['/preview/creator-media/salsabob/2.1.2/en/01-home.jpg'] });
    expect(assetSet(manifest, 'de', 'arrows', base)).toEqual({ video: null, stills: [] });
  });
  it('falls back to the variant a language has', () => {
    const manifest = parseManifest(RAW)!;
    expect(availableVariant(manifest, 'ja', 'clean')).toBe('clean');
    expect(availableVariant(manifest, 'en', 'clean')).toBe('arrows');
    expect(availableVariant(manifest, 'es-es', 'arrows')).toBe('clean');
  });
});

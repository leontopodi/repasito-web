/**
 * Converts the App Store screenshot originals into the WebP files the home pages use:
 * public/screens/<set>/<panel>-<width>.webp
 *
 *   npm run screenshots -- "<path to the folder of store originals, e.g. v231-function-set>"
 *
 * Run it after the store screenshots change. The output is committed, so CI does not run this.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { SCREENSHOT_PANELS, SCREENSHOT_WIDTHS, screenshotHeight, screenshotPath } from '../src/config/screenshots.ts';
import type { ScreenshotSet } from '../src/i18n/locales.ts';

/** Each set's folder of originals: `<App Store locale>/<display type>`. */
const SOURCES: Record<ScreenshotSet, string> = {
  en: 'en-US/APP_IPHONE_61',
  es: 'es-MX/APP_IPHONE_61',
  'es-es': 'es-ES/APP_IPHONE_61',
  'pt-br': 'pt-BR/APP_IPHONE_61',
  fr: 'fr-FR/APP_IPHONE_61',
  it: 'it/APP_IPHONE_61',
  de: 'de-DE/APP_IPHONE_61',
  pl: 'pl/APP_IPHONE_61',
  ru: 'ru/APP_IPHONE_61',
  ja: 'ja/APP_IPHONE_67',
  ko: 'ko/APP_IPHONE_61',
  'zh-hans': 'zh-Hans/APP_IPHONE_61',
};

/** The originals are named `<prefix>-<panel>.jpg`, after the app version they were drawn for. */
const FILE_PREFIX = 'v231';

const WEBP_QUALITY = 74;

const sourceRoot = process.argv[2];
if (!sourceRoot || !existsSync(sourceRoot)) {
  throw new Error('Usage: npm run screenshots -- "<path to the folder of store originals>"');
}

const publicDir = fileURLToPath(new URL('../public', import.meta.url));

for (const [set, folder] of Object.entries(SOURCES)) {
  mkdirSync(join(publicDir, 'screens', set), { recursive: true });

  for (const panel of SCREENSHOT_PANELS) {
    const original = join(sourceRoot, folder, `${FILE_PREFIX}-${panel}.jpg`);
    if (!existsSync(original)) throw new Error(`Missing screenshot: ${original}`);

    for (const width of SCREENSHOT_WIDTHS) {
      // `cover` trims the fraction of a pixel by which the 6.9-inch format differs in proportion.
      await sharp(original)
        .resize(width, screenshotHeight(width), { fit: 'cover' })
        .webp({ quality: WEBP_QUALITY, effort: 6 })
        .toFile(join(publicDir, screenshotPath(set, panel, width)));
    }
  }
  console.log(`${set}: ${SCREENSHOT_PANELS.length * SCREENSHOT_WIDTHS.length} files`);
}

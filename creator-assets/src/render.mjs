// Draws one creator's set: for each language and variant, a screenshot per step and the recording.
import { mkdir, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { ROOT, SITE_PUBLIC, loadSkin, loadStrings, loadSongs, loadPrices, withTilePictures } from './catalog.mjs';
import { fingerprinter } from './fingerprint.mjs';
import { serve } from './server.mjs';
import { openVideo } from './video.mjs';

const FRAME_QUALITY = 92;

async function launch() {
  // CHROME_PATH names a browser binary; without it, the installed Google Chrome is used.
  const options = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };
  return chromium.launch({ ...options, args: ['--no-sandbox', '--no-proxy-server', '--font-render-hinting=none'] });
}

async function openFlow(browser, origin, skin, pageInput) {
  const context = await browser.newContext({ viewport: { width: skin.viewport.width, height: skin.viewport.height }, deviceScaleFactor: skin.viewport.scale });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('requestfailed', (request) => problems.push(`${request.url()} did not load`));
  await page.addInitScript((value) => { window.__ASSET_INPUT__ = value; }, pageInput);
  await page.goto(`${origin}/skins/${skin.id}/index.html`);
  await page.waitForFunction(() => window.assetFlow || window.assetFlowError, null, { timeout: 30_000 });
  const failure = await page.evaluate(() => window.assetFlowError ?? null);
  if (failure || problems.length) throw new Error(`The page for ${pageInput.lang} did not draw: ${failure ?? problems.join('; ')}`);
  return { page, flow: await page.evaluate(() => ({ duration: window.assetFlow.duration, stills: window.assetFlow.stills })), close: () => context.close() };
}

async function writeStills(page, flow, skin, dir, suffix, format) {
  const files = [];
  for (const [index, step] of skin.steps.entries()) {
    await page.evaluate((time) => window.assetFlow.setTime(time), flow.stills[step]);
    const file = path.join(dir, `${String(index + 1).padStart(2, '0')}-${step}${suffix}.${format}`);
    await page.screenshot({ path: file, type: format === 'jpg' ? 'jpeg' : 'png', ...(format === 'jpg' ? { quality: 95 } : {}) });
    files.push(file);
  }
  return files;
}

async function writeVideo(page, flow, skin, file) {
  const video = openVideo(file, { fps: skin.fps });
  const frames = Math.round(flow.duration * skin.fps);
  let lastKey = null;
  let frame = null;
  for (let index = 0; index < frames; index += 1) {
    const time = index / skin.fps;
    // A settled screen gives the same picture for many frames; take it once.
    const key = await page.evaluate((at) => window.assetFlow.frameKey(at), time);
    if (key !== lastKey) {
      await page.evaluate((at) => window.assetFlow.setTime(at), time);
      frame = await page.screenshot({ type: 'jpeg', quality: FRAME_QUALITY });
      lastKey = key;
    }
    await video.write(frame);
  }
  await video.close();
  return file;
}

/**
 * @param {{ code: string, name: string, style: string, priceCountry: string, languages: string[], variants: string[], skin: string, out: string, stillFormat: string, video: boolean }} input
 * @param {(message: string) => void} [log]
 * @returns {Promise<object>} the manifest that is also written next to the files
 */
export async function renderCreator(input, log = () => {}) {
  const skin = await loadSkin(input.skin);
  const songs = await loadSongs(input.style);
  const priceEntry = await loadPrices(input.priceCountry);
  const { currency, discountPercent, ...prices } = priceEntry;
  const pictured = await withTilePictures(songs);
  // One folder per creator: manifest.json, then <skin>/<language>/<files>.
  const base = path.join(input.out, input.code.toLowerCase());
  const server = await serve({ '/': ROOT, '/site/': SITE_PUBLIC });
  const browser = await launch();
  const manifest = {
    code: input.code, name: input.name, style: input.style, priceCountry: input.priceCountry, currency,
    drawnFrom: (await fingerprinter(skin.id))({ songs, prices: priceEntry }), skin: skin.id, appVersion: skin.appVersion, steps: skin.steps,
    size: { width: skin.viewport.width * skin.viewport.scale, height: skin.viewport.height * skin.viewport.scale },
    languages: {},
  };
  try {
    for (const lang of input.languages) {
      const strings = await loadStrings(skin, lang);
      const dir = path.join(base, skin.id, lang);
      await mkdir(dir, { recursive: true });
      manifest.languages[lang] = {};
      for (const variant of input.variants) {
        const started = Date.now();
        const pageInput = { code: input.code, name: input.name, lang, strings, songs: pictured, variant, prices, discountPercent, trial: skin.trial, steps: skin.steps };
        const { page, flow, close } = await openFlow(browser, server.origin, skin, pageInput);
        try {
          const suffix = variant === 'clean' ? '-clean' : '';
          const files = await writeStills(page, flow, skin, dir, suffix, input.stillFormat);
          if (input.video) files.push(await writeVideo(page, flow, skin, path.join(dir, `flow${suffix}.mp4`)));
          manifest.languages[lang][variant] = await Promise.all(files.map(async (file) => ({ file: path.relative(base, file).split(path.sep).join('/'), bytes: (await stat(file)).size })));
          log(`${lang} ${variant}: ${files.length} files in ${((Date.now() - started) / 1000).toFixed(1)} s`);
        } finally {
          await close();
        }
      }
    }
  } finally {
    await browser.close();
    await server.close();
  }
  await writeFile(path.join(base, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return { ...manifest, dir: base };
}

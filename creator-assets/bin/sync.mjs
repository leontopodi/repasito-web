#!/usr/bin/env node
// Draws the set of every creator whose stored set is missing or out of date, and stores it in the backend.
//   node bin/sync.mjs --backend <url> [--limit 4] [--plan]
// --plan only prints how many to draw, and needs no installed packages. Runs in the Creator assets workflow alone: the
// backend answers nobody else. The output is public, so it holds numbers and no names.
import { parseArgs } from 'node:util';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DEFAULT_SKIN, DEFAULT_LANGUAGE, loadSkin, songCatalog, priceCatalog } from '../src/catalog.mjs';
import { fingerprinter } from '../src/fingerprint.mjs';
import { anonymous, backend, upToDate } from '../src/sync.mjs';

let creators = [];
try {
  const { values } = parseArgs({ options: { backend: { type: 'string' }, limit: { type: 'string', default: '4' }, plan: { type: 'boolean', default: false } } });
  if (!values.backend) throw new Error('Usage: sync --backend <url> [--limit 4] [--plan]');
  const limit = Number(values.limit);
  if (!Number.isInteger(limit) || limit < 1) throw new Error('--limit must be a whole number from 1.');
  const [skin, songs, prices] = await Promise.all([loadSkin(DEFAULT_SKIN), songCatalog(), priceCatalog()]);
  const store = backend(values.backend);
  creators = await store.creators({
    styles: Object.keys(songs.styles), defaultStyle: songs.default, languages: skin.languages, defaultLanguage: DEFAULT_LANGUAGE,
    countries: Object.keys(prices.countries), defaultCountry: prices.default,
  });
  const mark = await fingerprinter(skin.id);
  const drawnFrom = (creator) => mark({ songs: songs.styles[creator.style].songs, prices: prices.countries[creator.priceCountry] });
  const pending = creators.filter((creator) => !upToDate(creator, { skin: skin.id, drawnFrom }));
  const now = pending.slice(0, limit);
  if (values.plan) {
    console.log(JSON.stringify({ pending: pending.length, now: now.length }));
  } else {
    const { renderCreator } = await import('../src/render.mjs');
    for (const [index, creator] of now.entries()) {
      const out = await mkdtemp(path.join(tmpdir(), 'creator-set-'));
      const started = Date.now();
      try {
        await store.store(await renderCreator({ code: creator.code, name: creator.name, style: creator.style, priceCountry: creator.priceCountry,
          languages: [creator.language], variants: ['arrows', 'clean'], skin: skin.id, out, stillFormat: 'jpg', video: true }));
      } finally {
        await rm(out, { recursive: true, force: true });
      }
      console.log(`Set ${index + 1} of ${now.length} drawn and stored in ${((Date.now() - started) / 1000).toFixed(0)} s.`);
    }
    console.log(`${now.length} drawn, ${pending.length - now.length} left for the next run.`);
  }
} catch (error) {
  console.error(anonymous(error.message, creators));
  process.exit(1);
}

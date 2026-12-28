#!/usr/bin/env node
import { DEFAULT_SKIN, DEFAULT_LANGUAGE, loadSkin, songCatalog, priceCatalog } from '../src/catalog.mjs';
import { parseInput, UsageError, usage } from '../src/input.mjs';
import { renderCreator } from '../src/render.mjs';

let known;
try {
  const skinArg = process.argv.indexOf('--skin');
  const skin = await loadSkin(skinArg > -1 ? process.argv[skinArg + 1] : DEFAULT_SKIN);
  const prices = await priceCatalog();
  known = { languages: skin.languages, styles: Object.keys((await songCatalog()).styles), countries: Object.keys(prices.countries),
    defaultSkin: DEFAULT_SKIN, defaultLanguage: DEFAULT_LANGUAGE, defaultCountry: prices.default };
  const input = parseInput(process.argv.slice(2), known);
  if (input.help) {
    console.log(usage(known));
  } else {
    const started = Date.now();
    const manifest = await renderCreator(input, (line) => console.log(line));
    const bytes = Object.values(manifest.languages).flatMap((variants) => Object.values(variants).flat()).reduce((sum, file) => sum + file.bytes, 0);
    console.log(`${manifest.code}: ${(bytes / 1e6).toFixed(1)} MB in ${manifest.dir} (${((Date.now() - started) / 1000).toFixed(0)} s)`);
  }
} catch (error) {
  if (known && (error instanceof UsageError || error.code?.startsWith?.('ERR_PARSE_ARGS'))) {
    console.error(`${error.message}\n\n${usage(known)}`);
    process.exit(2);
  }
  console.error(error.message);
  process.exit(1);
}

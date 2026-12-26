#!/usr/bin/env node
import { DEFAULT_SKIN, danceStyles, loadSkin } from '../src/catalog.mjs';
import { parseInput, UsageError, USAGE } from '../src/input.mjs';
import { renderCreator } from '../src/render.mjs';

try {
  const skinArg = process.argv.indexOf('--skin');
  const skin = await loadSkin(skinArg > -1 ? process.argv[skinArg + 1] : DEFAULT_SKIN);
  // The website has a second Spanish; it uses the app's one Spanish wording.
  const languages = [...skin.languages, 'es-es'].sort();
  const input = parseInput(process.argv.slice(2), { languages, styles: await danceStyles(), defaultSkin: DEFAULT_SKIN });
  if (input.help) {
    console.log(USAGE);
  } else {
    const started = Date.now();
    const manifest = await renderCreator(input, (line) => console.log(line));
    const bytes = Object.values(manifest.languages).flatMap((variants) => Object.values(variants).flat()).reduce((sum, file) => sum + file.bytes, 0);
    console.log(`${manifest.code}: ${(bytes / 1e6).toFixed(1)} MB in ${manifest.dir} (${((Date.now() - started) / 1000).toFixed(0)} s)`);
  }
} catch (error) {
  if (error instanceof UsageError || error.code?.startsWith?.('ERR_PARSE_ARGS')) {
    console.error(`${error.message}\n\n${USAGE}`);
    process.exit(2);
  }
  console.error(error.message);
  process.exit(1);
}

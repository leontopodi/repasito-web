#!/usr/bin/env node
// Draws the set of every creator in the directory whose set on the site is missing or out of date.
//   node bin/sync.mjs --directory <url> --site https://repasito.app [--out out] [--limit 4] [--plan]
// --plan only prints who is pending, as JSON, and needs no installed packages.
import { parseArgs } from 'node:util';
import path from 'node:path';
import { DEFAULT_SKIN, danceStyles, loadSkin } from '../src/catalog.mjs';
import { loadDirectory, loadManifests, pendingCreators } from '../src/sync.mjs';

const { values } = parseArgs({ options: {
  directory: { type: 'string' }, site: { type: 'string' }, out: { type: 'string', default: 'out' },
  limit: { type: 'string', default: '4' }, plan: { type: 'boolean', default: false },
} });
try {
  if (!values.directory || !values.site) throw new Error('Usage: sync --directory <url> --site <url> [--out out] [--limit 4] [--plan]');
  const limit = Number(values.limit);
  if (!Number.isInteger(limit) || limit < 1) throw new Error('--limit must be a whole number from 1.');
  const skin = await loadSkin(DEFAULT_SKIN);
  // The website has a second Spanish; it uses the app's one Spanish wording.
  const languages = [...skin.languages, 'es-es'].sort();
  const creators = await loadDirectory(values.directory, await danceStyles());
  const pending = pendingCreators(creators, await loadManifests(values.site, creators), { skin: skin.id, languages });
  const now = pending.slice(0, limit);
  if (values.plan) {
    console.log(JSON.stringify({ listed: creators.length, pending: pending.map((creator) => creator.slug), now: now.map((creator) => creator.slug) }));
  } else {
    const { renderCreator } = await import('../src/render.mjs');
    for (const creator of now) {
      console.log(`Drawing ${creator.code} (${creator.style})`);
      await renderCreator({ code: creator.code, name: creator.name, style: creator.style, languages, variants: ['arrows', 'clean'],
        skin: skin.id, out: path.resolve(values.out), stillFormat: 'jpg', video: true }, (line) => console.log(`  ${line}`));
    }
    console.log(`${now.length} drawn, ${pending.length - now.length} left for the next run, ${creators.length} creators listed.`);
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

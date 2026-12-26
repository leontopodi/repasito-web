// What the generator can draw: skins (one per app look), languages, dance styles.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const SITE_PUBLIC = path.join(path.dirname(ROOT), 'public');
export const DEFAULT_SKIN = '2.1.2';
/** Website languages that use another language's app wording: the app has one Spanish. */
const LANGUAGE_ALIASES = { 'es-es': 'es' };

const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));

export async function loadSkin(id = DEFAULT_SKIN) {
  const dir = path.join(ROOT, 'skins', id);
  const skin = await readJson(path.join(dir, 'skin.json')).catch(() => { throw new Error(`There is no skin "${id}" in creator-assets/skins/.`); });
  const languages = (await readdir(path.join(dir, 'strings'))).filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -5)).sort();
  return { ...skin, dir, languages };
}

export async function loadStrings(skin, language) {
  const source = LANGUAGE_ALIASES[language] ?? language;
  if (!skin.languages.includes(source)) throw new Error(`Skin ${skin.id} has no language "${language}". It has: ${skin.languages.join(', ')}.`);
  return readJson(path.join(skin.dir, 'strings', `${source}.json`));
}

export async function loadSongs(style) {
  const { styles } = await readJson(path.join(ROOT, 'data', 'songs.json'));
  if (!styles[style]) throw new Error(`There is no dance style "${style}". Styles: ${Object.keys(styles).join(', ')}.`);
  return styles[style];
}

export async function danceStyles() {
  return Object.keys((await readJson(path.join(ROOT, 'data', 'songs.json'))).styles);
}

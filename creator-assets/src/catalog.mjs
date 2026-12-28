// What the generator can draw: skins (one per app look), languages, dance styles, price countries, tile pictures.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const SITE_PUBLIC = path.join(path.dirname(ROOT), 'public');
export const DEFAULT_SKIN = '2.3.0';
export const DEFAULT_LANGUAGE = 'en';
export const TILES_DIR = path.join(ROOT, 'art', 'tiles');
/** Website languages that use another language's app wording: the app has one Spanish. */
const LANGUAGE_ALIASES = { 'es-es': 'es' };
const PICTURE_TYPES = ['.webp', '.png', '.jpg', '.jpeg', '.svg'];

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

/** `{ default, styles: { <id>: { label, songs } } }` */
export const songCatalog = () => readJson(path.join(ROOT, 'data', 'songs.json'));

export async function loadSongs(style) {
  const { styles } = await songCatalog();
  if (!styles[style]) throw new Error(`There is no dance style "${style}". Styles: ${Object.keys(styles).join(', ')}.`);
  return styles[style].songs;
}

/** `{ default, countries: { <ISO code>: { currency, monthly, yearly, creatorFirstYear, discountPercent } } }` */
export const priceCatalog = () => readJson(path.join(ROOT, 'data', 'prices.json'));

export async function loadPrices(country) {
  const { countries } = await priceCatalog();
  if (!countries[country]) throw new Error(`There are no prices for the country "${country}" in data/prices.json.`);
  return countries[country];
}

/** "Die With A Smile (Salsa)" is "die-with-a-smile-salsa", "Vaivén" is "vaiven". */
export function songSlug(title) {
  return title.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
}

const seedOf = (text) => [...text].reduce((sum, char) => (sum * 31 + char.codePointAt(0)) >>> 0, 7);

/**
 * The picture file of each title, from art/tiles/: the song's own file when there is one, else one of the
 * default-<n> files. The same title always gets the same default, and titles drawn together get different ones
 * while there are enough.
 * @param {string[]} titles
 * @param {string[]} files the names in art/tiles/
 * @returns {string[]} one file name per title
 */
export function pickTilePictures(titles, files) {
  const pictures = files.filter((file) => PICTURE_TYPES.includes(path.extname(file).toLowerCase()));
  const defaults = pictures.filter((file) => /^default-\d+$/.test(path.parse(file).name))
    .sort((a, b) => Number(path.parse(a).name.slice(8)) - Number(path.parse(b).name.slice(8)));
  const taken = new Set();
  return titles.map((title) => {
    const own = pictures.find((file) => path.parse(file).name === songSlug(title));
    if (own) return own;
    if (!defaults.length) throw new Error('art/tiles/ needs at least one default-<n> picture.');
    let index = seedOf(title) % defaults.length;
    for (let tries = 0; tries < defaults.length && taken.has(index); tries += 1) index = (index + 1) % defaults.length;
    taken.add(index);
    return defaults[index];
  });
}

/** The songs with the address of each tile's picture on the local server (`picture`). */
export async function withTilePictures(songs) {
  const files = pickTilePictures(songs.map((song) => song.title), await readdir(TILES_DIR));
  return songs.map((song, index) => ({ ...song, picture: `/art/tiles/${encodeURIComponent(files[index])}` }));
}

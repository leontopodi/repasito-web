// A short mark of everything a set's pictures are drawn from. When it changes (a new tile picture, another song,
// a changed price, a reworked screen), the sets on the site are out of date and are drawn again.
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { ROOT } from './catalog.mjs';

async function filesUnder(dir) {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries.filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath, entry.name)).sort();
}

/** Shared helpers the drawn page may import; a skin's mark includes those it imports. */
const PAGE_HELPERS = ['strings.mjs', 'money.mjs'];

/** One hash over the files of the skin, the pictures, and the shared helpers the skin imports. */
async function sharedHash(skinId) {
  const hash = createHash('sha256');
  const skinFiles = await filesUnder(path.join(ROOT, 'skins', skinId));
  const skinCode = (await Promise.all(skinFiles.filter((file) => file.endsWith('.js')).map((file) => readFile(file, 'utf8')))).join('\n');
  // strings.mjs is always in the mark, as it was before the other helpers existed, so older sets keep their marks.
  const helpers = PAGE_HELPERS.filter((name) => name === 'strings.mjs' || skinCode.includes(`/src/${name}`));
  const files = [...skinFiles, ...await filesUnder(path.join(ROOT, 'art')), ...helpers.map((name) => path.join(ROOT, 'src', name))];
  for (const file of files) hash.update(path.relative(ROOT, file)).update('\0').update(await readFile(file)).update('\0');
  return hash.digest('hex');
}

/**
 * @param {string} skinId
 * @returns {Promise<(parts: { songs: object[], prices: object }) => string>} the mark of one creator's set
 */
export async function fingerprinter(skinId) {
  const shared = await sharedHash(skinId);
  return ({ songs, prices }) => createHash('sha256').update(shared).update(JSON.stringify([songs, prices])).digest('hex').slice(0, 16);
}

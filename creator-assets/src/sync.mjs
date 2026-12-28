// Which creators need their set drawn, and handing the drawn sets to the backend. The list of creators is private:
// the backend gives it to this repository's workflow alone, and nothing here prints a code or a name.
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const CODE = /^[A-Z0-9]{4,16}$/;
/** What the identity token is for. The backend checks it. */
const AUDIENCE = 'https://repasito.app/creator-media';

/**
 * Keeps well-formed entries only. A style, language or country the generator cannot draw becomes its default.
 * @param {{ styles: string[], defaultStyle: string, languages: string[], defaultLanguage: string, countries: string[], defaultCountry: string }} known
 */
export function parseDirectory(payload, known) {
  const list = payload?.creators;
  if (!Array.isArray(list)) throw new Error('The backend sent no list.');
  const oneOf = (value, values, fallback) => (values.includes(value) ? value : fallback);
  const creators = new Map();
  for (const entry of list) {
    const code = typeof entry?.code === 'string' ? entry.code.toUpperCase() : '';
    const name = typeof entry?.name === 'string' ? entry.name.trim() : '';
    if (!CODE.test(code) || name.length < 1 || name.length > 60) continue;
    creators.set(code, {
      code, name,
      style: oneOf(entry.style, known.styles, known.defaultStyle),
      language: oneOf(entry.language, known.languages, known.defaultLanguage),
      priceCountry: oneOf(entry.priceCountry, known.countries, known.defaultCountry),
      drawn: entry.drawn ?? null,
    });
  }
  return [...creators.values()].sort((a, b) => a.code.localeCompare(b.code));
}

/**
 * True when the stored set is the one the generator would draw now.
 * @param {{ skin: string, drawnFrom: (creator: object) => string }} target `drawnFrom` gives the mark of what the creator's set is drawn from
 */
export function upToDate(creator, { skin, drawnFrom }) {
  const { drawn } = creator;
  return Boolean(drawn) && drawn.name === creator.name && drawn.style === creator.style && drawn.priceCountry === creator.priceCountry
    && drawn.skin === skin && drawn.drawnFrom === drawnFrom(creator) && (drawn.languages ?? []).join() === creator.language;
}

/** The backend, as the workflow reaches it. Every request carries a fresh identity token: one lives for minutes. */
export function backend(url, env = process.env, fetcher = fetch) {
  const { ACTIONS_ID_TOKEN_REQUEST_URL: tokenUrl, ACTIONS_ID_TOKEN_REQUEST_TOKEN: tokenKey } = env;
  if (!tokenUrl || !tokenKey) throw new Error('Only the workflow can reach the list: it needs the permission `id-token: write`.');
  const ask = async (what, target, options) => {
    const response = await fetcher(target, { ...options, signal: AbortSignal.timeout(120_000) });
    if (!response.ok) throw new Error(`${what} answered ${response.status}.`);
    return response.json();
  };
  const request = async (options = {}) => {
    const { value } = await ask('GitHub', `${tokenUrl}&audience=${encodeURIComponent(AUDIENCE)}`, { headers: { authorization: `Bearer ${tokenKey}` } });
    return ask('The backend', url, { ...options, headers: { authorization: `Bearer ${value}`, 'content-type': 'application/json' } });
  };
  return {
    /** @param known see `parseDirectory` */
    creators: async (known) => parseDirectory(await request(), known),
    /** @param {{ code: string, dir: string, languages: object }} drawn what `renderCreator` returns */
    async store({ dir, ...manifest }) {
      const files = Object.values(manifest.languages).flatMap((variants) => Object.values(variants).flat()).map(({ file }) => file);
      const contents = await Promise.all(files.map(async (file) => [file, await readFile(path.join(dir, file), 'base64')]));
      await request({ method: 'POST', body: JSON.stringify({ code: manifest.code, manifest, files: Object.fromEntries(contents) }) });
    },
  };
}

/** An error's text without anything that names a creator: this repository's logs are public. */
export function anonymous(text, creators) {
  return creators.flatMap(({ code, name }) => [code, code.toLowerCase(), name]).sort((a, b) => b.length - a.length)
    .reduce((clean, word) => clean.replaceAll(word, '…'), String(text));
}

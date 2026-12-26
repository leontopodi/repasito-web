// Which creators need their set drawn: everyone in the backend's public directory whose set on the site is
// missing or was drawn for another name, style, skin or list of languages.

const CODE = /^[A-Z0-9]{4,16}$/;
const DEFAULT_STYLE = 'mixed';

/** Keeps well-formed entries only. An entry without a name comes from a backend that does not list names yet. */
export function parseDirectory(payload, styles) {
  const list = payload?.creators;
  if (!Array.isArray(list)) throw new Error('The creator directory has no `creators` list.');
  const creators = new Map();
  for (const entry of list) {
    const code = typeof entry?.code === 'string' ? entry.code.toUpperCase() : '';
    const name = typeof entry?.name === 'string' ? entry.name.trim() : '';
    if (!CODE.test(code) || name.length < 1 || name.length > 60) continue;
    creators.set(code.toLowerCase(), { slug: code.toLowerCase(), code, name, style: styles.includes(entry.style) ? entry.style : DEFAULT_STYLE });
  }
  return [...creators.values()].sort((a, b) => a.slug.localeCompare(b.slug));
}

/** True when the set on the site is the one the generator would draw now. */
export function upToDate(creator, manifest, { skin, languages }) {
  return Boolean(manifest) && manifest.code === creator.code && manifest.name === creator.name && manifest.style === creator.style
    && manifest.skin === skin && languages.every((language) => manifest.languages?.[language]);
}

/**
 * @param creators from parseDirectory
 * @param manifests Map of slug to the manifest the site serves, or null
 */
export function pendingCreators(creators, manifests, target) {
  return creators.filter((creator) => !upToDate(creator, manifests.get(creator.slug) ?? null, target));
}

async function getJson(url, fetcher) {
  const response = await fetcher(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${url} answered ${response.status}.`);
  return response.json();
}

export async function loadDirectory(url, styles, fetcher = fetch) {
  const payload = await getJson(url, fetcher);
  if (!payload) throw new Error(`There is no creator directory at ${url}.`);
  return parseDirectory(payload, styles);
}

/** The manifests the site serves for these creators; null where there is none or it cannot be read as JSON. */
export async function loadManifests(siteUrl, creators, fetcher = fetch) {
  const base = siteUrl.replace(/\/+$/, '');
  const entries = await Promise.all(creators.map(async (creator) =>
    [creator.slug, await getJson(`${base}/creator-media/${creator.slug}/manifest.json`, fetcher).catch((error) => {
      if (error instanceof SyntaxError) return null;
      throw error;
    })]));
  return new Map(entries);
}

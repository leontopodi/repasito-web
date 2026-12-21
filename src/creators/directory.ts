import type { CreatorsConfig } from './config';
import { creatorCodeProblem, creatorSlug, normalizeCreatorCode } from './logic/code';

export interface DirectoryEntry {
  readonly slug: string;
  readonly code: string;
}

/** Keeps only well-formed entries: a malformed directory must never become a route or a code on a page. */
export function parseDirectory(payload: unknown): DirectoryEntry[] {
  const list = typeof payload === 'object' && payload !== null ? (payload as { creators?: unknown }).creators : undefined;
  if (!Array.isArray(list)) throw new Error('The creator directory has no `creators` list.');
  const entries = new Map<string, DirectoryEntry>();
  for (const item of list) {
    const raw = typeof item === 'object' && item !== null ? (item as { code?: unknown }).code : undefined;
    if (typeof raw !== 'string') continue;
    const code = normalizeCreatorCode(raw);
    if (creatorCodeProblem(code)) continue;
    entries.set(creatorSlug(code), { slug: creatorSlug(code), code });
  }
  return [...entries.values()].sort((a, b) => a.slug.localeCompare(b.slug));
}

/** Active creators at build time. Empty unless creator invite pages are switched on. */
export async function loadCreatorDirectory(config: CreatorsConfig, fetcher: typeof fetch = fetch): Promise<DirectoryEntry[]> {
  if (!config.linksEnabled) return [];
  if (config.demo) return [{ slug: 'salsabob', code: 'SALSABOB' }];
  if (!config.directoryUrl) throw new Error('PUBLIC_CREATOR_DIRECTORY_URL is not set.');
  let response: Response;
  try {
    response = await fetcher(config.directoryUrl, { headers: { accept: 'application/json' } });
  } catch (error) {
    throw new Error(`The creator directory at ${config.directoryUrl} could not be reached: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!response.ok) throw new Error(`The creator directory at ${config.directoryUrl} answered ${response.status}.`);
  return parseDirectory(await response.json());
}

import type { CreatorOffer } from './api/types';

/**
 * Build-time configuration of the creator pages. All values are public.
 * With neither `PUBLIC_CREATORS_ENABLED` nor `PUBLIC_CREATORS_DEMO` set, the site builds without these pages.
 */

export interface FirebaseWebConfig {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  readonly appId: string;
}

export interface CreatorsConfig {
  readonly enabled: boolean;
  readonly demo: boolean;
  /** Creator invite pages `/i/<slug>/`; stays off until the apps deliver the creator offer. */
  readonly linksEnabled: boolean;
  readonly firebase: FirebaseWebConfig | null;
  readonly recaptchaSiteKey: string | null;
  readonly emulators: boolean;
  readonly region: string;
  readonly directoryUrl: string | null;
  readonly offer: CreatorOffer;
}

type Env = Readonly<Record<string, string | boolean | undefined>>;

const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value.trim() : null);
const flag = (value: unknown): boolean => value === 'true' || value === '1' || value === true;

/** The creator offer shown on these pages. The apps and stores define what is actually charged. */
export const CREATOR_OFFER: CreatorOffer = { trialDays: 7, percent: 20 };

/** The follower deal and the bio link once the apps deliver them; `null` until then, and the pages show the code alone. */
export function liveOffer(config: Pick<CreatorsConfig, 'linksEnabled' | 'offer'>): CreatorOffer | null {
  return config.linksEnabled ? config.offer : null;
}

export function readCreatorsConfig(env: Env): CreatorsConfig {
  const demo = flag(env.PUBLIC_CREATORS_DEMO);
  const apiKey = text(env.PUBLIC_FIREBASE_API_KEY);
  const authDomain = text(env.PUBLIC_FIREBASE_AUTH_DOMAIN);
  const projectId = text(env.PUBLIC_FIREBASE_PROJECT_ID);
  const appId = text(env.PUBLIC_FIREBASE_APP_ID);
  const firebase = apiKey && authDomain && projectId && appId ? { apiKey, authDomain, projectId, appId } : null;
  if (demo && firebase) {
    throw new Error('PUBLIC_CREATORS_DEMO cannot be combined with a Firebase configuration: demo mode never ships with a real backend.');
  }
  const requested = flag(env.PUBLIC_CREATORS_ENABLED);
  if (requested && !firebase) {
    throw new Error('PUBLIC_CREATORS_ENABLED needs PUBLIC_FIREBASE_API_KEY, _AUTH_DOMAIN, _PROJECT_ID and _APP_ID.');
  }
  const directoryUrl = text(env.PUBLIC_CREATOR_DIRECTORY_URL);
  const linksEnabled = flag(env.PUBLIC_CREATOR_LINKS_ENABLED);
  if (linksEnabled && !directoryUrl && !demo) {
    throw new Error('PUBLIC_CREATOR_LINKS_ENABLED needs PUBLIC_CREATOR_DIRECTORY_URL.');
  }
  return {
    enabled: demo || requested,
    demo,
    linksEnabled,
    firebase,
    recaptchaSiteKey: text(env.PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY),
    emulators: flag(env.PUBLIC_FIREBASE_EMULATORS),
    region: 'europe-west1',
    directoryUrl,
    offer: CREATOR_OFFER,
  };
}

export const CREATORS: CreatorsConfig = readCreatorsConfig(import.meta.env);

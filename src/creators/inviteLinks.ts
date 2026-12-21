import { appStoreUrl, playStoreUrl, type Campaign, type StoreConfig } from '../lib/storeLinks';

/** One campaign token per creator across all their channels (see `src/config/campaigns.ts`). */
export function creatorCampaign(slug: string): Campaign {
  return { campaign: `cr_${slug}`, source: 'creator', medium: 'referral' };
}

/**
 * Store links of a creator's invite page. The App Store link carries only the campaign token;
 * the Play link also carries the code in its install referrer, where the Android app reads it.
 */
export function creatorStoreLinks(config: StoreConfig, slug: string, code: string, hl?: string): { apple: string; play: string } {
  const campaign = creatorCampaign(slug);
  const play = new URL(playStoreUrl(config, campaign, hl));
  const referrer = new URLSearchParams(play.searchParams.get('referrer') ?? '');
  referrer.set('c', code);
  play.searchParams.set('referrer', referrer.toString());
  return { apple: appStoreUrl(config, campaign), play: play.toString() };
}

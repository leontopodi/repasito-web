import { STORE } from '../config/site';
import { CAMPAIGNS } from '../config/campaigns';
import { appStoreUrl, playStoreUrl, resolveCampaign, type Campaign } from '../lib/storeLinks';
import { track } from './analytics';
import { INVITE_CAMPAIGN, inviteStoreLinks } from '../lib/inviteLinks';
import { creatorCampaign, creatorCode, creatorStoreLinks } from '../creators/inviteLinks';

interface Target {
  readonly campaign: Campaign;
  readonly apple: string;
  readonly play: string;
}

function linksFor(placement: string, hl: string | undefined, params: URLSearchParams, creator: string | null): Target {
  if (placement === 'invite') return { campaign: INVITE_CAMPAIGN, ...inviteStoreLinks(STORE, params, hl) };
  if (placement === 'creator' && creator) return { campaign: creatorCampaign(creator), ...creatorStoreLinks(STORE, creator, hl) };
  const campaign = resolveCampaign(placement, params, CAMPAIGNS);
  return { campaign, apple: appStoreUrl(STORE, campaign), play: playStoreUrl(STORE, campaign, hl) };
}

/**
 * Re-targets store badges for visitors who arrived through a tracked link
 * (`?c=<token>` or `utm_campaign`), so the install is credited to that channel.
 * Reads only the current URL; nothing is stored in the browser.
 */
export function initStoreLinks(): void {
  const params = new URLSearchParams(window.location.search);
  const creator = creatorCode(params.get('c'));

  document.querySelectorAll<HTMLAnchorElement>('a[data-store]').forEach((link) => {
    const placement = link.dataset.placement ?? 'site';
    const { campaign, apple, play } = linksFor(placement, link.dataset.hl, params, creator);

    link.href = link.dataset.store === 'google_play' ? play : apple;

    link.addEventListener('click', () => {
      track('store_click', {
        store: link.dataset.store,
        placement,
        campaign: campaign.campaign,
        locale: link.dataset.locale,
      });
    });
  });
}

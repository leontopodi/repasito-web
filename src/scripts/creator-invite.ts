import { STORE } from '../config/site';
import { creatorCode, creatorStoreLinks } from '../creators/inviteLinks';

/**
 * The invite page of a creator reads whose it is from its own address (`?c=<code>`): the site is public and holds no
 * list of creators. Without a well-formed code the page is a plain invitation.
 */
export function initCreatorInvitePage(): void {
  const page = document.querySelector<HTMLElement>('[data-creator-invite]');
  const code = creatorCode(new URLSearchParams(window.location.search).get('c'));
  if (!page || !code) return;
  const codeElement = page.querySelector<HTMLElement>('[data-invite-code]');
  const status = page.querySelector<HTMLElement>('[data-copy-status]');
  if (codeElement) codeElement.textContent = code;
  page.querySelectorAll<HTMLElement>('[data-invite-detail]').forEach((element) => { element.hidden = false; });
  page.querySelectorAll<HTMLAnchorElement>('a[data-store]').forEach((link) => {
    const links = creatorStoreLinks(STORE, code, link.dataset.hl);
    link.href = link.dataset.store === 'google_play' ? links.play : links.apple;
  });
  // Another language keeps the code.
  document.querySelectorAll<HTMLAnchorElement>('a[hreflang]').forEach((link) => {
    const url = new URL(link.href);
    url.search = new URLSearchParams({ c: code }).toString();
    link.href = url.toString();
  });
  page.querySelector<HTMLButtonElement>('[data-copy-invite]')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code);
      if (status) status.textContent = page.dataset.copied ?? '';
    } catch {
      if (codeElement) window.getSelection()?.selectAllChildren(codeElement);
      if (status) status.textContent = page.dataset.copyFailed ?? '';
    }
  });
}

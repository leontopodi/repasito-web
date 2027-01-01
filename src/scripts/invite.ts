import { creatorCode } from '../creators/inviteLinks';
import { inviteCode, inviteParams } from '../lib/inviteLinks';

/**
 * The page behind every invite link, `/i/?c=<code>`. Whose code it is shows in its form: a friend's code is `RP-` and
 * five characters, anything else well-formed is a creator's. Each has its own block on the page. Without a code the page
 * is a plain invitation with the store badges.
 */
export function initInvitePage(): void {
  const page = document.querySelector<HTMLElement>('[data-invite-page]');
  if (!page) return;
  const params = new URLSearchParams(window.location.search);
  const friend = inviteCode(params.get('c'));
  const creator = creatorCode(params.get('c'));

  if (creator) {
    show(page, '[data-creator-detail]', creator);
    page.querySelectorAll<HTMLElement>('[data-friend-only]').forEach((element) => { element.hidden = true; });
  } else if (friend) {
    show(page, '[data-invite-detail]', friend);
  }

  // Switching the site's language must keep the invitation and selected section.
  const query = (creator ? new URLSearchParams({ c: creator }) : inviteParams(params)).toString();
  document.querySelectorAll<HTMLAnchorElement>('a[hreflang]').forEach((link) => {
    const url = new URL(link.href);
    url.search = query;
    link.href = url.toString();
  });
}

/** Reveals the blocks that belong to this kind of code, with the code and its Copy button filled in. */
function show(page: HTMLElement, blocks: string, code: string): void {
  page.querySelectorAll<HTMLElement>(blocks).forEach((block) => {
    block.hidden = false;
    const codeElement = block.querySelector<HTMLElement>('[data-invite-code]');
    if (!codeElement) return;
    codeElement.textContent = code;
    const status = block.querySelector<HTMLElement>('[data-copy-status]');
    block.querySelector<HTMLButtonElement>('[data-copy-invite]')?.addEventListener('click', () => void copy(code, codeElement, status, page.dataset));
  });
}

async function copy(code: string, codeElement: HTMLElement, status: HTMLElement | null, text: DOMStringMap): Promise<void> {
  let message = text.copied;
  try {
    await navigator.clipboard.writeText(code);
  } catch {
    // No access to the clipboard: select the code, so that it can be copied by hand.
    window.getSelection()?.selectAllChildren(codeElement);
    message = text.copyFailed;
  }
  if (status) status.textContent = message ?? '';
}

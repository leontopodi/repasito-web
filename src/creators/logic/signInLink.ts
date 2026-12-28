/**
 * A sign-in link carries the address it was sent to in the fragment of the page it returns to.
 * Opening it in another browser than the one that asked for it (a mail app's own browser, another
 * device) then needs no retyping. A fragment never reaches a server, so the address stays out of logs.
 */
const PARAM = 'e';

function encode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decode(value: string): string {
  const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

const normalized = (email: string): string => email.trim().toLowerCase();

/** The page a sign-in link returns to, remembering who it was sent to. */
export function withSignInEmail(returnUrl: string, email: string): string {
  const url = new URL(returnUrl);
  url.hash = new URLSearchParams({ [PARAM]: encode(normalized(email)) }).toString();
  return url.toString();
}

/** The address an opened sign-in link was sent to, or `null` if the link does not say. */
export function signInEmailOf(link: string): string | null {
  try {
    const value = new URLSearchParams(new URL(link).hash.slice(1)).get(PARAM);
    const email = value ? normalized(decode(value)) : '';
    return /^[^\s@]+@[^\s@]+$/.test(email) && email.length <= 254 ? email : null;
  } catch {
    return null;
  }
}

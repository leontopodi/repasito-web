import type { CodeProblem } from '../api/types';

/** Mirrors the backend's rules so the form can answer before the server does. The server decides. */
const RESERVED = new Set(['REPASITO', 'ADMIN', 'CREATOR', 'CREATORS', 'TEST', 'SUPPORT', 'APPLE', 'GOOGLE']);
const INVITE_FORM = /^RP[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{5}$/;

export function normalizeCreatorCode(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]/g, '');
}

export function creatorCodeProblem(raw: string): Exclude<CodeProblem, 'taken'> | null {
  const code = normalizeCreatorCode(raw);
  if (!/^[A-Z0-9]{4,16}$/.test(code)) return 'format';
  if (INVITE_FORM.test(code)) return 'invite_form';
  if (RESERVED.has(code)) return 'reserved';
  return null;
}

export const creatorSlug = (code: string): string => normalizeCreatorCode(code).toLowerCase();

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()) && value.trim().length <= 254;
}

/** Instagram handles: letters, digits, dots and underscores, at most 30 characters. Stored without `@`. */
export function normalizeInstagram(raw: string): string | null {
  const handle = raw.trim().replace(/^@/, '').toLowerCase();
  if (handle === '') return '';
  return /^[a-z0-9._]{1,30}$/.test(handle) ? handle : null;
}

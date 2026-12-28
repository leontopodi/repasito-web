import { describe, expect, it } from 'vitest';
import { readCreatorsConfig, CREATOR_OFFER } from '../src/creators/config';
import { createDemoBackend } from '../src/creators/api/demo';
import { ApiError, type Dashboard, type Session } from '../src/creators/api/types';
import { CREATOR_COPY } from '../src/creators/i18n';
import { creatorCode, creatorStoreLinks } from '../src/creators/inviteLinks';
import { signInEmailOf, withSignInEmail } from '../src/creators/logic/signInLink';
import { adminReducer, creatorLinks, initialAdminState, invitationMailto, parseRoute, routeHash, type AdminRoute } from '../src/creators/logic/adminMachine';
import { creatorCodeProblem, creatorSlug, isEmail, normalizeCreatorCode, normalizeInstagram } from '../src/creators/logic/code';
import { creatorReducer, INITIAL_CREATOR_VIEW, resendWait, type CreatorEvent, type CreatorView } from '../src/creators/logic/creatorMachine';
import { fill, followerDeal, formatCountry, formatDays, formatLocal, formatMoney, formatMonth, formatShort, offerSentence, parseCents } from '../src/creators/logic/format';
import { periodReport } from '../src/creators/logic/report';
import { LOCALES } from '../src/i18n/locales';

const FIREBASE = { PUBLIC_FIREBASE_API_KEY: 'k', PUBLIC_FIREBASE_AUTH_DOMAIN: 'd', PUBLIC_FIREBASE_PROJECT_ID: 'p', PUBLIC_FIREBASE_APP_ID: 'a' };
const store = { appStoreId: '6787456464', appleProviderToken: '128847862', playPackage: 'com.leontopodi.danceup.android' };
const BOB: Session = { email: 'bob@example.com', provider: 'emailLink' };
const dashboard = (): Dashboard => ({
  creator: { id: 'salsabob', code: 'SALSABOB', slug: 'salsabob', name: 'Bob', state: 'active', sharePercent: 30 },
  earnings: { readyCents: 0, pendingCents: 0, paidCents: 0 },
  report: { months: [], prices: {}, videos: [] }, followerDiscountPercent: 20, updatedAt: 0,
});

describe('creator pages configuration', () => {
  it('builds no creator pages by default', () => {
    expect(readCreatorsConfig({})).toMatchObject({ enabled: false, demo: false, linksEnabled: false, firebase: null, offer: CREATOR_OFFER });
  });
  it('enables the pages with a complete Firebase configuration', () => {
    expect(readCreatorsConfig({ ...FIREBASE, PUBLIC_CREATORS_ENABLED: 'true' })).toMatchObject({ enabled: true, demo: false, firebase: { projectId: 'p' } });
  });
  it('refuses to enable the pages without a Firebase configuration', () => {
    expect(() => readCreatorsConfig({ PUBLIC_CREATORS_ENABLED: 'true' })).toThrow(/PUBLIC_FIREBASE/);
  });
  it('never combines demo mode with a real backend', () => {
    expect(() => readCreatorsConfig({ ...FIREBASE, PUBLIC_CREATORS_DEMO: 'true' })).toThrow(/demo/i);
    expect(readCreatorsConfig({ PUBLIC_CREATORS_DEMO: 'true' })).toMatchObject({ enabled: true, demo: true, firebase: null });
  });
  it('switches the invite page on by itself', () => {
    expect(readCreatorsConfig({ ...FIREBASE, PUBLIC_CREATORS_ENABLED: 'true', PUBLIC_CREATOR_LINKS_ENABLED: 'true' }).linksEnabled).toBe(true);
  });
});

describe('creator codes', () => {
  it.each([['salsa bob', 'SALSABOB'], ['Salsa-Bob', 'SALSABOB'], [' tango1 ', 'TANGO1']])('normalizes %s', (raw, code) => {
    expect(normalizeCreatorCode(raw)).toBe(code);
    expect(creatorCodeProblem(raw)).toBeNull();
  });
  it.each([['abc', 'format'], ['ABCDEFGHIJKLMNOPQ', 'format'], ['SALSA_BOB', 'format'], ['ñandú1', 'format'], ['RP7K2M9', 'invite_form'], ['rp-7k2m9', 'invite_form'], ['admin', 'reserved'], ['RePasito', 'reserved']])(
    'refuses %s as %s', (raw, problem) => { expect(creatorCodeProblem(raw)).toBe(problem); });
  it('accepts a code that only resembles an invite code', () => {
    // 0, 1, I, L and O are not in the invite alphabet, and seven characters are required.
    expect(creatorCodeProblem('RP7K2M0')).toBeNull();
    expect(creatorCodeProblem('RPDANCE1')).toBeNull();
  });
  it('derives the slug', () => { expect(creatorSlug('Salsa Bob')).toBe('salsabob'); });
  it('validates emails and Instagram handles', () => {
    expect(isEmail('bob@example.com')).toBe(true);
    expect(isEmail('bob@example')).toBe(false);
    expect(isEmail('bob example@x.io')).toBe(false);
    expect(normalizeInstagram('@Salsa.Bob_1')).toBe('salsa.bob_1');
    expect(normalizeInstagram('')).toBe('');
    expect(normalizeInstagram('salsa bob')).toBeNull();
  });
});

describe('formatting', () => {
  it('formats money and months in the page language', () => {
    expect(formatMoney(14280, 'en')).toBe('$142.80');
    expect(formatMoney(-1250, 'en')).toBe('-$12.50');
    expect(formatMonth('2027-02', 'en')).toBe('February 2027');
    expect(formatMonth('2027-02', 'es')).toMatch(/febrero/);
  });
  it('fills placeholders and leaves unknown ones visible', () => {
    expect(fill('Hi {name}, {count} left {missing}', { name: 'Bob', count: 3 })).toBe('Hi Bob, 3 left {missing}');
  });
  it('writes counts, days and prices the way the page language does', () => {
    expect([formatShort(9999, 'en'), formatShort(45_600, 'en'), formatShort(142_000, 'en')]).toEqual(['9,999', '45.6K', '142K']);
    expect(formatDays(Date.UTC(2026, 11, 1), Date.UTC(2026, 11, 7), 'en')).toMatch(/^December 1.+7$/);
    expect(formatLocal(639_000, 'MXN', true, 'en')).toBe('639');
    expect(formatLocal(39_244, 'EUR', false, 'en')).toBe('39.24');
    expect(formatLocal(5_700_000, 'JPY', false, 'en')).toBe('5,700');
    expect([formatCountry('MX', 'es'), formatCountry('??', 'en')]).toEqual(['México', '??']);
  });
  it('parses typed amounts', () => {
    expect(parseCents('142.80')).toBe(14280);
    expect(parseCents('142,8')).toBe(14280);
    expect(parseCents('7')).toBe(700);
    expect(parseCents('1.234')).toBeNull();
    expect(parseCents('abc')).toBeNull();
  });
});

describe('creator page state', () => {
  const run = (events: readonly CreatorEvent[], from: CreatorView = INITIAL_CREATOR_VIEW): CreatorView => events.reduce(creatorReducer, from);

  it('shows the sign-in form once no session is known', () => {
    expect(run([{ type: 'session', session: null }])).toEqual({ view: 'signedOut', error: null, sending: false });
  });
  it('walks through requesting a link', () => {
    const sending = run([{ type: 'session', session: null }, { type: 'sendStarted' }]);
    expect(sending).toMatchObject({ view: 'signedOut', sending: true });
    const sent = creatorReducer(sending, { type: 'linkSent', email: 'bob@example.com', at: 1000 });
    expect(sent).toEqual({ view: 'linkSent', email: 'bob@example.com', sentAt: 1000, resending: false });
    expect(creatorReducer(sent, { type: 'session', session: null })).toBe(sent);
    expect(creatorReducer(sent, { type: 'useAnotherEmail' })).toMatchObject({ view: 'signedOut' });
  });
  it('reports a rejected address and a failed send', () => {
    const base = run([{ type: 'session', session: null }, { type: 'sendStarted' }]);
    expect(creatorReducer(base, { type: 'sendRejected', reason: 'invalid_email' })).toEqual({ view: 'signedOut', error: 'invalid_email', sending: false });
    expect(creatorReducer(base, { type: 'sendRejected', reason: 'send_failed' })).toMatchObject({ error: 'send_failed' });
  });
  it('lets the link be sent again after a minute', () => {
    expect(resendWait(0, 1_000)).toBe(59);
    expect(resendWait(0, 60_000)).toBe(0);
    expect(resendWait(0, 600_000)).toBe(0);
  });
  it('asks for the address on another device, and flags a wrong one', () => {
    const asked = run([{ type: 'linkNeedsEmail' }]);
    expect(asked).toEqual({ view: 'confirmEmail', error: false, working: false });
    expect(creatorReducer(asked, { type: 'session', session: null })).toBe(asked);
    const again = run([{ type: 'confirmStarted' }, { type: 'linkNeedsEmail' }], asked);
    expect(again).toEqual({ view: 'confirmEmail', error: true, working: false });
  });
  it('returns to the form when the link is expired', () => {
    expect(run([{ type: 'linkInvalid' }])).toEqual({ view: 'signedOut', error: 'link_invalid', sending: false });
  });
  it('keeps the numbers on screen when a reload fails', () => {
    const signedIn = run([{ type: 'session', session: BOB }]);
    expect(signedIn).toEqual({ view: 'signedIn', session: BOB, dashboard: null, failed: false });
    const numbers = dashboard();
    const loaded = creatorReducer(signedIn, { type: 'loaded', dashboard: numbers });
    expect(loaded).toMatchObject({ dashboard: numbers, failed: false });
    const failed = run([{ type: 'loadStarted' }, { type: 'loadFailed' }], loaded);
    expect(failed).toMatchObject({ dashboard: numbers, failed: true });
    expect(creatorReducer(failed, { type: 'session', session: BOB })).toBe(failed);
  });
  it('lets nobody in who is not a creator, and says so after the sign-out', () => {
    const refused = run([{ type: 'session', session: BOB }, { type: 'loaded', dashboard: { creator: null } }]);
    expect(refused).toEqual({ view: 'signedOut', error: 'not_linked', sending: false });
    expect(creatorReducer(refused, { type: 'session', session: null })).toBe(refused);
  });
  it('drops everything on sign-out', () => {
    const signedIn = run([{ type: 'session', session: BOB }, { type: 'loaded', dashboard: dashboard() }]);
    expect(creatorReducer(signedIn, { type: 'session', session: null })).toEqual({ view: 'signedOut', error: null, sending: false });
  });
});

describe('admin page state', () => {
  it.each<[string, AdminRoute]>([['', { name: 'list' }], ['#/', { name: 'list' }], ['#/add', { name: 'add' }], ['#/added/salsabob', { name: 'added', id: 'salsabob' }],
    ['#/c/salsabob', { name: 'creator', id: 'salsabob' }], ['#/c/<script>', { name: 'list' }], ['#/c/ab', { name: 'list' }]])('reads the route %s', (hash, route) => {
    expect(parseRoute(hash)).toEqual(route);
  });
  it('round-trips routes through the hash', () => {
    for (const route of [{ name: 'list' }, { name: 'add' }, { name: 'added', id: 'salsabob' }, { name: 'creator', id: 'salsabob' }] as const) {
      expect(parseRoute(routeHash(route))).toEqual(route);
    }
  });
  it('grants access only after the list loads, and denies on refusal', async () => {
    const admin: Session = { email: 'marti@example.com', provider: 'google' };
    const checking = adminReducer(initialAdminState({ name: 'list' }), { type: 'session', session: admin });
    expect(checking.access).toBe('checking');
    expect(adminReducer(checking, { type: 'denied' }).access).toBe('denied');
    expect(adminReducer(checking, { type: 'listFailed' })).toMatchObject({ access: 'checking', listFailed: true });
    const backend = createDemoBackend(() => Date.UTC(2026, 11, 20), 0);
    await backend.auth.signInWithGoogle();
    const list = await backend.api.adminList();
    const allowed = adminReducer(checking, { type: 'listLoaded', list });
    expect(allowed).toMatchObject({ access: 'allowed', listFailed: false });
    const detail = await backend.api.adminGet('salsabob');
    const withDetail = adminReducer(allowed, { type: 'detailLoaded', detail });
    expect(withDetail.details.salsabob).toBe(detail);
    expect(adminReducer(withDetail, { type: 'invalidate', id: 'salsabob' }).details.salsabob).toBeUndefined();
    expect(adminReducer(withDetail, { type: 'session', session: null })).toMatchObject({ access: 'signedOut', list: null, details: {} });
  });
  it('builds the links and the message for a creator', () => {
    const links = creatorLinks('https://repasito.app/', 'SALSABOB');
    expect(links).toEqual({ invite: 'repasito.app/i/creator/?c=SALSABOB', page: 'repasito.app/creators' });
    // The invitation's text comes from the backend; the page only turns it into a mail for the admin's own mail app.
    const mail = new URL(invitationMailto('bob+salsa@example.com', { subject: 'An invitation', text: 'Hi Bob,\n\nYour code: SALSABOB & more' }));
    expect(mail.protocol).toBe('mailto:');
    expect(decodeURIComponent(mail.pathname)).toBe('bob+salsa@example.com');
    expect(mail.searchParams.get('subject')).toBe('An invitation');
    expect(mail.searchParams.get('body')).toBe('Hi Bob,\n\nYour code: SALSABOB & more');
  });
  it('states the follower deal the apps deliver: the discount alone while there is no free week', () => {
    expect(CREATOR_OFFER).toEqual({ trialDays: 0, percent: 20 });
    expect(offerSentence(CREATOR_OFFER, CREATOR_COPY.en.inviteOffer, CREATOR_COPY.en.inviteOfferNoTrial)).toBe('Get 20% off your first year of the yearly plan.');
    expect(offerSentence({ trialDays: 7, percent: 20 }, CREATOR_COPY.en.inviteOffer, CREATOR_COPY.en.inviteOfferNoTrial)).toBe('Get 7 days free, then 20% off your first year.');
    expect(followerDeal(CREATOR_OFFER)).toBe('20% off their first year of the yearly plan');
    expect(followerDeal({ trialDays: 7, percent: 20 })).toBe('7 days free, then 20% off their first year');
  });
  it('has an invite sentence with one percent placeholder and no days in every language', () => {
    for (const [locale, copy] of Object.entries(CREATOR_COPY)) {
      expect(copy.inviteOfferNoTrial.match(/\{percent\}/g), locale).toHaveLength(1);
      expect(copy.inviteOfferNoTrial, locale).not.toContain('{days}');
    }
  });
  it('keeps the creator\'s terms out of the page\'s own wording: the backend states them', () => {
    for (const [locale, copy] of Object.entries(CREATOR_COPY)) {
      expect(Object.keys(copy).filter((key) => ['share12', 'offer', 'offerNoTrial', 'readyNote', 'pendingNote'].includes(key)), locale).toEqual([]);
      // No sentence of the creator area carries a percentage or a payout rule. The followers' discount is public, and filled in.
      const creatorArea = Object.entries(copy).filter(([key]) => !key.startsWith('invite') && key !== 'priceCode').map(([, text]) => text).join(' ');
      expect(creatorArea, locale).not.toMatch(/\{percent\}|%/);
    }
  });
  it('words the page with the screenshots in every language', () => {
    for (const [locale, copy] of Object.entries(CREATOR_COPY)) {
      for (const key of ['assetsTitle', 'assetsBody', 'assetsWhere', 'assetsAll', 'assetsBack', 'assetsLanguage', 'assetsArrows', 'assetsClean', 'assetsRecording', 'assetsScreenshots', 'assetsDownload', 'assetsPreparing'] as const) {
        expect(copy[key].trim().length, `${locale}.${key}`).toBeGreaterThan(0);
      }
      expect(copy.assetsVersion.match(/\{version\}/g), locale).toHaveLength(1);
    }
    expect(CREATOR_COPY['es-es'].assetsBody).toContain('vídeos');
    expect(CREATOR_COPY.es.assetsBody).toContain('videos');
  });
  it('carries the address of a sign-in link in the fragment of the page it returns to', () => {
    const returnUrl = withSignInEmail('https://repasito.app/creators/', ' Bob+Salsa@Example.com ');
    expect(new URL(returnUrl).search).toBe('');
    expect(returnUrl).not.toContain('example.com');
    // What Firebase's handler makes of it: its own parameters in the query, the fragment untouched.
    const opened = returnUrl.replace('/#', '/?apiKey=k&oobCode=c&mode=signIn&lang=en#');
    expect(signInEmailOf(opened)).toBe('bob+salsa@example.com');
    expect(signInEmailOf(withSignInEmail('https://repasito.app/es/creators/', 'josé@example.com'))).toBe('josé@example.com');
    for (const link of ['https://repasito.app/creators/?oobCode=c', 'https://repasito.app/creators/#e=', 'https://repasito.app/creators/#e=%%%', 'https://repasito.app/creators/#e=bm90LWFuLWVtYWls', 'not a url']) {
      expect(signInEmailOf(link)).toBeNull();
    }
  });
});

describe('demo backend', () => {
  const now = (): number => Date.UTC(2026, 11, 20, 12);
  it('signs a creator in by link and shows only their numbers', async () => {
    const backend = createDemoBackend(now, 0);
    const sessions: (Session | null)[] = [];
    backend.auth.subscribe((session) => sessions.push(session));
    await expect(backend.api.dashboard('en')).rejects.toMatchObject({ code: 'unauthenticated' });
    await backend.auth.sendSignInLink('Bob@Example.com', 'https://repasito.app/creators/');
    await backend.auth.openDemoLink?.();
    expect(sessions).toEqual([null, BOB]);
    const own = await backend.api.dashboard('en');
    if (!own.creator) throw new Error('expected a creator');
    expect(own.creator.code).toBe('SALSABOB');
    // The sentence that states when money is paid comes with the numbers; the demo's is a stand-in.
    expect(JSON.stringify(own.terms)).not.toMatch(/%|\d/);
    const total = periodReport(own.report, { kind: 'total' }, now());
    expect([total.earnedCents, total.paidCents, total.subscribers]).toEqual([22_000, 12_000, 23]);
    await expect(backend.api.adminList()).rejects.toMatchObject({ code: 'permission-denied' });
  });
  it('answers an unknown email with no creator', async () => {
    const backend = createDemoBackend(now, 0);
    await backend.auth.sendSignInLink('nobody@example.com', 'x');
    await backend.auth.openDemoLink?.();
    expect(await backend.api.dashboard('en')).toEqual({ creator: null });
  });
  it('adds a creator, refuses duplicates and keeps totals consistent', async () => {
    const backend = createDemoBackend(now, 0);
    await backend.auth.signInWithGoogle();
    const before = await backend.api.adminList();
    expect(before.totals).toMatchObject({ added: 412, subscribed: 57, owedCents: 24000, earnedCents: 55000 });
    expect(await backend.api.adminCheckCode('salsa bob')).toEqual({ code: 'SALSABOB', available: false, reason: 'taken' });
    expect(await backend.api.adminCheckCode('rp-7k2m9')).toMatchObject({ available: false, reason: 'invite_form' });
    expect(await backend.api.adminCheckCode('tangomia')).toEqual({ code: 'TANGOMIA', available: true });
    const input = { code: 'tangomia', name: 'Mia', email: 'Mia@Example.com', instagram: 'tangomia', sharePercent: 40, style: 'bachata' } as const;
    const created = await backend.api.adminCreate(input);
    expect(created.invitedAt).toBeNull();
    const invitation = await backend.api.adminSendInvitation(created.id);
    expect([invitation.status, invitation.invitedAt]).toEqual(['sent', now()]);
    expect((await backend.api.adminGet(created.id)).creator.invitedAt).toBe(now());
    expect(created).toMatchObject({ id: 'tangomia', code: 'TANGOMIA', email: 'mia@example.com', state: 'active', sharePercent: 40, style: 'bachata', owedCents: 0 });
    expect((await backend.api.adminUpdate(created.id, { style: 'salsa' })).style).toBe('salsa');
    await expect(backend.api.adminCreate(input)).rejects.toBeInstanceOf(ApiError);
    expect((await backend.api.adminList()).creators).toHaveLength(5);
  });
  it('makes logins for the example page and switches them off', async () => {
    const backend = createDemoBackend(now, 0);
    await expect(backend.api.adminDemoIssue({ username: 'TANGOMIA', name: 'Mia' })).rejects.toMatchObject({ code: 'unauthenticated' });
    await backend.auth.signInWithGoogle();
    const { login, password } = await backend.api.adminDemoIssue({ username: 'tango mia', name: 'Mia' });
    expect(login).toMatchObject({ username: 'TANGOMIA', name: 'Mia', state: 'active' });
    expect(JSON.stringify(await backend.api.adminDemoList())).not.toContain(password);
    expect((await backend.api.exampleDashboard('tangomia', password, 'en')).creator).toEqual({ code: 'TANGOMIA', name: 'Mia' });
    await expect(backend.api.exampleDashboard('tangomia', '123', 'en')).rejects.toMatchObject({ code: 'permission-denied' });
    await backend.api.adminDemoState('TANGOMIA', 'off');
    await expect(backend.api.exampleDashboard('tangomia', password, 'en')).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(backend.api.adminDemoIssue({ username: 'NONAME' })).rejects.toMatchObject({ code: 'invalid' });
  });
  it('records a payout only for the amount on screen, and treats ended as final', async () => {
    const backend = createDemoBackend(now, 0);
    await backend.auth.signInWithGoogle();
    await expect(backend.api.adminRecordPayout('salsabob', 100, now(), '')).rejects.toMatchObject({ code: 'stale' });
    const payout = await backend.api.adminRecordPayout('salsabob', 7000, now(), 'IBAN transfer');
    expect(payout).toMatchObject({ amountCents: 7000, note: 'IBAN transfer' });
    const detail = await backend.api.adminGet('salsabob');
    expect(detail.creator).toMatchObject({ owedCents: 0, paidCents: 19000 });
    expect(detail.payouts[0]).toEqual(payout);
    expect((await backend.api.adminUpdate('salsabob', { state: 'ended' })).state).toBe('ended');
    await expect(backend.api.adminUpdate('salsabob', { state: 'active' })).rejects.toMatchObject({ code: 'invalid' });
  });
});

describe('creator invite pages', () => {
  it('takes the code from the address, in any spelling, and nothing that is not one', () => {
    expect(['salsabob', 'SALSA-BOB', ' salsa bob '].map(creatorCode)).toEqual(['SALSABOB', 'SALSABOB', 'SALSABOB']);
    for (const bad of [null, '', 'a b', 'RP-7K2M9', 'admin', '<b>SALSABOB</b>', 'X'.repeat(17)]) expect(creatorCode(bad)).toBeNull();
  });
  it('credits the creator on the App Store link and carries the code only in the Play referrer', () => {
    const links = creatorStoreLinks(store, 'SALSABOB', 'es-419');
    const apple = new URL(links.apple);
    expect(apple.searchParams.get('ct')).toBe('cr_salsabob');
    expect(links.apple).not.toContain('SALSABOB');
    const play = new URL(links.play);
    expect(play.searchParams.get('hl')).toBe('es-419');
    expect(Object.fromEntries(new URLSearchParams(play.searchParams.get('referrer')!))).toEqual({ utm_source: 'creator', utm_medium: 'referral', utm_campaign: 'cr_salsabob', c: 'SALSABOB' });
  });
});

describe('creator copy', () => {
  const placeholders = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]!).sort();
  it.each(LOCALES.map((locale) => locale.slug))('is complete in %s, with the placeholders of the English text', (slug) => {
    const copy = CREATOR_COPY[slug];
    for (const [key, english] of Object.entries(CREATOR_COPY.en)) {
      const text = copy[key as keyof typeof copy];
      expect(text.trim(), key).not.toBe('');
      expect(placeholders(text), key).toEqual(placeholders(english));
    }
  });
  it('keeps the attribution text the rates provider asks for', () => {
    for (const locale of LOCALES) expect(CREATOR_COPY[locale.slug].rates).toBe('Rates By Exchange Rate API');
  });
});

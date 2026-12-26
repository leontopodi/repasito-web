import { describe, expect, it } from 'vitest';
import { readCreatorsConfig, CREATOR_OFFER } from '../src/creators/config';
import { createDemoBackend } from '../src/creators/api/demo';
import { ApiError, type Dashboard, type Session } from '../src/creators/api/types';
import { loadCreatorDirectory, parseDirectory } from '../src/creators/directory';
import { CREATOR_COPY } from '../src/creators/i18n';
import { creatorStoreLinks } from '../src/creators/inviteLinks';
import { signInEmailOf, withSignInEmail } from '../src/creators/logic/signInLink';
import { adminReducer, creatorLinks, initialAdminState, invitationMailto, parseRoute, routeHash, type AdminRoute } from '../src/creators/logic/adminMachine';
import { creatorCodeProblem, creatorSlug, isEmail, normalizeCreatorCode, normalizeInstagram } from '../src/creators/logic/code';
import { creatorReducer, INITIAL_CREATOR_VIEW, resendWait, shownDashboard, type CreatorEvent, type CreatorView } from '../src/creators/logic/creatorMachine';
import { chartBars, fill, followerDeal, formatMoney, formatMonth, funnelRows, offerSentence, parseCents, visibleStatements } from '../src/creators/logic/format';
import { LOCALES } from '../src/i18n/locales';

const FIREBASE = { PUBLIC_FIREBASE_API_KEY: 'k', PUBLIC_FIREBASE_AUTH_DOMAIN: 'd', PUBLIC_FIREBASE_PROJECT_ID: 'p', PUBLIC_FIREBASE_APP_ID: 'a' };
const store = { appStoreId: '6787456464', appleProviderToken: '128847862', playPackage: 'com.leontopodi.danceup.android' };
const BOB: Session = { email: 'bob@example.com', provider: 'emailLink' };
const dashboard = (overrides: Partial<Dashboard> = {}): Dashboard => ({
  creator: { id: 'salsabob', code: 'SALSABOB', slug: 'salsabob', name: 'Bob', state: 'active', sharePercent: 30 },
  earnings: { readyCents: 0, pendingCents: 0, paidCents: 0 },
  followers: { added: 0, trials: 0, subscribed: 0, refunded: 0 },
  weekly: [], statements: [], updatedAt: 0, ...overrides,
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
  it('needs the directory address before it builds creator invite pages', () => {
    expect(() => readCreatorsConfig({ ...FIREBASE, PUBLIC_CREATORS_ENABLED: 'true', PUBLIC_CREATOR_LINKS_ENABLED: 'true' })).toThrow(/DIRECTORY/);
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
    expect(formatMoney(-2040, 'en')).toBe('-$20.40');
    expect(formatMonth('2027-02', 'en')).toBe('February 2027');
    expect(formatMonth('2027-02', 'es')).toMatch(/febrero/);
  });
  it('fills placeholders and leaves unknown ones visible', () => {
    expect(fill('Hi {name}, {count} left {missing}', { name: 'Bob', count: 3 })).toBe('Hi Bob, 3 left {missing}');
  });
  it('sizes funnel bars against the widest row', () => {
    expect(funnelRows({ added: 148, trials: 61, subscribed: 23, refunded: 1 }).map((row) => row.width)).toEqual([100, 41, 16]);
    expect(funnelRows({ added: 0, trials: 0, subscribed: 0, refunded: 0 }).map((row) => row.width)).toEqual([0, 0, 0]);
    expect(funnelRows({ added: 1000, trials: 1, subscribed: 0, refunded: 0 }).map((row) => row.width)).toEqual([100, 2, 0]);
  });
  it('sizes chart bars and marks the current week', () => {
    const bars = chartBars([{ weekStart: 1, count: 0 }, { weekStart: 2, count: 3 }, { weekStart: 3, count: 6 }]);
    expect(bars.map((bar) => bar.height)).toEqual([0, 50, 100]);
    expect(bars.map((bar) => bar.current)).toEqual([false, false, true]);
    expect(chartBars([{ weekStart: 1, count: 0 }])[0]?.height).toBe(0);
  });
  it('lists the latest twelve statements that carry an amount', () => {
    const statements = Array.from({ length: 14 }, (_, index) => ({ month: `2026-${String(index + 1).padStart(2, '0')}`, amountCents: index === 3 ? 0 : 100, state: 'paid' as const }));
    const shown = visibleStatements(statements);
    expect(shown).toHaveLength(12);
    expect(shown[0]?.month).toBe('2026-14');
    expect(shown.some((statement) => statement.amountCents === 0)).toBe(false);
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
  it('loads the month first, caches periods and keeps numbers visible when a reload fails', () => {
    const signedIn = run([{ type: 'session', session: BOB }]);
    expect(signedIn).toMatchObject({ view: 'signedIn', period: 'month', loading: true, data: {} });
    const month = dashboard({ followers: { added: 41, trials: 17, subscribed: 6, refunded: 0 } });
    const loaded = creatorReducer(signedIn, { type: 'loaded', period: 'month', dashboard: month });
    expect(loaded).toMatchObject({ loading: false, failed: false });
    const all = creatorReducer(loaded, { type: 'periodChosen', period: 'all' });
    expect(all).toMatchObject({ period: 'all', loading: true });
    if (all.view !== 'signedIn') throw new Error('expected signedIn');
    expect(shownDashboard(all)).toBe(month);
    const failed = creatorReducer(all, { type: 'loadFailed' });
    expect(failed).toMatchObject({ failed: true, loading: false });
    const back = creatorReducer(failed, { type: 'periodChosen', period: 'month' });
    expect(back).toMatchObject({ period: 'month', loading: false, failed: false });
    expect(creatorReducer(back, { type: 'session', session: BOB })).toBe(back);
  });
  it('drops everything on sign-out', () => {
    const signedIn = run([{ type: 'session', session: BOB }, { type: 'loaded', period: 'month', dashboard: dashboard() }]);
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
    const links = creatorLinks('https://repasito.app/', 'salsabob');
    expect(links).toEqual({ invite: 'repasito.app/i/salsabob', page: 'repasito.app/creators' });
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
      // No sentence of the creator area carries a percentage or a payout rule.
      const creatorArea = Object.entries(copy).filter(([key]) => !key.startsWith('invite')).map(([, text]) => text).join(' ');
      expect(creatorArea, locale).not.toMatch(/\{percent\}|%/);
    }
  });
  it('words the page with the screenshots in every language', () => {
    for (const [locale, copy] of Object.entries(CREATOR_COPY)) {
      for (const key of ['assetsTitle', 'assetsBody', 'assetsOpen', 'assetsBack', 'assetsLanguage', 'assetsArrows', 'assetsClean', 'assetsRecording', 'assetsScreenshots', 'assetsDownload', 'assetsPreparing'] as const) {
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
    await expect(backend.api.dashboard('month', 'en')).rejects.toMatchObject({ code: 'unauthenticated' });
    await backend.auth.sendSignInLink('Bob@Example.com', 'https://repasito.app/creators/');
    await backend.auth.openDemoLink?.();
    expect(sessions).toEqual([null, BOB]);
    const all = await backend.api.dashboard('all', 'en');
    expect(all.creator?.code).toBe('SALSABOB');
    // A creator's own page gets the sentences that state their terms; the demo's are stand-ins.
    expect(Object.keys(all.terms ?? {}).sort()).toEqual(['offer', 'pendingNote', 'readyNote', 'share']);
    expect(JSON.stringify(all.terms)).not.toMatch(/%/);
    expect(all.followers).toEqual({ added: 148, trials: 61, subscribed: 23, refunded: 1 });
    expect(all.weekly).toHaveLength(8);
    expect(all.weekly.reduce((sum, week) => sum + week.count, 0)).toBe(23);
    expect(new Date(all.weekly[7]!.weekStart).getUTCDay()).toBe(1);
    await expect(backend.api.adminList()).rejects.toMatchObject({ code: 'permission-denied' });
  });
  it('answers an unknown email with no creator', async () => {
    const backend = createDemoBackend(now, 0);
    await backend.auth.sendSignInLink('nobody@example.com', 'x');
    await backend.auth.openDemoLink?.();
    const unknown = await backend.api.dashboard('month', 'en');
    expect([unknown.creator, unknown.terms]).toEqual([null, undefined]);
  });
  it('adds a creator, refuses duplicates and keeps totals consistent', async () => {
    const backend = createDemoBackend(now, 0);
    await backend.auth.signInWithGoogle();
    const before = await backend.api.adminList();
    expect(before.totals).toMatchObject({ added: 412, subscribed: 57, owedCents: 48960, earnedCents: 112200 });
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
  it('records a payout only for the amount on screen, and treats ended as final', async () => {
    const backend = createDemoBackend(now, 0);
    await backend.auth.signInWithGoogle();
    await expect(backend.api.adminRecordPayout('salsabob', 100, now(), '')).rejects.toMatchObject({ code: 'stale' });
    const payout = await backend.api.adminRecordPayout('salsabob', 14280, now(), 'IBAN transfer');
    expect(payout).toMatchObject({ amountCents: 14280, note: 'IBAN transfer' });
    const detail = await backend.api.adminGet('salsabob');
    expect(detail.creator).toMatchObject({ owedCents: 0, paidCents: 38760 });
    expect(detail.payouts[0]).toEqual(payout);
    expect((await backend.api.adminUpdate('salsabob', { state: 'ended' })).state).toBe('ended');
    await expect(backend.api.adminUpdate('salsabob', { state: 'active' })).rejects.toMatchObject({ code: 'invalid' });
  });
});

describe('creator invite pages', () => {
  it('keeps only well-formed directory entries', () => {
    expect(parseDirectory({ creators: [{ code: 'salsabob' }, { code: 'RP-7K2M9' }, { code: 'a b' }, { code: 7 }, null, { code: 'SALSABOB' }, { code: 'Admin' }, { code: 'BAILALUCIA' }] }))
      .toEqual([{ slug: 'bailalucia', code: 'BAILALUCIA' }, { slug: 'salsabob', code: 'SALSABOB' }]);
    expect(() => parseDirectory({})).toThrow(/creators/);
  });
  it('reads no directory unless the pages are switched on', async () => {
    const fetcher = (() => { throw new Error('must not be called'); }) as unknown as typeof fetch;
    expect(await loadCreatorDirectory(readCreatorsConfig({}), fetcher)).toEqual([]);
  });
  it('fails the build with a clear message when the directory is unreachable', async () => {
    const config = readCreatorsConfig({ ...FIREBASE, PUBLIC_CREATORS_ENABLED: 'true', PUBLIC_CREATOR_LINKS_ENABLED: 'true', PUBLIC_CREATOR_DIRECTORY_URL: 'https://example.com/dir' });
    await expect(loadCreatorDirectory(config, (async () => new Response('', { status: 503 })) as typeof fetch)).rejects.toThrow(/answered 503/);
    await expect(loadCreatorDirectory(config, (async () => { throw new Error('offline'); }) as typeof fetch)).rejects.toThrow(/could not be reached: offline/);
    const ok = (async () => new Response(JSON.stringify({ creators: [{ slug: 'x', code: 'SALSABOB' }] }))) as typeof fetch;
    expect(await loadCreatorDirectory(config, ok)).toEqual([{ slug: 'salsabob', code: 'SALSABOB' }]);
  });
  it('credits the creator on the App Store link and carries the code only in the Play referrer', () => {
    const links = creatorStoreLinks(store, 'salsabob', 'SALSABOB', 'es-419');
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

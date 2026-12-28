import {
  ApiError,
  type AdminCreator,
  type AdminCreatorDetail,
  type AdminList,
  type AssetSettings,
  type AuthPort,
  type Backend,
  type CodeCheck,
  type CreatorInput,
  type CreatorPatch,
  type CreatorsApi,
  type InvitationResult,
  type MediaSet,
  type Dashboard,
  type DemoLogin,
  type ExampleDashboard,
  type MonthReport,
  type Payout,
  type Report,
  type Session,
} from './types';
import { creatorCodeProblem, creatorSlug, normalizeCreatorCode } from '../logic/code';
import { DEFAULT_ASSET_SETTINGS } from '../logic/assetSettings';

/** Stand-ins for the creator database. */
const DEMO_LEADS: Readonly<Record<string, Partial<AssetSettings>>> = { 'mina.k': { style: 'kpop', language: 'ja', priceCountry: 'JP' }, lea: { style: 'heels', language: 'fr' } };

/**
 * In-memory stand-in for the backend, for reviewing the pages and taking screenshots.
 * It makes no network call. A production build never includes a Firebase configuration together with it.
 */

const DEMO_ADMIN: Session = { email: 'marti@example.com', provider: 'google' };

interface DemoCreator extends AdminCreator {
  readonly monthAdded: number;
  readonly monthSubscribed: number;
  /** New subscribers per month, the current one last. */
  readonly months: readonly number[];
  readonly payouts: readonly Payout[];
}

/** The set drawn on this machine with `npm run creator-assets -- --code … --out ../public/creator-media`, if there is one. */
async function drawnLocally(code: string): Promise<MediaSet | null> {
  const base = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/creator-media/${creatorSlug(code)}`;
  const response = await fetch(`${base}/manifest.json`);
  // The development server answers an unknown address with a page, not with a manifest.
  return response.ok ? response.json().then((manifest: unknown) => ({ manifest, base }), () => null) : null;
}

function monthKey(now: number, back: number): string {
  const date = new Date(now);
  const shifted = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - back, 1));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Invented creators with invented, round amounts. */
function seed(now: number): DemoCreator[] {
  const base = { sharePercent: 30, ...DEFAULT_ASSET_SETTINGS, invitedAt: Date.UTC(2026, 10, 3), needsAttention: 0 };
  const paid = (id: string, amountCents: number, back: number): Payout => ({ id, amountCents, paidAt: now - back * 30 * 86_400_000, note: 'Bank transfer' });
  return [
    {
      ...base, id: 'salsabob', slug: 'salsabob', code: 'SALSABOB', name: 'Bob', email: 'bob@example.com', instagram: 'salsabob', state: 'active',
      added: 148, trials: 61, subscribed: 23, refunded: 1, earnedCents: 22000, pendingCents: 3000, owedCents: 7000, paidCents: 12000,
      monthAdded: 41, monthSubscribed: 6, months: [4, 13, 6],
      payouts: [paid('p2', 6000, 1), paid('p1', 6000, 2)],
    },
    {
      ...base, id: 'bailalucia', slug: 'bailalucia', code: 'BAILALUCIA', name: 'Lucía', email: 'lucia@example.com', instagram: 'bailalucia', state: 'active',
      added: 131, trials: 48, subscribed: 19, refunded: 0, earnedCents: 19000, pendingCents: 2000, owedCents: 9000, paidCents: 8000,
      monthAdded: 46, monthSubscribed: 6, months: [5, 8, 6],
      payouts: [paid('p3', 8000, 1)],
    },
    {
      ...base, id: 'popkenji', slug: 'popkenji', code: 'POPKENJI', name: 'Kenji', email: 'kenji@example.com', instagram: 'popkenji', state: 'active',
      added: 96, trials: 30, subscribed: 11, refunded: 1, earnedCents: 10000, pendingCents: 1000, owedCents: 5000, paidCents: 4000,
      monthAdded: 26, monthSubscribed: 3, months: [3, 5, 3],
      payouts: [paid('p4', 4000, 1)],
    },
    {
      ...base, id: 'zoukanaleo', slug: 'zoukanaleo', code: 'ZOUKANALEO', name: 'Ana and Leo', email: 'analeo@example.com', instagram: 'zoukanaleo', state: 'paused',
      added: 37, trials: 12, subscribed: 4, refunded: 0, earnedCents: 4000, pendingCents: 0, owedCents: 3000, paidCents: 1000,
      monthAdded: 5, monthSubscribed: 1, months: [1, 2, 1],
      payouts: [paid('p5', 1000, 2)],
    },
  ];
}

/** Invented prices, amounts and videos. Nothing here follows the program's terms: this repository states none. */
const DEMO_PRICES: Report['prices'] = {
  US: { currency: 'USD', yearly: { local: 10_000, usdCents: 1000 }, follower: { local: 8000, usdCents: 800 }, net: { local: 7000, usdCents: 700 }, earnsLocal: 1000, earnsCents: 100 },
  MX: { currency: 'MXN', yearly: { local: 200_000, usdCents: 1000 }, follower: { local: 160_000, usdCents: 800 }, net: { local: 140_000, usdCents: 700 }, earnsLocal: 20_000, earnsCents: 100 },
};
const NO_VIDEOS = { count: 0, views: 0, likes: 0, shares: 0 };

function reportOf(creator: DemoCreator, now: number): Report {
  const subscribers = creator.months.reduce((total, count) => total + count, 0);
  const each = subscribers > 0 ? Math.floor(creator.earnedCents / subscribers) : 0;
  let unpaid = creator.earnedCents - creator.paidCents;
  const months = creator.months.map((count, index, all): MonthReport => {
    const first = index === 0, abroad = Math.floor(count / 3);
    // The first month takes what does not divide evenly, so the months add up to the creator's total.
    const earnedCents = count * each + (first ? creator.earnedCents - subscribers * each : 0);
    return { month: monthKey(now, all.length - 1 - index), earnedCents, paidCents: 0, subscribers: count, weeks: [count - Math.floor(count / 2), Math.floor(count / 2), 0, 0, 0],
      countries: [{ country: 'US', subscribers: count - abroad, earnedCents: earnedCents - abroad * each }, { country: 'MX', subscribers: abroad, earnedCents: abroad * each }],
      videos: NO_VIDEOS };
  }).reverse().map((month) => {
    // Paid out oldest first: what is still unpaid sits in the newest months.
    const open = Math.min(unpaid, month.earnedCents);
    unpaid -= open;
    return { ...month, paidCents: month.earnedCents - open };
  });
  const video = { postedAt: now, views: 12_400, likes: 930, shares: 88, url: 'https://www.instagram.com/repasito.app/' };
  const [newest, ...older] = months;
  if (creator.id !== 'salsabob' || !newest) return { months, prices: DEMO_PRICES, videos: [] };
  return { months: [{ ...newest, videos: { count: 1, views: video.views, likes: video.likes, shares: video.shares } }, ...older], prices: DEMO_PRICES, videos: [video] };
}

export function createDemoBackend(now: () => number = Date.now, delayMs = 250): Backend {
  let creators = seed(now());
  let session: Session | null = null;
  let pendingEmail: string | null = null;
  const listeners = new Set<(session: Session | null) => void>();
  const wait = <T,>(value: () => T): Promise<T> =>
    new Promise((resolve, reject) => setTimeout(() => { try { resolve(value()); } catch (error) { reject(error); } }, delayMs));
  const publish = (next: Session | null): void => { session = next; listeners.forEach((listener) => listener(next)); };

  // A stand-in: the real sentence comes from the backend and is not kept in this repository.
  const DEMO_TERMS = { payoutNote: 'Demo: when new earnings are ready to be paid out.' };
  const numbersOf = (creator: DemoCreator) => ({
    earnings: { readyCents: creator.owedCents, pendingCents: creator.pendingCents, paidCents: creator.paidCents },
    report: reportOf(creator, now()), followerDiscountPercent: 20, updatedAt: now(), terms: DEMO_TERMS,
  });
  let demos: readonly (DemoLogin & { readonly password: string })[] = [];
  const demoView = ({ password: _hidden, ...login }: DemoLogin & { readonly password: string }): DemoLogin => login;
  const requireAdmin = (): void => {
    if (!session) throw new ApiError('unauthenticated');
    if (session.provider !== 'google') throw new ApiError('permission-denied');
  };
  const find = (id: string): DemoCreator => {
    const creator = creators.find((entry) => entry.id === id);
    if (!creator) throw new ApiError('invalid', 'unknown creator');
    return creator;
  };
  const publicView = (creator: DemoCreator): AdminCreator => {
    const { monthAdded: _a, monthSubscribed: _s, months: _m, payouts: _p, ...view } = creator;
    return view;
  };
  const sum = (pick: (creator: DemoCreator) => number): number => creators.reduce((total, creator) => total + pick(creator), 0);

  const auth: AuthPort = {
    subscribe(listener) {
      listeners.add(listener);
      listener(session);
      return () => { listeners.delete(listener); };
    },
    sendSignInLink: (email) => wait(() => { pendingEmail = email.trim().toLowerCase(); }),
    completeSignInLink: async () => 'not_a_link',
    signInWithGoogle: () => wait(() => publish(DEMO_ADMIN)),
    signOut: () => wait(() => publish(null)),
    openDemoLink: () => wait(() => { if (pendingEmail) publish({ email: pendingEmail, provider: 'emailLink' }); }),
  };

  const api: CreatorsApi = {
    dashboard: () => wait((): Dashboard => {
      if (!session) throw new ApiError('unauthenticated');
      const creator = creators.find((entry) => entry.email === session?.email);
      if (!creator) return { creator: null };
      const { id, code, slug, name, state, sharePercent, style, language, priceCountry } = creator;
      return { ...numbersOf(creator), creator: { id, code, slug, name, state, sharePercent, assets: { style, language, priceCountry } } };
    }),
    exampleDashboard: (username, password) => wait((): ExampleDashboard => {
      const code = normalizeCreatorCode(username);
      // Without a backend, any code opens the example with the password "demo", next to the logins made on the admin page.
      const login = demos.find((entry) => entry.username === code);
      const opens = login ? login.state === 'active' && login.password === password : password === 'demo' && !creatorCodeProblem(code);
      const example = creators[0];
      if (!opens || !example) throw new ApiError('permission-denied');
      return { ...numbersOf(example), creator: { code, name: login?.name ?? 'Example' } };
    }),
    adminDemoList: () => wait(() => { requireAdmin(); return { demos: demos.map(demoView) }; }),
    adminDemoIssue: ({ username, name, instagram }) => wait(() => {
      requireAdmin();
      const code = normalizeCreatorCode(username), current = demos.find((entry) => entry.username === code);
      if (creatorCodeProblem(code) || !(name ?? current?.name)) throw new ApiError('invalid');
      const login = { username: code, name: name ?? current?.name ?? '', instagram: instagram ?? current?.instagram ?? '', state: 'active' as const,
        createdAt: current?.createdAt ?? now(), passwordAt: now(), openedAt: null, openings: 0, password: `demo-${demos.length + 1}` };
      demos = [login, ...demos.filter((entry) => entry.username !== code)];
      return { login: demoView(login), password: login.password };
    }),
    adminDemoState: (username, state) => wait(() => {
      requireAdmin();
      const current = demos.find((entry) => entry.username === username);
      if (!current) throw new ApiError('invalid');
      const next = { ...current, state };
      demos = demos.map((entry) => (entry.username === username ? next : entry));
      return { login: demoView(next) };
    }),
    media: () => drawnLocally(creators.find((entry) => entry.email === session?.email)?.code ?? ''),
    exampleMedia: (username) => drawnLocally(normalizeCreatorCode(username)),
    saveAssets: (settings) => wait(() => {
      const creator = creators.find((entry) => entry.email === session?.email);
      if (!creator) throw new ApiError('invalid');
      const next: DemoCreator = { ...creator, ...settings };
      creators = creators.map((entry) => (entry.id === creator.id ? next : entry));
      return { style: next.style, language: next.language, priceCountry: next.priceCountry };
    }),
    adminLead: (instagram) => wait(() => {
      requireAdmin();
      return DEMO_LEADS[instagram.replace(/^@/, '').toLowerCase()] ?? {};
    }),
    adminList: () => wait((): AdminList => {
      requireAdmin();
      return {
        creators: creators.map(publicView),
        totals: {
          added: sum((c) => c.added), trials: sum((c) => c.trials), subscribed: sum((c) => c.subscribed), refunded: sum((c) => c.refunded),
          earnedCents: sum((c) => c.earnedCents), owedCents: sum((c) => c.owedCents),
        },
        month: { added: sum((c) => c.monthAdded), subscribed: sum((c) => c.monthSubscribed) },
        payoutsDue: creators.filter((creator) => creator.owedCents > 0).length,
      };
    }),
    adminCheckCode: (raw) => wait((): CodeCheck => {
      requireAdmin();
      const code = normalizeCreatorCode(raw);
      const problem = creatorCodeProblem(code);
      if (problem) return { code, available: false, reason: problem };
      return creators.some((creator) => creator.code === code) ? { code, available: false, reason: 'taken' } : { code, available: true };
    }),
    adminCreate: (input: CreatorInput) => wait(() => {
      requireAdmin();
      const code = normalizeCreatorCode(input.code);
      if (creatorCodeProblem(code) || creators.some((creator) => creator.code === code)) throw new ApiError('invalid', 'code');
      if (creators.some((creator) => creator.email === input.email.toLowerCase())) throw new ApiError('invalid', 'email');
      const creator: DemoCreator = {
        id: creatorSlug(code), slug: creatorSlug(code), code, name: input.name, email: input.email.toLowerCase(), instagram: input.instagram,
        state: 'active', sharePercent: input.sharePercent, ...DEFAULT_ASSET_SETTINGS, ...(DEMO_LEADS[input.instagram] ?? {}),
        ...Object.fromEntries(Object.entries({ style: input.style, language: input.language, priceCountry: input.priceCountry }).filter(([, value]) => value !== undefined)),
        invitedAt: null, needsAttention: 0,
        added: 0, trials: 0, subscribed: 0, refunded: 0, earnedCents: 0, pendingCents: 0, owedCents: 0, paidCents: 0,
        monthAdded: 0, monthSubscribed: 0, months: [0], payouts: [],
      };
      creators = [...creators, creator];
      return publicView(creator);
    }),
    adminGet: (id) => wait((): AdminCreatorDetail => {
      requireAdmin();
      const creator = find(id);
      return { creator: publicView(creator), report: reportOf(creator, now()), followerDiscountPercent: 20, payouts: creator.payouts, attention: [] };
    }),
    adminUpdate: (id, patch: CreatorPatch) => wait(() => {
      requireAdmin();
      const creator = find(id);
      if (creator.state === 'ended' && patch.state && patch.state !== 'ended') throw new ApiError('invalid', 'ended is final');
      const next: DemoCreator = { ...creator, ...patch, email: (patch.email ?? creator.email).toLowerCase() };
      creators = creators.map((entry) => (entry.id === id ? next : entry));
      return publicView(next);
    }),
    adminSendInvitation: (id) => wait((): InvitationResult => {
      requireAdmin();
      const creator = find(id);
      if (creator.state === 'ended') throw new ApiError('invalid');
      const invitedAt = now();
      creators = creators.map((entry) => (entry.id === creator.id ? { ...entry, invitedAt } : entry));
      return {
        // The real invitation is written and sent by the backend. Demo mode only needs something to show.
        status: 'sent', invitedAt, subject: 'Demo invitation',
        text: `Demo invitation for ${creator.name} with the code ${creator.code}.`,
      };
    }),
    adminRecordPayout: (id, amountCents, paidAt, note) => wait(() => {
      requireAdmin();
      const creator = find(id);
      if (amountCents !== creator.owedCents) throw new ApiError('stale');
      const payout: Payout = { id: `demo-${creator.payouts.length + 1}-${id}`, amountCents, paidAt, note };
      const next: DemoCreator = {
        ...creator, owedCents: 0, paidCents: creator.paidCents + amountCents, payouts: [payout, ...creator.payouts],
      };
      creators = creators.map((entry) => (entry.id === id ? next : entry));
      return payout;
    }),
  };

  return { auth, api };
}

import {
  ApiError,
  type AdminCreator,
  type AdminCreatorDetail,
  type AdminList,
  type AuthPort,
  type Backend,
  type CodeCheck,
  type CreatorInput,
  type CreatorPatch,
  type CreatorsApi,
  type InvitationResult,
  type Dashboard,
  type Payout,
  type Period,
  type Session,
  type Statement,
  type WeekPoint,
} from './types';
import { creatorCodeProblem, creatorSlug, normalizeCreatorCode } from '../logic/code';

/**
 * In-memory stand-in for the backend, for reviewing the pages and taking screenshots.
 * It makes no network call. A production build never includes a Firebase configuration together with it.
 */

const WEEK = 7 * 86_400_000;
const DEMO_ADMIN: Session = { email: 'marti@example.com', provider: 'google' };

interface DemoCreator extends AdminCreator {
  readonly monthAdded: number;
  readonly monthTrials: number;
  readonly monthSubscribed: number;
  readonly weeklyCounts: readonly number[];
  readonly statements: readonly Statement[];
  readonly payouts: readonly Payout[];
}

function mondayUtc(now: number): number {
  const date = new Date(now);
  const day = (date.getUTCDay() + 6) % 7;
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - day);
}

function monthKey(now: number, back: number): string {
  const date = new Date(now);
  const shifted = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - back, 1));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}`;
}

function seed(now: number): DemoCreator[] {
  const base = { sharePercent: 30, style: 'mixed' as const, invitedAt: Date.UTC(2026, 10, 3), needsAttention: 0 };
  const paid = (id: string, amountCents: number, back: number): Payout => ({ id, amountCents, paidAt: now - back * 30 * 86_400_000, note: 'Bank transfer' });
  return [
    {
      ...base, id: 'salsabob', slug: 'salsabob', code: 'SALSABOB', name: 'Bob', email: 'bob@example.com', instagram: 'salsabob', state: 'active',
      added: 148, trials: 61, subscribed: 23, refunded: 1, earnedCents: 44880, pendingCents: 6120, owedCents: 14280, paidCents: 24480,
      monthAdded: 41, monthTrials: 17, monthSubscribed: 6, weeklyCounts: [1, 2, 2, 3, 4, 3, 2, 6],
      statements: [
        { month: monthKey(now, 0), amountCents: 14280, state: 'open' },
        { month: monthKey(now, 1), amountCents: 12240, state: 'paid' },
        { month: monthKey(now, 2), amountCents: 12240, state: 'paid' },
      ],
      payouts: [paid('p2', 12240, 1), paid('p1', 12240, 2)],
    },
    {
      ...base, id: 'bailalucia', slug: 'bailalucia', code: 'BAILALUCIA', name: 'Lucía', email: 'lucia@example.com', instagram: 'bailalucia', state: 'active',
      added: 131, trials: 48, subscribed: 19, refunded: 0, earnedCents: 38760, pendingCents: 4080, owedCents: 18360, paidCents: 16320,
      monthAdded: 46, monthTrials: 15, monthSubscribed: 6, weeklyCounts: [2, 1, 3, 2, 2, 4, 2, 3],
      statements: [{ month: monthKey(now, 0), amountCents: 18360, state: 'open' }, { month: monthKey(now, 1), amountCents: 16320, state: 'paid' }],
      payouts: [paid('p3', 16320, 1)],
    },
    {
      ...base, id: 'popkenji', slug: 'popkenji', code: 'POPKENJI', name: 'Kenji', email: 'kenji@example.com', instagram: 'popkenji', state: 'active',
      added: 96, trials: 30, subscribed: 11, refunded: 1, earnedCents: 20400, pendingCents: 2040, owedCents: 10200, paidCents: 8160,
      monthAdded: 26, monthTrials: 9, monthSubscribed: 3, weeklyCounts: [0, 1, 1, 2, 1, 2, 1, 3],
      statements: [{ month: monthKey(now, 0), amountCents: 10200, state: 'open' }, { month: monthKey(now, 1), amountCents: 8160, state: 'paid' }],
      payouts: [paid('p4', 8160, 1)],
    },
    {
      ...base, id: 'zoukanaleo', slug: 'zoukanaleo', code: 'ZOUKANALEO', name: 'Ana and Leo', email: 'analeo@example.com', instagram: 'zoukanaleo', state: 'paused',
      added: 37, trials: 12, subscribed: 4, refunded: 0, earnedCents: 8160, pendingCents: 0, owedCents: 6120, paidCents: 2040,
      monthAdded: 5, monthTrials: 2, monthSubscribed: 1, weeklyCounts: [1, 0, 1, 0, 1, 0, 0, 1],
      statements: [{ month: monthKey(now, 1), amountCents: 6120, state: 'due' }, { month: monthKey(now, 2), amountCents: 2040, state: 'paid' }],
      payouts: [paid('p5', 2040, 2)],
    },
  ];
}

const EMPTY_DASHBOARD = (now: number): Dashboard => ({
  creator: null,
  earnings: { readyCents: 0, pendingCents: 0, paidCents: 0 },
  followers: { added: 0, trials: 0, subscribed: 0, refunded: 0 },
  weekly: [],
  statements: [],
  updatedAt: now,
});

export function createDemoBackend(now: () => number = Date.now, delayMs = 250): Backend {
  let creators = seed(now());
  let session: Session | null = null;
  let pendingEmail: string | null = null;
  const listeners = new Set<(session: Session | null) => void>();
  const wait = <T,>(value: () => T): Promise<T> =>
    new Promise((resolve, reject) => setTimeout(() => { try { resolve(value()); } catch (error) { reject(error); } }, delayMs));
  const publish = (next: Session | null): void => { session = next; listeners.forEach((listener) => listener(next)); };

  const weekly = (creator: DemoCreator): WeekPoint[] => {
    const current = mondayUtc(now());
    return creator.weeklyCounts.map((count, index, all) => ({ weekStart: current - (all.length - 1 - index) * WEEK, count }));
  };
  // Stand-ins: the real sentences come from the backend and are not kept in this repository.
  const DEMO_TERMS = { share: 'Demo: your share is stated here.', offer: 'Demo: what your followers get is stated here.',
    readyNote: 'Demo: when this is paid.', pendingNote: 'Demo: why this waits.' };
  const dashboardOf = (creator: DemoCreator, period: Period): Dashboard => ({
    creator: { id: creator.id, code: creator.code, slug: creator.slug, name: creator.name, state: creator.state, sharePercent: creator.sharePercent },
    earnings: { readyCents: creator.owedCents, pendingCents: creator.pendingCents, paidCents: creator.paidCents },
    followers: period === 'all'
      ? { added: creator.added, trials: creator.trials, subscribed: creator.subscribed, refunded: creator.refunded }
      : { added: creator.monthAdded, trials: creator.monthTrials, subscribed: creator.monthSubscribed, refunded: 0 },
    weekly: weekly(creator),
    statements: creator.statements,
    updatedAt: now(),
  });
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
    const { monthAdded: _a, monthTrials: _t, monthSubscribed: _s, weeklyCounts: _w, statements: _st, payouts: _p, ...view } = creator;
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
    dashboard: (period) => wait(() => {
      if (!session) throw new ApiError('unauthenticated');
      const creator = creators.find((entry) => entry.email === session?.email);
      return creator ? { ...dashboardOf(creator, period), terms: DEMO_TERMS } : EMPTY_DASHBOARD(now());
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
        state: 'active', sharePercent: input.sharePercent, style: input.style, invitedAt: null, needsAttention: 0,
        added: 0, trials: 0, subscribed: 0, refunded: 0, earnedCents: 0, pendingCents: 0, owedCents: 0, paidCents: 0,
        monthAdded: 0, monthTrials: 0, monthSubscribed: 0, weeklyCounts: [0, 0, 0, 0, 0, 0, 0, 0], statements: [], payouts: [],
      };
      creators = [...creators, creator];
      return publicView(creator);
    }),
    adminGet: (id) => wait((): AdminCreatorDetail => {
      requireAdmin();
      const creator = find(id);
      return { creator: publicView(creator), month: dashboardOf(creator, 'month'), all: dashboardOf(creator, 'all'), payouts: creator.payouts, attention: [] };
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
        statements: creator.statements.map((statement) => (statement.state === 'due' ? { ...statement, state: 'paid' } : statement)),
      };
      creators = creators.map((entry) => (entry.id === id ? next : entry));
      return payout;
    }),
  };

  return { auth, api };
}

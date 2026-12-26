/**
 * Data contract of the creator callables (see `firebase/CREATORS.md` in the app repository).
 * Dates are milliseconds since the epoch; money is integer USD cents.
 */

export type Period = 'month' | 'all';
export type CreatorState = 'active' | 'paused' | 'ended';

/** The dance style picks the songs in a creator's screenshots and recordings. */
export const DANCE_STYLES = ['bachata', 'salsa', 'mixed'] as const;
export type DanceStyle = (typeof DANCE_STYLES)[number];

/**
 * The sentences that state a creator's terms. The backend writes them in the page's language with the numbers
 * filled in; this repository is public and holds none of them.
 */
export interface CreatorTerms {
  readonly share: string;
  /** What followers get; `null` while there is no follower deal. */
  readonly offer: string | null;
  readonly readyNote: string;
  readonly pendingNote: string;
}

export interface CreatorOffer {
  readonly trialDays: number;
  readonly percent: number;
}

export interface CreatorSummary {
  readonly id: string;
  readonly code: string;
  readonly slug: string;
  readonly name: string;
  readonly state: CreatorState;
  readonly sharePercent: number;
}

export interface Earnings {
  readonly readyCents: number;
  readonly pendingCents: number;
  readonly paidCents: number;
}

export interface Followers {
  readonly added: number;
  readonly trials: number;
  readonly subscribed: number;
  readonly refunded: number;
}

export interface WeekPoint {
  readonly weekStart: number;
  readonly count: number;
}

export type StatementState = 'paid' | 'due' | 'open';

export interface Statement {
  /** UTC calendar month, `YYYY-MM`. */
  readonly month: string;
  readonly amountCents: number;
  readonly state: StatementState;
}

export interface Dashboard {
  /** `null` when the signed-in email belongs to no creator. */
  readonly creator: CreatorSummary | null;
  readonly earnings: Earnings;
  readonly followers: Followers;
  readonly weekly: readonly WeekPoint[];
  readonly statements: readonly Statement[];
  readonly updatedAt: number;
  /** Present on a creator's own page; the admin's view of a creator has none. */
  readonly terms?: CreatorTerms;
}

export interface AdminCreator extends CreatorSummary, Followers {
  readonly email: string;
  readonly style: DanceStyle;
  /** When the last invitation mail went out; `null` if none has. */
  readonly invitedAt: number | null;
  readonly instagram: string;
  readonly earnedCents: number;
  readonly pendingCents: number;
  readonly owedCents: number;
  readonly paidCents: number;
  readonly needsAttention: number;
}

export interface AdminTotals extends Followers {
  readonly earnedCents: number;
  readonly owedCents: number;
}

export interface AdminList {
  readonly creators: readonly AdminCreator[];
  readonly totals: AdminTotals;
  readonly month: { readonly added: number; readonly subscribed: number };
  readonly payoutsDue: number;
}

export type CodeProblem = 'format' | 'reserved' | 'invite_form' | 'taken';

export interface CodeCheck {
  readonly code: string;
  readonly available: boolean;
  readonly reason?: CodeProblem;
}

export interface CreatorInput {
  readonly code: string;
  readonly name: string;
  readonly email: string;
  readonly instagram: string;
  readonly sharePercent: number;
  readonly style: DanceStyle;
}

/** `sent`: mailed. `failed`: the mail server refused it. `off`: no mailbox is set up. */
export interface InvitationResult {
  readonly status: 'sent' | 'failed' | 'off';
  readonly invitedAt: number | null;
  readonly subject: string;
  readonly text: string;
}

export type CreatorPatch = Partial<Omit<CreatorInput, 'code'>> & { readonly state?: CreatorState };

export interface Payout {
  readonly id: string;
  readonly amountCents: number;
  readonly paidAt: number;
  readonly note: string;
}

export interface AttentionItem {
  readonly id: string;
  readonly reason: 'price' | 'tax_rate' | 'exchange_rate';
  readonly paidAt: number;
}

export interface AdminCreatorDetail {
  readonly creator: AdminCreator;
  readonly month: Dashboard;
  readonly all: Dashboard;
  readonly payouts: readonly Payout[];
  readonly attention: readonly AttentionItem[];
}

export type ApiErrorCode = 'unauthenticated' | 'permission-denied' | 'invalid' | 'stale' | 'unavailable';

/** The only error type the UI handles; transports map their failures onto it. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  constructor(code: ApiErrorCode, message: string = code) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export interface Session {
  readonly email: string;
  readonly provider: 'google' | 'emailLink';
}

export type LinkResult = 'signed_in' | 'needs_email' | 'not_a_link' | 'invalid';

export interface AuthPort {
  /** Calls the listener with the current session at once and on every change. Returns an unsubscribe function. */
  subscribe(listener: (session: Session | null) => void): () => void;
  /** Emails a sign-in link that returns to `returnUrl`. */
  sendSignInLink(email: string, returnUrl: string): Promise<void>;
  /** Completes an email-link sign-in if `url` is one. `email` is needed only for a link that does not carry its address. */
  completeSignInLink(url: string, email?: string): Promise<LinkResult>;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;
  /** Demo mode only: stands in for opening the emailed link. */
  readonly openDemoLink?: () => Promise<void>;
}

export interface CreatorsApi {
  /** `locale` is the page's language: the terms come back in it. */
  dashboard(period: Period, locale: string): Promise<Dashboard>;
  adminList(): Promise<AdminList>;
  adminCheckCode(code: string): Promise<CodeCheck>;
  adminCreate(input: CreatorInput): Promise<AdminCreator>;
  adminGet(id: string): Promise<AdminCreatorDetail>;
  adminUpdate(id: string, patch: CreatorPatch): Promise<AdminCreator>;
  adminRecordPayout(id: string, amountCents: number, paidAt: number, note: string): Promise<Payout>;
  /** Mails the creator their invitation. The text comes back either way, for when the mail could not go out. */
  adminSendInvitation(id: string): Promise<InvitationResult>;
}

export interface Backend {
  readonly auth: AuthPort;
  readonly api: CreatorsApi;
}

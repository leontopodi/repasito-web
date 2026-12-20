/**
 * Data contract of the creator callables (see `firebase/CREATORS.md` in the app repository).
 * Dates are milliseconds since the epoch; money is integer USD cents.
 */

export type Period = 'month' | 'all';
export type CreatorState = 'active' | 'paused' | 'ended';
/** Months a subscriber earns the creator a share; `null` means every payment. */
export type ShareMonths = 12 | 24 | null;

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
  readonly shareMonths: ShareMonths;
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
}

export interface AdminCreator extends CreatorSummary, Followers {
  readonly email: string;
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
  readonly shareMonths: ShareMonths;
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
  /** `forSelf` is false when an admin sends a creator their link: this device must not expect to open it. */
  sendSignInLink(email: string, returnUrl: string, forSelf?: boolean): Promise<void>;
  /** Completes an email-link sign-in if `url` is one. `email` is needed on a device that did not request the link. */
  completeSignInLink(url: string, email?: string): Promise<LinkResult>;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;
  /** Demo mode only: stands in for opening the emailed link. */
  readonly openDemoLink?: () => Promise<void>;
}

export interface CreatorsApi {
  dashboard(period: Period): Promise<Dashboard>;
  adminList(): Promise<AdminList>;
  adminCheckCode(code: string): Promise<CodeCheck>;
  adminCreate(input: CreatorInput): Promise<AdminCreator>;
  adminGet(id: string): Promise<AdminCreatorDetail>;
  adminUpdate(id: string, patch: CreatorPatch): Promise<AdminCreator>;
  adminRecordPayout(id: string, amountCents: number, paidAt: number, note: string): Promise<Payout>;
}

export interface Backend {
  readonly auth: AuthPort;
  readonly api: CreatorsApi;
}

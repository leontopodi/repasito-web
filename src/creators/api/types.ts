/**
 * Data contract of the creator callables (see `firebase/CREATORS.md` in the app repository).
 * Dates are milliseconds since the epoch; money is integer USD cents.
 */

export type CreatorState = 'active' | 'paused' | 'ended';

/**
 * What a creator's screenshots and recording are drawn with: the dance style of the songs on the home screen, the
 * app language, and the country whose App Store prices and currency the plans show.
 */
export interface AssetSettings {
  readonly style: string;
  readonly language: string;
  readonly priceCountry: string;
}

/**
 * The sentences that state a creator's terms. The backend writes them in the page's language with the numbers
 * filled in; this repository is public and holds none of them.
 */
export interface CreatorTerms {
  /** When new earnings are ready to be paid out. */
  readonly payoutNote: string;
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
  /** On a creator's own dashboard. */
  readonly assets?: AssetSettings;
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

export interface VideoTotals {
  readonly count: number;
  readonly views: number;
  readonly likes: number;
  readonly shares: number;
}

export interface CountryMonth {
  /** Two letters, or `ZZ` for a country that is not known. */
  readonly country: string;
  readonly subscribers: number;
  readonly earnedCents: number;
}

export interface MonthReport {
  /** UTC calendar month, `YYYY-MM`. */
  readonly month: string;
  readonly earnedCents: number;
  /** The part of `earnedCents` that was paid out. */
  readonly paidCents: number;
  readonly subscribers: number;
  /** New subscribers on days 1-7, 8-14, 15-21, 22-28 and the rest. */
  readonly weeks: readonly number[];
  readonly countries: readonly CountryMonth[];
  readonly videos: VideoTotals;
}

/** An amount in thousandths of the country's currency, and in US cents. */
export interface Amount {
  readonly local: number;
  readonly usdCents: number;
}

/** What one subscriber on the yearly plan means in a country. */
export interface CountryPrices {
  readonly currency: string;
  readonly yearly: Amount;
  /** With the creator's code; `null` while there is no follower deal. */
  readonly follower: Amount | null;
  /** After tax and the store fee. */
  readonly net: Amount;
  /** The creator's part, in thousandths of the country's currency and in US cents. */
  readonly earnsLocal: number;
  readonly earnsCents: number;
}

export interface Video {
  readonly postedAt: number;
  readonly views: number;
  readonly likes: number;
  readonly shares: number;
  /** `null` in the example. */
  readonly url: string | null;
}

export interface Report {
  /** Newest first, without gaps; the first is the current month. */
  readonly months: readonly MonthReport[];
  readonly prices: Readonly<Record<string, CountryPrices>>;
  /** Videos with RePasito as collaborator, newest first. */
  readonly videos: readonly Video[];
}

/** What every view of a creator's numbers needs: their own page, the example and the admin's view. */
export interface CreatorNumbers {
  readonly earnings: Earnings;
  readonly report: Report;
  readonly followerDiscountPercent: number;
  readonly updatedAt: number;
  readonly terms?: CreatorTerms;
}

export type Dashboard = { readonly creator: null } | (CreatorNumbers & { readonly creator: CreatorSummary });

/** A creator's drawn screenshots and recordings. */
export interface MediaSet {
  /** As the generator wrote it, for `parseManifest`. */
  readonly manifest: unknown;
  /** The address its files are under. It works for some hours. */
  readonly base: string;
}

/** The example page behind a demo login. */
export interface ExampleDashboard extends CreatorNumbers {
  readonly creator: { readonly code: string; readonly name: string };
}

export type DemoState = 'active' | 'off';

/** A login for the example page. Its password is only known when it is made. */
export interface DemoLogin {
  readonly username: string;
  readonly name: string;
  readonly instagram: string;
  readonly state: DemoState;
  readonly createdAt: number;
  readonly passwordAt: number;
  readonly openedAt: number | null;
  readonly openings: number;
}

export interface AdminCreator extends CreatorSummary, Followers, AssetSettings {
  readonly email: string;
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
  /** A setting left out is read from the creator database by the Instagram handle, or else is the default. */
  readonly style?: string;
  readonly language?: string;
  readonly priceCountry?: string;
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
  readonly report: Report;
  readonly followerDiscountPercent: number;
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
  /** Has a sign-in link sent if the email is a creator's. Never says whether it is. The link returns to `returnUrl`. */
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
  dashboard(locale: string): Promise<Dashboard>;
  /** The example page. `permission-denied` for a login that does not open. */
  exampleDashboard(username: string, password: string, locale: string): Promise<ExampleDashboard>;
  /** The signed-in creator's own pictures, or `null` while none are drawn. */
  media(): Promise<MediaSet | null>;
  /** The pictures with a demo login's own code. */
  exampleMedia(username: string, password: string): Promise<MediaSet | null>;
  /** A creator changes their own settings; the answer is all three as they now stand. */
  saveAssets(settings: Partial<AssetSettings>): Promise<AssetSettings>;
  /** What the creator database knows about an Instagram handle; empty when it knows nothing. */
  adminLead(instagram: string): Promise<Partial<AssetSettings>>;
  adminDemoList(): Promise<{ readonly demos: readonly DemoLogin[] }>;
  /** A new login, or a new password for an existing one. The answer is the only place the password appears. */
  adminDemoIssue(input: { readonly username: string; readonly name?: string; readonly instagram?: string }): Promise<{ readonly login: DemoLogin; readonly password: string }>;
  adminDemoState(username: string, state: DemoState): Promise<{ readonly login: DemoLogin }>;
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

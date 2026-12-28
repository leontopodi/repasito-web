import type { CreatorNumbers, CreatorSummary, Dashboard, Session } from '../api/types';

export type OwnDashboard = CreatorNumbers & { readonly creator: CreatorSummary };

/** State of the creator page. Pure: effects live in the component that owns the reducer. */
export type CreatorView =
  | { readonly view: 'loading' }
  | { readonly view: 'signedOut'; readonly error: 'invalid_email' | 'send_failed' | 'link_invalid' | 'not_linked' | null; readonly sending: boolean }
  | { readonly view: 'linkSent'; readonly email: string; readonly sentAt: number; readonly resending: boolean }
  | { readonly view: 'confirmEmail'; readonly error: boolean; readonly working: boolean }
  | {
      readonly view: 'signedIn';
      readonly session: Session;
      readonly dashboard: OwnDashboard | null;
      readonly failed: boolean;
    };

export type CreatorEvent =
  | { readonly type: 'session'; readonly session: Session | null }
  | { readonly type: 'sendStarted' }
  | { readonly type: 'sendRejected'; readonly reason: 'invalid_email' | 'send_failed' }
  | { readonly type: 'linkSent'; readonly email: string; readonly at: number }
  | { readonly type: 'resendStarted' }
  | { readonly type: 'useAnotherEmail' }
  | { readonly type: 'linkNeedsEmail' }
  | { readonly type: 'linkInvalid' }
  | { readonly type: 'confirmStarted' }
  | { readonly type: 'loadStarted' }
  | { readonly type: 'loaded'; readonly dashboard: Dashboard }
  | { readonly type: 'loadFailed' };

export const INITIAL_CREATOR_VIEW: CreatorView = { view: 'loading' };
const SIGNED_OUT: CreatorView = { view: 'signedOut', error: null, sending: false };

/** Seconds a creator waits before the sign-in email can be sent again. */
export const RESEND_DELAY_SECONDS = 60;

export function resendWait(sentAt: number, now: number): number {
  return Math.max(0, RESEND_DELAY_SECONDS - Math.floor((now - sentAt) / 1000));
}

export function creatorReducer(state: CreatorView, event: CreatorEvent): CreatorView {
  switch (event.type) {
    case 'session':
      if (event.session) {
        // A token refresh repeats the same session: keep what is on screen.
        if (state.view === 'signedIn' && state.session.email === event.session.email) return state;
        return { view: 'signedIn', session: event.session, dashboard: null, failed: false };
      }
      // Signed-out news must not interrupt the email-link steps that are already under way.
      return state.view === 'loading' || state.view === 'signedIn' ? SIGNED_OUT : state;
    case 'sendStarted':
      return state.view === 'signedOut' ? { ...state, error: null, sending: true } : state;
    case 'sendRejected':
      if (state.view === 'signedOut') return { view: 'signedOut', error: event.reason, sending: false };
      return state.view === 'linkSent' ? { ...state, resending: false } : state;
    case 'linkSent':
      return { view: 'linkSent', email: event.email, sentAt: event.at, resending: false };
    case 'resendStarted':
      return state.view === 'linkSent' ? { ...state, resending: true } : state;
    case 'useAnotherEmail':
      return SIGNED_OUT;
    case 'linkNeedsEmail':
      return { view: 'confirmEmail', error: state.view === 'confirmEmail', working: false };
    case 'linkInvalid':
      return { view: 'signedOut', error: 'link_invalid', sending: false };
    case 'confirmStarted':
      return state.view === 'confirmEmail' ? { ...state, working: true } : state;
    case 'loadStarted':
      return state.view === 'signedIn' ? { ...state, failed: false } : state;
    case 'loaded':
      if (state.view !== 'signedIn') return state;
      // Signed in, but not as a creator: there is nothing to open. The page signs the visitor out again.
      if (!event.dashboard.creator) return { view: 'signedOut', error: 'not_linked', sending: false };
      return { ...state, dashboard: event.dashboard, failed: false };
    case 'loadFailed':
      return state.view === 'signedIn' ? { ...state, failed: true } : state;
  }
}

import { initializeApp, type FirebaseApp } from 'firebase/app';
import { CustomProvider, initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import {
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  isSignInWithEmailLink,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailLink,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import { connectFunctionsEmulator, getFunctions, httpsCallable, type Functions } from 'firebase/functions';
import type { CreatorsConfig, FirebaseWebConfig } from '../config';
import { signInEmailOf, withSignInEmail } from '../logic/signInLink';
import { ApiError, type ApiErrorCode, type AuthPort, type Backend, type CreatorsApi, type LinkResult, type MediaSet, type Session } from './types';

/** Fallback for a sign-in link that does not carry its address: the address it was requested for on this device. */
const EMAIL_KEY = 'repasito.creators.signInEmail';

function remember(email: string | null): void {
  try {
    if (email) window.localStorage.setItem(EMAIL_KEY, email);
    else window.localStorage.removeItem(EMAIL_KEY);
  } catch {
    // Private browsing: the page asks for the address again when the link is opened.
  }
}

function remembered(): string | null {
  try {
    return window.localStorage.getItem(EMAIL_KEY);
  } catch {
    return null;
  }
}

function toSession(user: User | null): Session | null {
  if (!user?.email || !user.emailVerified) return null;
  const google = user.providerData.some((profile) => profile.providerId === GoogleAuthProvider.PROVIDER_ID);
  return { email: user.email.toLowerCase(), provider: google ? 'google' : 'emailLink' };
}

const ERROR_CODES: Readonly<Record<string, ApiErrorCode>> = {
  'functions/unauthenticated': 'unauthenticated',
  'functions/permission-denied': 'permission-denied',
  'functions/invalid-argument': 'invalid',
  'functions/already-exists': 'invalid',
  'functions/not-found': 'invalid',
  'functions/failed-precondition': 'stale',
  'functions/aborted': 'stale',
};

function toApiError(error: unknown): ApiError {
  const code = typeof error === 'object' && error && 'code' in error ? String((error as { code: unknown }).code) : '';
  const message = error instanceof Error ? error.message : 'request failed';
  return new ApiError(ERROR_CODES[code] ?? 'unavailable', message);
}

function createAuth(auth: Auth, requestLink: (email: string, url: string) => Promise<unknown>): AuthPort {
  return {
    subscribe(listener) {
      return onAuthStateChanged(auth, (user) => listener(toSession(user)));
    },
    async sendSignInLink(email, returnUrl) {
      await requestLink(email, withSignInEmail(returnUrl, email));
      remember(email);
    },
    async completeSignInLink(url, email): Promise<LinkResult> {
      if (!isSignInWithEmailLink(auth, url)) return 'not_a_link';
      const address = email ?? signInEmailOf(url) ?? remembered();
      if (!address) return 'needs_email';
      try {
        await signInWithEmailLink(auth, address, url);
        remember(null);
        return 'signed_in';
      } catch (error) {
        const code = typeof error === 'object' && error && 'code' in error ? String((error as { code: unknown }).code) : '';
        // A wrong address can be corrected; an expired or used link cannot.
        return code === 'auth/invalid-email' ? 'needs_email' : 'invalid';
      }
    },
    async signInWithGoogle() {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    },
    signOut: () => signOut(auth),
  };
}

type Call = <Input, Output>(name: string) => (input: Input) => Promise<Output>;

function caller(functions: Functions): Call {
  return <Input, Output>(name: string) => {
    const callable = httpsCallable<Input, Output>(functions, name);
    return async (input: Input): Promise<Output> => {
      try {
        return (await callable(input)).data;
      } catch (error) {
        throw toApiError(error);
      }
    };
  };
}

/** @param filesUrl where the backend serves pictures: a set's files are under it and the pass that opens them */
function createApi(call: Call, filesUrl: string): CreatorsApi {
  const media = async (login: { username?: string; password?: string }): Promise<MediaSet | null> => {
    const { set } = await call<typeof login, { set: { pass: string; manifest: unknown } | null }>('creatorMedia')(login);
    return set && { manifest: set.manifest, base: `${filesUrl}/${set.pass}` };
  };
  return {
    dashboard: (locale) => call<{ locale: string }, Awaited<ReturnType<CreatorsApi['dashboard']>>>('creatorDashboard')({ locale }),
    exampleDashboard: (username, password, locale) =>
      call<{ username: string; password: string; locale: string }, Awaited<ReturnType<CreatorsApi['exampleDashboard']>>>('creatorDemo')({ username, password, locale }),
    media: () => media({}),
    exampleMedia: (username, password) => media({ username, password }),
    saveAssets: (settings) => call<typeof settings, Awaited<ReturnType<CreatorsApi['saveAssets']>>>('creatorSaveAssets')(settings),
    adminLead: (instagram) => call<{ instagram: string }, Awaited<ReturnType<CreatorsApi['adminLead']>>>('creatorAdminLead')({ instagram }),
    adminDemoList: () => call<Record<string, never>, Awaited<ReturnType<CreatorsApi['adminDemoList']>>>('creatorAdminDemoList')({}),
    adminDemoIssue: (input) => call<typeof input, Awaited<ReturnType<CreatorsApi['adminDemoIssue']>>>('creatorAdminDemoSet')(input),
    adminDemoState: (username, state) =>
      call<{ username: string; state: string }, Awaited<ReturnType<CreatorsApi['adminDemoState']>>>('creatorAdminDemoSet')({ username, state }),
    adminList: () => call<Record<string, never>, Awaited<ReturnType<CreatorsApi['adminList']>>>('creatorAdminList')({}),
    adminCheckCode: (code) => call<{ code: string }, Awaited<ReturnType<CreatorsApi['adminCheckCode']>>>('creatorAdminCheckCode')({ code }),
    adminCreate: (input) => call<typeof input, Awaited<ReturnType<CreatorsApi['adminCreate']>>>('creatorAdminCreate')(input),
    adminGet: (id) => call<{ id: string }, Awaited<ReturnType<CreatorsApi['adminGet']>>>('creatorAdminGet')({ id }),
    adminUpdate: (id, patch) => call<{ id: string } & typeof patch, Awaited<ReturnType<CreatorsApi['adminUpdate']>>>('creatorAdminUpdate')({ id, ...patch }),
    adminSendInvitation: (id) => call<{ id: string }, Awaited<ReturnType<CreatorsApi['adminSendInvitation']>>>('creatorAdminSendInvitation')({ id }),
    adminRecordPayout: (id, amountCents, paidAt, note) =>
      call<{ id: string; amountCents: number; paidAt: number; note: string }, Awaited<ReturnType<CreatorsApi['adminRecordPayout']>>>('creatorAdminRecordPayout')({ id, amountCents, paidAt, note }),
  };
}

/** An unsigned token naming this web app. Only the emulators accept it. */
export function emulatorAppCheckToken(appId: string, now: number): string {
  const part = (value: object) => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const seconds = Math.floor(now / 1000);
  return `${part({ alg: 'none', typ: 'JWT' })}.${part({ sub: appId, iat: seconds, exp: seconds + 3600 })}.emulator`;
}

export async function createFirebaseBackend(config: CreatorsConfig, firebase: FirebaseWebConfig): Promise<Backend> {
  const app: FirebaseApp = initializeApp(firebase);
  const auth = getAuth(app);
  const functions = getFunctions(app, config.region);
  if (config.emulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFunctionsEmulator(functions, '127.0.0.1', 5001);
    // The Functions emulator requires an App Check token and reads it without verifying it.
    initializeAppCheck(app, {
      provider: new CustomProvider({ getToken: async () => ({ token: emulatorAppCheckToken(firebase.appId, Date.now()), expireTimeMillis: Date.now() + 3_600_000 }) }),
    });
  } else if (config.recaptchaSiteKey) {
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(config.recaptchaSiteKey), isTokenAutoRefreshEnabled: true });
  }
  await setPersistence(auth, browserLocalPersistence);
  const call = caller(functions);
  // The backend sends the link, to creators only. It needs this site's public key to ask Google for the mail.
  const requestLink = (email: string, url: string): Promise<unknown> =>
    call<{ email: string; url: string; apiKey: string }, unknown>('creatorSignIn')({ email, url, apiKey: firebase.apiKey });
  const functionsUrl = config.emulators ? `http://127.0.0.1:5001/${firebase.projectId}/${config.region}` : `https://${config.region}-${firebase.projectId}.cloudfunctions.net`;
  return { auth: createAuth(auth, requestLink), api: createApi(call, `${functionsUrl}/creatorMediaFile`) };
}

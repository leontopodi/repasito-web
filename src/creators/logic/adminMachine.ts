import type { AdminCreator, AdminCreatorDetail, AdminList, Session } from '../api/types';

/** Screens of the admin page, mirrored in the URL hash so the browser's back button works. */
export type AdminRoute =
  | { readonly name: 'list' }
  | { readonly name: 'add' }
  | { readonly name: 'added'; readonly id: string }
  | { readonly name: 'creator'; readonly id: string };

export function parseRoute(hash: string): AdminRoute {
  const path = hash.replace(/^#\/?/, '');
  if (path === 'add') return { name: 'add' };
  const added = /^added\/([a-z0-9]{4,16})$/.exec(path);
  if (added?.[1]) return { name: 'added', id: added[1] };
  const creator = /^c\/([a-z0-9]{4,16})$/.exec(path);
  if (creator?.[1]) return { name: 'creator', id: creator[1] };
  return { name: 'list' };
}

export function routeHash(route: AdminRoute): string {
  switch (route.name) {
    case 'list': return '#/';
    case 'add': return '#/add';
    case 'added': return `#/added/${route.id}`;
    case 'creator': return `#/c/${route.id}`;
  }
}

export type Access = 'loading' | 'signedOut' | 'checking' | 'denied' | 'allowed';

export interface AdminState {
  readonly access: Access;
  readonly session: Session | null;
  readonly route: AdminRoute;
  readonly list: AdminList | null;
  readonly listFailed: boolean;
  readonly details: Readonly<Record<string, AdminCreatorDetail>>;
  readonly detailFailed: boolean;
}

export type AdminEvent =
  | { readonly type: 'session'; readonly session: Session | null }
  | { readonly type: 'denied' }
  | { readonly type: 'route'; readonly route: AdminRoute }
  | { readonly type: 'listLoaded'; readonly list: AdminList }
  | { readonly type: 'listFailed' }
  | { readonly type: 'detailLoaded'; readonly detail: AdminCreatorDetail }
  | { readonly type: 'detailFailed' }
  | { readonly type: 'creatorSaved'; readonly creator: AdminCreator }
  | { readonly type: 'invalidate'; readonly id: string };

export function initialAdminState(route: AdminRoute): AdminState {
  return { access: 'loading', session: null, route, list: null, listFailed: false, details: {}, detailFailed: false };
}

function withCreator(list: AdminList | null, creator: AdminCreator): AdminList | null {
  if (!list) return null;
  const known = list.creators.some((entry) => entry.id === creator.id);
  const creators = known ? list.creators.map((entry) => (entry.id === creator.id ? creator : entry)) : [...list.creators, creator];
  return { ...list, creators };
}

export function adminReducer(state: AdminState, event: AdminEvent): AdminState {
  switch (event.type) {
    case 'session':
      if (!event.session) return { ...initialAdminState(state.route), access: 'signedOut' };
      if (state.session?.email === event.session.email && state.access !== 'signedOut') return state;
      return { ...initialAdminState(state.route), access: 'checking', session: event.session };
    case 'denied':
      return { ...state, access: 'denied', list: null, details: {} };
    case 'route':
      return { ...state, route: event.route, detailFailed: false };
    case 'listLoaded':
      return { ...state, access: 'allowed', list: event.list, listFailed: false };
    case 'listFailed':
      // A failed first load still proves nothing about access; keep waiting on the retry.
      return { ...state, listFailed: true };
    case 'detailLoaded':
      return {
        ...state,
        details: { ...state.details, [event.detail.creator.id]: event.detail },
        list: withCreator(state.list, event.detail.creator),
        detailFailed: false,
      };
    case 'detailFailed':
      return { ...state, detailFailed: true };
    case 'creatorSaved':
      return { ...state, list: withCreator(state.list, event.creator) };
    case 'invalidate': {
      const { [event.id]: _dropped, ...details } = state.details;
      return { ...state, details };
    }
  }
}

export interface CreatorLinks {
  readonly invite: string;
  readonly page: string;
}

/** Links shown to the admin, without the scheme, as a creator would type them. */
export function creatorLinks(origin: string, slug: string): CreatorLinks {
  const host = origin.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  return { invite: `${host}/i/${slug}`, page: `${host}/creators` };
}

export interface Invitation {
  readonly subject: string;
  readonly body: string;
  /** Opens the admin's own mail app with the invitation ready to send. */
  readonly mailto: string;
}

/**
 * The invitation the admin sends a creator. It carries no sign-in link: the creator asks for one
 * on the creator page, with the address named here. `offer` is the follower deal once it is live.
 */
export function creatorInvitation(creator: Pick<AdminCreator, 'name' | 'code' | 'email' | 'sharePercent'>, links: CreatorLinks, offer: { readonly trialDays: number; readonly percent: number } | null): Invitation {
  const subject = `You're invited to RePasito Creators: your code is ${creator.code}`;
  const body = [
    `Hi ${creator.name},`,
    `You're invited to the RePasito creator program. Your code is ${creator.code}.`,
    [
      'Share it with your followers. They add it in the RePasito app before they subscribe.',
      ...(offer ? [`They get ${offer.trialDays} days free, then ${offer.percent}% off their first year. Link for your bio: ${links.invite}`] : []),
    ].join(' '),
    `You earn ${creator.sharePercent}% of what RePasito receives from each of them after tax and store fees, for their first 12 months.`,
    `Your numbers: ${links.page}. Sign in there with ${creator.email} and we email you a sign-in link. There is no password.`,
  ].join('\n\n');
  const query = `subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, mailto: `mailto:${encodeURIComponent(creator.email)}?${query}` };
}

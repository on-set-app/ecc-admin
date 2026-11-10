import { ROUTES } from './routes';

/** The Command Center: what needs a decision, what is overdue. */
export const DEFAULT_AFTER_LOGIN = ROUTES.COMMAND_CENTER;
export const LOGIN_PATH = ROUTES.LOGIN;

// Only a same-origin, single-leading-slash path is allowed as a post-login
// target. `//host`, `/\host`, absolute URLs and schemes are all rejected —
// the login page must never be usable as an open redirect against an admin.
const SAFE_IN_APP_PATH = /^\/(?![/\\])/;

export function safeNextPath(next: string | null | undefined): string {
  if (!next || !SAFE_IN_APP_PATH.test(next)) return DEFAULT_AFTER_LOGIN;
  if (next === LOGIN_PATH || next.startsWith(`${LOGIN_PATH}?`)) return DEFAULT_AFTER_LOGIN;
  return next;
}

/**
 * Where an unauthenticated visit is sent: the login page, remembering the
 * full in-app location — path AND query (QA 2026-11-02: filters were lost).
 */
export function loginRedirectPath(pathname: string | null, search: string): string {
  if (!pathname || pathname === LOGIN_PATH) return LOGIN_PATH;
  const query = search && search !== '?' ? (search.startsWith('?') ? search : `?${search}`) : '';
  return `${LOGIN_PATH}?next=${encodeURIComponent(`${pathname}${query}`)}`;
}

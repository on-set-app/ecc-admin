export const DEFAULT_AFTER_LOGIN = '/projects';
export const LOGIN_PATH = '/login';

// Only a same-origin, single-leading-slash path is allowed as a post-login
// target. `//host`, `/\host`, absolute URLs and schemes are all rejected —
// the login page must never be usable as an open redirect against an admin.
const SAFE_IN_APP_PATH = /^\/(?![/\\])/;

export function safeNextPath(next: string | null | undefined): string {
  if (!next || !SAFE_IN_APP_PATH.test(next)) return DEFAULT_AFTER_LOGIN;
  if (next === LOGIN_PATH || next.startsWith(`${LOGIN_PATH}?`)) return DEFAULT_AFTER_LOGIN;
  return next;
}

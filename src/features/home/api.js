// Home endpoints. Stays, the bell count and saved properties use the shared
// client (user token): saved = GET/POST /users/me/saved-properties and
// DELETE /users/me/saved-properties/:propertyId (no email sent).
import {request} from '@services/http/client';
import {likedIdsOf} from './logic';

const TIMEOUT_MS = 10000;

/** Rejects after `ms` (the legacy axios helpers have no timeout of their own). */
export function withTimeout(promise, ms = TIMEOUT_MS) {
  let t;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      t = setTimeout(() => reject(new Error('timeout')), ms);
    }),
  ]).finally(() => clearTimeout(t));
}

/** Unread notifications for the bell dot (token; {count}). */
export const fetchUnreadCount = () => request('GET', '/notifications/unread-count', {timeout: 5000});

/**
 * The Home popup (GET /app/popups?screen=home; token when signed in). An
 * unpublished list answers 200 with `popups: []`.
 */
export const fetchPopups = () => request('GET', '/app/popups', {params: {screen: 'home'}, timeout: 8000});

/** "Stay with us" tiles come from the Stays home feed. */
export const fetchStaysHome = () => request('GET', '/stays/home', {timeout: TIMEOUT_MS});

/** Save / unsave a property (the heart). */
export async function setSaved(propertyId, saved) {
  if (saved) {
    await request('POST', '/users/me/saved-properties', {body: {propertyId}, timeout: TIMEOUT_MS});
  } else {
    await request('DELETE', `/users/me/saved-properties/${encodeURIComponent(propertyId)}`, {timeout: TIMEOUT_MS});
  }
  return true;
}

/** Ids of the user's saved properties. */
export async function fetchLikedIds() {
  return likedIdsOf(await request('GET', '/users/me/saved-properties', {timeout: TIMEOUT_MS}));
}

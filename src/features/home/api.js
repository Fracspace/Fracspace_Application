// Home endpoints. Property list and likes reuse the legacy helpers; stays use
// the Special Section client (GET /stays/home, user token).
import {AddLike, DisLike, LikeData} from '@legacy/index';
import {request} from '@services/http/client';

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

/** "Stay with us" tiles come from the Stays home feed. */
export const fetchStaysHome = () => request('GET', '/stays/home', {timeout: TIMEOUT_MS});

/** Save / unsave a property (same calls as the old Home's heart). */
export async function setSaved(email, propertyId, saved) {
  const call = saved ? AddLike : DisLike;
  const {data: res} = await withTimeout(call(JSON.stringify({email, propertyId})));
  if (!res?.success) {
    throw new Error(res?.message || 'Could not update saved properties');
  }
  return true;
}

/** Ids of the user's saved properties (same call as the old Home and Saved). */
export async function fetchLikedIds(email) {
  const {data: res} = await withTimeout(LikeData(JSON.stringify({email})));
  if (!res?.success) {
    throw new Error(res?.message || 'Could not load saved properties');
  }
  return Array.isArray(res.pIds) ? res.pIds : [];
}

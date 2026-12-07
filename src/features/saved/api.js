// Saved (wishlisted) properties, token calls (release pass 2):
//   GET    /users/me/saved-properties               (old interestedProperties)
//   DELETE /users/me/saved-properties/:propertyId   (old removeLike)
// The user comes from the login token; no email is sent.
import {request} from '@services/http/client';
import {savedOf} from './logic';

const TIMEOUT_MS = 10000;

/** Saved properties and the liked id list (kept in AppContext as LikeData, like the old screen). */
export async function fetchSaved() {
  return savedOf(await request('GET', '/users/me/saved-properties', {timeout: TIMEOUT_MS}));
}

export async function unsave(propertyId) {
  await request('DELETE', `/users/me/saved-properties/${encodeURIComponent(propertyId)}`, {timeout: TIMEOUT_MS});
  return true;
}

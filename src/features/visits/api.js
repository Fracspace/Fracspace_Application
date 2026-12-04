// Site visits (tracker row 22). The list and Cancel are token endpoints:
//   GET  /users/me/site-visits              → {visits: [{id, propertyId, propertyName, propertyImage,
//                                               visitAt, slot, date, time, status, cancelledAt, requestedAt, …}]}
//   POST /users/me/site-visits/:id/cancel
// Both identify the user by the login token only (release pass 1: the old
// getSiteVisitDetails fallback, which sent the email in the body, is gone).
// If the list call fails, the screen keeps what it had and shows its error.
import {request} from '@services/http/client';

const TIMEOUT_MS = 10000;

/** → {rows, exact: true}: the rows come from /users/me/site-visits (statuses are the backend's own). */
export async function fetchSiteVisits() {
  const data = await request('GET', '/users/me/site-visits', {timeout: TIMEOUT_MS});
  return {rows: Array.isArray(data?.visits) ? data.visits : [], exact: true};
}

export async function cancelSiteVisit(id) {
  return request('POST', `/users/me/site-visits/${encodeURIComponent(id)}/cancel`, {timeout: TIMEOUT_MS});
}

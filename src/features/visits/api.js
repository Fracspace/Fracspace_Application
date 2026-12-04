// Site visits (tracker row 22). The list and Cancel are token endpoints:
//   GET  /users/me/site-visits              → {visits: [{id, propertyId, propertyName, propertyImage,
//                                               visitAt, slot, date, time, status, cancelledAt, requestedAt, …}]}
//   POST /users/me/site-visits/:id/cancel
// If the list call fails, the old getSiteVisitDetails list (email in the body)
// is the fallback; its rows have no id, so they can't be cancelled.
import {request} from '@services/http/client';
import {SiteVisitHistory} from '@legacy/index';
import {withTimeout} from '@features/home';

const TIMEOUT_MS = 10000;

async function fetchLegacy(email) {
  const {data: res} = await withTimeout(SiteVisitHistory(JSON.stringify({email})));
  if (!res?.success) {
    throw new Error(res?.message || 'Could not load your site visits');
  }
  return Array.isArray(res.data) ? res.data : [];
}

/** → {rows, exact}: exact = the rows came from /users/me/site-visits (statuses are the backend's own). */
export async function fetchSiteVisits(email) {
  try {
    const data = await request('GET', '/users/me/site-visits', {timeout: TIMEOUT_MS});
    return {rows: Array.isArray(data?.visits) ? data.visits : [], exact: true};
  } catch (e) {
    if (!email) {
      throw e;
    }
    return {rows: await fetchLegacy(email), exact: false};
  }
}

export async function cancelSiteVisit(id) {
  return request('POST', `/users/me/site-visits/${encodeURIComponent(id)}/cancel`, {timeout: TIMEOUT_MS});
}

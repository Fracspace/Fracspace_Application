// Privacy & data and profile edit endpoints (tracker rows 13 and 24). All are
// new token endpoints, so they go through the new-UI client.
//   GET/PUT  /users/me/marketing-preferences  {sms, whatsapp, email, offers, updatedAt}
//   GET      /users/me/privacy-requests       {requests: [...], responseDays}
//   POST     /users/me/privacy-requests       {type, category?, details?} → {ticket, ...}
//   PUT      /users/me/profile                {userName?, postalAddress?}
import {request} from '@services/http/client';
import {marketingPrefsOf, privacyRequestsOf} from './logic';

const TIMEOUT_MS = 10000;

export {DEFAULT_PREFS} from './logic';

export async function getMarketingPrefs() {
  return marketingPrefsOf(await request('GET', '/users/me/marketing-preferences', {timeout: TIMEOUT_MS}));
}

/** Sends all four switches; resolves the saved preferences (the server's answer when it sends them back). */
export async function setMarketingPrefs(prefs) {
  const body = {sms: !!prefs.sms, whatsapp: !!prefs.whatsapp, email: !!prefs.email, offers: !!prefs.offers};
  const res = await request('PUT', '/users/me/marketing-preferences', {body, timeout: TIMEOUT_MS});
  return marketingPrefsOf(res, body);
}

/** → {requests, responseDays} (privacyRequestsOf). */
export async function getPrivacyRequests() {
  return privacyRequestsOf(await request('GET', '/users/me/privacy-requests', {timeout: TIMEOUT_MS}));
}

/** type: 'export' | 'correction' | 'complaint'. Resolves the server's answer (it carries `ticket`). */
export async function sendPrivacyRequest({type, category, details}) {
  return request('POST', '/users/me/privacy-requests', {body: {type, category, details}, timeout: TIMEOUT_MS});
}

/** body from profileUpdateBody(). Name and address only: phone and email need verification first. */
export async function updateProfile(body) {
  return request('PUT', '/users/me/profile', {body, timeout: TIMEOUT_MS});
}

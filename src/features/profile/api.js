// Privacy & data endpoints.
//
// NOT LIVE YET: the backend has no marketing-preference or data-request APIs.
// Until it does (PRIVACY_API_READY = false):
//   - preferences are kept on this phone only (AsyncStorage)
//   - requests resolve with a local ticket and are NOT sent anywhere
// Proposed endpoints (to add to the backend spec):
//   GET  /users/me/marketing-preferences      → {sms, whatsapp, email, offers}
//   PUT  /users/me/marketing-preferences      body: same shape
//   POST /users/me/privacy-requests           body: {type: 'export'|'correction'|'complaint', category?, details?}
//                                             → {ticket: 'PRV-1042'}
import {request} from '@services/http/client';
import {readJSON, writeJSON} from '@services/storage';

export const PRIVACY_API_READY = false;

const PREFS_KEY = 'privacyPrefs:v1';
export const DEFAULT_PREFS = {sms: true, whatsapp: true, email: false, offers: false};

export async function getMarketingPrefs() {
  if (PRIVACY_API_READY) {
    return {...DEFAULT_PREFS, ...(await request('GET', '/users/me/marketing-preferences'))};
  }
  return {...DEFAULT_PREFS, ...(await readJSON(PREFS_KEY))};
}

export async function setMarketingPrefs(prefs) {
  await writeJSON(PREFS_KEY, prefs);
  if (PRIVACY_API_READY) {
    await request('PUT', '/users/me/marketing-preferences', {body: prefs});
  }
  return prefs;
}

/** type: 'export' | 'correction' | 'complaint'. Resolves {ticket}. */
export async function sendPrivacyRequest({type, category, details}) {
  if (PRIVACY_API_READY) {
    return request('POST', '/users/me/privacy-requests', {body: {type, category, details}});
  }
  if (__DEV__) {
    console.log('[privacy] request not sent (API not live):', type, category);
  }
  return {ticket: type === 'complaint' ? `PRV-${1040 + Math.floor(Math.random() * 50)}` : null, local: true};
}

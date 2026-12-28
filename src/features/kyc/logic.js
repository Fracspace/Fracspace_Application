// Pure KYC helpers: the input rules from the parked e-KYC screens
// (feature/ekyc-verification, 4d158a3 / 8c41fbb), unchanged, plus what the
// overview derives from GET /kyc/me.
import {isDone, isStepLocked} from './store';

export const SUPPORT_EMAIL = 'support@fracspace.com';

// ---- PAN ----
export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

/** Upper-case, letters and digits only, 10 characters at most. */
export const cleanPan = t => t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);

// Points at the first character in the wrong place, as they type.
export function panIssue(v) {
  for (let i = 0; i < v.length; i++) {
    const ch = v[i];
    const wantDigit = i >= 5 && i <= 8;
    if (wantDigit && !/[0-9]/.test(ch)) {
      return 'Characters 6 to 9 are numbers';
    }
    if (!wantDigit && !/[A-Z]/.test(ch)) {
      return i < 5 ? 'The first 5 characters are letters' : 'The last character is a letter';
    }
  }
  return null;
}

// ---- Bank ----
export const ACC_RE = /^[A-Z0-9]{6,40}$/;
export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const clean = t => t.toUpperCase().replace(/[^A-Z0-9]/g, '');

export function ifscIssue(v) {
  if (/[^A-Z]/.test(v.slice(0, 4))) {
    return 'The first 4 characters are letters (the bank code)';
  }
  if (v.length >= 5 && v[4] !== '0') {
    return 'The 5th character is always 0 (zero)';
  }
  if (v.length === 11 && !IFSC_RE.test(v)) {
    return 'IFSC is not valid';
  }
  return null;
}

// ---- Overview ----
export const FINISHED = ['verified', 'pending_review', 'rejected'];
export const isFinished = kyc => FINISHED.includes(kyc?.status);
const FAILED = ['failed', 'expired', 'error'];
export const isFailed = st => FAILED.includes(st);

/** Steps the customer has to do (the API's order; NRIs get two). */
export const requiredSteps = kyc => (kyc?.steps || []).filter(x => x.required !== false);

/** Whether a step can be started now. */
export const isOpen = (kyc, step) => !!step && kyc?.canRunChecks !== false && !isDone(step.status) && !isStepLocked(step.type);

/** The server's nextStep, unless it's locked for today: then any other open step. */
export function nextStep(kyc) {
  const steps = requiredSteps(kyc);
  const suggested = steps.find(x => x.type === kyc?.nextStep);
  return isOpen(kyc, suggested) ? suggested : steps.find(x => isOpen(kyc, x)) || null;
}

/** A step is locked (board's 🔒) until every step before it is done. */
export function blockedBy(kyc, type) {
  const steps = requiredSteps(kyc);
  const i = steps.findIndex(x => x.type === type);
  return steps.slice(0, Math.max(0, i)).find(x => !isDone(x.status)) || null;
}

// Names only the sources this customer's steps use (NRIs have no Aadhaar).
const SOURCES = {pan: 'Income Tax', aadhaar: 'DigiLocker', bank: 'your bank'};
export function trustLine(steps) {
  const names = steps.map(x => SOURCES[x.type]).filter(Boolean);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] || 'official records';
  const aadhaar = steps.some(x => x.type === 'aadhaar') ? ' Fracspace never stores your full Aadhaar number.' : '';
  return `Your details are checked directly with ${list}.${aadhaar}`;
}

/** The masked value a passed step shows, from identity. */
export function maskedValue(type, identity) {
  if (type === 'pan') {
    return identity?.panMasked || null;
  }
  if (type === 'aadhaar') {
    return identity?.aadhaarLast4 ? `XXXX XXXX ${identity.aadhaarLast4}` : null;
  }
  if (type === 'bank') {
    const b = identity?.bank;
    return b ? [b.accountMasked, b.bankName].filter(Boolean).join(' · ') : null;
  }
  return null;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** ISO → "4 Dec 2026", or null. */
export function dayLabel(iso) {
  if (typeof iso !== 'string' || !iso) {
    return null;
  }
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * The bank line from GET /kyc/me identity.bank (tracker row 24): the account
 * holder's name, whether it matched (nameMatch null = nothing to compare, so
 * nothing is said) and the day it was verified. The API can only say the
 * account was verified, so no amount is mentioned.
 * → {holderName, nameMatch: true | false | null, verifiedOn} (each null when missing)
 */
export function bankDetails(identity) {
  const b = identity?.bank;
  const holder = typeof b?.holderName === 'string' ? b.holderName.trim() : '';
  return {
    holderName: holder || null,
    nameMatch: typeof b?.nameMatch === 'boolean' ? b.nameMatch : null,
    verifiedOn: dayLabel(b?.verifiedAt),
  };
}

/** The bank done box's detail lines, in order. */
export function bankDetailLines(identity) {
  const {holderName, nameMatch, verifiedOn} = bankDetails(identity);
  const name = holderName ? `Account holder: ${holderName}${nameMatch === true ? ' · name matched' : ''}` : nameMatch === true ? 'Name matched' : null;
  return [name, nameMatch === false ? 'The name on this account didn’t match' : null, verifiedOn ? `Verified on ${verifiedOn}` : null].filter(Boolean);
}

// ---- Photo ----
// The server fills profilePicture with this placeholder until a photo is
// uploaded (CompleteProfileScreen treats it the same way).
const isPlaceholder = url => !url || /\/defaultProfile\//.test(url);

/** The customer's own photo, or null while they still have the placeholder. */
export const ownPhoto = gs =>
  [gs?.userProfile, gs?.userDetails?.profilePicture].find(u => typeof u === 'string' && !isPlaceholder(u)) || null;

/** GET /users/me/kyc-photo → {required, done, url}, or null when the answer isn't usable. */
export function kycPhotoOf(d) {
  if (!d || typeof d !== 'object' || typeof d.done !== 'boolean') {
    return null;
  }
  const url = typeof d.url === 'string' && d.url && !isPlaceholder(d.url) ? d.url : null;
  return {required: d.required !== false, done: d.done, url};
}

/**
 * What the photo card shows. The server's kyc-photo answer when we have one
 * (it is the backend's own rule for "done"); until then, or if that call
 * fails, the profile photo already in the session.
 */
export function photoState(server, gs) {
  if (server) {
    return {required: server.required, done: server.done, url: server.url || (server.done ? ownPhoto(gs) : null)};
  }
  const url = ownPhoto(gs);
  return {required: true, done: !!url, url};
}

export const firstName = n => {
  const w = (n || '').trim().split(/\s+/)[0];
  return w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : '';
};

// ---- DigiLocker's own error pages -------------------------------------------
// After consent, DigiLocker can answer with a bare JSON error page (seen
// 28 Dec 2026: api.digitallocker.gov.in … {"error":"internal_server_error"}).
// The WebView would sit on that raw text, so the app closes it instead.

export const DIGILOCKER_TROUBLE = 'DigiLocker is having trouble right now. Please try again in a few minutes.';

/**
 * Injected into every page of the DigiLocker sheet:
 * - posts the body text when it is a short JSON-looking page (an error page);
 * - posts 'dl-leave' when the page starts going to the next one (a form sent,
 *   a link), so the app can time a next page that never comes.
 */
export const DIGILOCKER_ERROR_PROBE = `(function(){try{var w=window.ReactNativeWebView;if(!w){return;}window.addEventListener('beforeunload',function(){w.postMessage(JSON.stringify({kind:'dl-leave'}));});var t=(document.body&&document.body.innerText||'').trim();if(t.charAt(0)==='{'&&t.length<2000){w.postMessage(JSON.stringify({kind:'dl-page',url:location.href,text:t}));}}catch(e){}})();true;`;

/** How long a DigiLocker page may take to arrive before the app gives up (28 Dec: their consent server hung). */
export const DIGILOCKER_PAGE_TIMEOUT_MS = 45 * 1000;

/** A message from DIGILOCKER_ERROR_PROBE → true when the page is on its way to the next one. */
export function isPageLeaving(raw) {
  try {
    return JSON.parse(raw)?.kind === 'dl-leave';
  } catch (e) {
    return false;
  }
}

/** A message from DIGILOCKER_ERROR_PROBE → true when it is DigiLocker's JSON error page. */
export function isDigilockerError(raw) {
  let m;
  try {
    m = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch (e) {
    return false;
  }
  if (!m || m.kind !== 'dl-page' || !/^https:\/\/[^/?#]*digi(ta)?l?locker\.gov\.in([/?#]|$)/i.test(m.url || '')) {
    return false;
  }
  try {
    const body = JSON.parse(m.text);
    return !!body && typeof body === 'object' && (typeof body.error === 'string' || body.status === 'error');
  } catch (e) {
    return false;
  }
}

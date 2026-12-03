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

// ---- Photo ----
// The server fills profilePicture with this placeholder until a photo is
// uploaded (CompleteProfileScreen treats it the same way).
const isPlaceholder = url => !url || /\/defaultProfile\//.test(url);

/** The customer's own photo, or null while they still have the placeholder. */
export const ownPhoto = gs =>
  [gs?.userProfile, gs?.userDetails?.profilePicture].find(u => typeof u === 'string' && !isPlaceholder(u)) || null;

export const firstName = n => {
  const w = (n || '').trim().split(/\s+/)[0];
  return w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : '';
};

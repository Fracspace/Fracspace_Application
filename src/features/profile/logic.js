// Profile tab rules, taken from Screen/Profile.js. No React here.

import {withPreview} from '@services/share/links';
import {INVITE_PREVIEW} from '@services/share/kinds';

/** "Fs App Demo" → "FA"; empty → "FS". */
export function initialsOf(name) {
  const words = String(name || '')
    .replace(/[^A-Za-z ]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return (
    words
      .map(w => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'FS'
  );
}

/** Signed S3/CloudFront URLs carry a query string, so check the path only. */
export const isPDF = url => !!url && String(url).split('?')[0].trim().toLowerCase().endsWith('.pdf');

const INDIAN_DOCS = ['Aadhaar card', 'PAN card', 'Cancelled cheque'];

/**
 * The Documents row, as the old Profile had it:
 * - hidden unless the profile is verified and has uploaded files (old
 *   upload flow); e-KYC users verify without uploading, so they have none;
 * - Indian numbers (+91) expand to Aadhaar / PAN / cancelled cheque (documents[0..2]);
 * - anyone else has one document, opened straight from the row.
 * → null | {mode: 'single', doc} | {mode: 'list', docs: [{key, label, url}]}
 */
export function documentsOf(user) {
  if (!user?.verification) {
    return null;
  }
  const docs = Array.isArray(user.documents) ? user.documents : [];
  if (!docs.some(Boolean)) {
    return null;
  }
  const indian = String(user.phoneNumber || '').startsWith('+91');
  if (!indian) {
    return {mode: 'single', doc: docs[0] ? {key: 'doc0', label: 'Document', url: docs[0]} : null};
  }
  return {mode: 'list', docs: INDIAN_DOCS.map((label, i) => ({key: `doc${i}`, label, url: docs[i] || null}))};
}

const IMAGE_EXT = /\.(jpe?g|png|webp|heic|heif|gif)$/;

/** 'pdf' | 'image' from the URL's extension; null when the path has none (S3 keys often don't). */
export function docKindOf(url) {
  const path = String(url || '').split('?')[0].trim().toLowerCase();
  if (path.endsWith('.pdf')) {
    return 'pdf';
  }
  return IMAGE_EXT.test(path) ? 'image' : null;
}

/** Content-Type → 'pdf' | 'image' | null. */
export const kindOfType = type => {
  const t = String(type || '').toLowerCase();
  return t.startsWith('image/') ? 'image' : t.includes('pdf') ? 'pdf' : null;
};

/**
 * Where a document opens: PDFs in the legacy DisplayDoc viewer, images in the
 * photo viewer. `kind` comes from the file itself when the URL has no
 * extension; still unknown → the PDF viewer (Aadhaar uploads are PDF only).
 */
export function docRoute(doc, kind = docKindOf(doc?.url)) {
  if (!doc?.url) {
    return null;
  }
  return kind === 'image'
    ? {name: 'PhotoViewer', params: {images: [doc.url], index: 0, title: doc.label}}
    : {name: 'DisplayDoc', params: {Link: doc.url, title: doc.label, screen: 'Doc'}};
}

/** docRoute, asking the server for the file type (a 1-byte read) when the URL doesn't say. */
export async function resolveDocRoute(doc, fetchFn = fetch) {
  let kind = docKindOf(doc?.url);
  if (doc?.url && !kind) {
    try {
      const res = await fetchFn(doc.url, {headers: {Range: 'bytes=0-0'}});
      kind = kindOfType(res?.headers?.get?.('content-type'));
    } catch {
      kind = null;
    }
  }
  return docRoute(doc, kind);
}

/**
 * Share text for the invite card: GET /referral/me's shareLinkBase + code (the
 * link the legacy store builds as referralLinkfront), with the wording the old
 * Home's referral share used. No link from the backend → the code alone.
 */
export function referralShareText({referralCode, shareLinkBase} = {}) {
  if (!referralCode) {
    return '';
  }
  return shareLinkBase
    ? `Invest smarter with Fracspace 🚀\nJoin using my link:\n${withPreview(`${shareLinkBase}?code=${referralCode}`, INVITE_PREVIEW)}`
    : `Invest smarter with Fracspace 🚀\nJoin using my code: ${referralCode}`;
}

// ---- Privacy & data (tracker row 13) ----

/** Shown before GET /users/me/marketing-preferences answers (the switches are disabled until then). */
export const DEFAULT_PREFS = {sms: true, whatsapp: true, email: false, offers: false};
const PREF_KEYS = ['sms', 'whatsapp', 'email', 'offers'];

/** {sms, whatsapp, email, offers, updatedAt} → the four switches. A key that isn't a boolean keeps `fallback`'s value. */
export function marketingPrefsOf(data, fallback = DEFAULT_PREFS) {
  const out = {};
  for (const k of PREF_KEYS) {
    out[k] = typeof data?.[k] === 'boolean' ? data[k] : !!fallback?.[k];
  }
  return out;
}

export const PRIVACY_TYPES = {export: 'Data request', correction: 'Correction', complaint: 'Complaint'};

/** "in_progress" → "In progress"; '' for nothing. */
export const statusLabel = s => {
  const t = String(s ?? '')
    .trim()
    .replace(/[_-]+/g, ' ')
    .toLowerCase();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
};

/**
 * GET /users/me/privacy-requests → {requests: [{key, ticket, type, typeLabel, status}], responseDays}.
 * Only ticket, type and status are read (the item's date field isn't in the
 * contract yet). responseDays is null until ops set it, and then the app
 * promises nothing.
 */
export function privacyRequestsOf(data) {
  const list = Array.isArray(data?.requests) ? data.requests : [];
  const days = Number(data?.responseDays);
  return {
    requests: list
      .filter(r => r && typeof r === 'object')
      .map((r, i) => {
        const ticket = typeof r.ticket === 'string' && r.ticket.trim() ? r.ticket.trim() : null;
        return {
          key: ticket || r.id || r._id || `req-${i}`,
          ticket,
          type: r.type || null,
          typeLabel: PRIVACY_TYPES[r.type] || statusLabel(r.type) || 'Request',
          status: statusLabel(r.status) || null,
        };
      }),
    responseDays: data?.responseDays != null && Number.isFinite(days) && days > 0 ? Math.round(days) : null,
  };
}

/** "We’ll respond within 30 days." or null while responseDays isn't set. */
export const responseLine = days => (days ? `We’ll respond within ${days} ${days === 1 ? 'day' : 'days'}.` : null);

/** What a "Your data" row's badge says for its type: the newest request's status, else its ticket, else nothing. */
export function requestBadge(requests, type) {
  const r = (requests || []).find(x => x.type === type);
  return r ? r.status || r.ticket || 'Sent' : undefined;
}

// ---- Profile edit (tracker row 24) ----

/** The editable fields, from users/profile: name and the postal address (a plain string). */
export const profileDraftOf = user => ({
  name: typeof user?.userName === 'string' ? user.userName : '',
  address: typeof user?.postalAddress === 'string' ? user.postalAddress : '',
});

/**
 * PUT /users/me/profile body with only what changed, trimmed:
 * {userName?, postalAddress?}. null when nothing changed or the name is empty.
 */
export function profileUpdateBody(before, draft) {
  const name = String(draft?.name ?? '').trim();
  const address = String(draft?.address ?? '').trim();
  if (!name) {
    return null;
  }
  const body = {};
  if (name !== String(before?.name ?? '').trim()) {
    body.userName = name;
  }
  if (address !== String(before?.address ?? '').trim()) {
    body.postalAddress = address;
  }
  return Object.keys(body).length ? body : null;
}

// ---- GET /users/me/profile (release pass 2) ----
// The old users/profile record (`data`), without the password hash; `request`
// has unwrapped it already.

/** The user record, or null when the answer has none. */
export function profileOf(d) {
  const u = d && typeof d === 'object' && !Array.isArray(d) ? (d.user && typeof d.user === 'object' ? d.user : d) : null;
  return u && (u._id || u.email || u.userName) ? u : null;
}

// ---- Profile / KYC photo (POST /users/me/profile/photo) ----
// The backend takes one JPEG or PNG, 10 MB at most, in the field `profile`.
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;

/**
 * Picker options for every photo upload: quality 0.2 (the old Profile's) and
 * maxWidth/Height so a camera photo stays well under the limit. The picker
 * re-encodes to JPEG whenever it resizes or compresses, and iOS library picks
 * ask for a compatible (JPEG) copy instead of the original HEIC.
 */
export const PHOTO_PICKER = {
  storageOptions: {skipBackup: true, path: 'images'},
  mediaType: 'photo',
  selectionLimit: 1,
  quality: 0.2,
  maxWidth: 1600,
  maxHeight: 1600,
};
export const PHOTO_LIBRARY = {...PHOTO_PICKER, assetRepresentationMode: 'compatible'};
export const PHOTO_CAMERA = {...PHOTO_PICKER, saveToPhotos: false};

const EXT_TYPE = {jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png'};
const extOf = s => (/\.([a-z0-9]+)(?:[?#].*)?$/i.exec(s || '') || [])[1]?.toLowerCase();

/**
 * A picked asset → {file} ready for FormData, or {error} to show before any
 * upload (same wording as the server's 400s). Type comes from the picker,
 * else from the file name / uri extension.
 */
export function photoFile(asset) {
  if (!asset?.uri) {
    return {error: 'Choose a photo to upload'};
  }
  const ext = extOf(asset.fileName) || extOf(asset.uri);
  const type = (asset.type || EXT_TYPE[ext] || '').toLowerCase().replace('image/jpg', 'image/jpeg');
  if (type !== 'image/jpeg' && type !== 'image/png') {
    return {error: 'The photo must be a JPEG or PNG'};
  }
  if (asset.fileSize > PHOTO_MAX_BYTES) {
    return {error: 'The photo is too big: 10 MB at most'};
  }
  const want = type === 'image/png' ? 'png' : 'jpg';
  const name = asset.fileName && EXT_TYPE[ext] === type ? asset.fileName : `profile.${want}`;
  return {file: {uri: asset.uri, type, name}};
}

/** POST /users/me/profile/photo's answer → {message, url}. `profilePic` sits at the top level. */
export function photoUploadOf(res) {
  const url = typeof res?.profilePic === 'string' && res.profilePic ? res.profilePic : null;
  return {message: (typeof res?.message === 'string' && res.message) || 'Profile photo updated', url};
}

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
 * - hidden unless the profile is verified;
 * - Indian numbers (+91) expand to Aadhaar / PAN / cancelled cheque (documents[0..2]);
 * - anyone else has one document, opened straight from the row.
 * → null | {mode: 'single', doc} | {mode: 'list', docs: [{key, label, url}]}
 */
export function documentsOf(user) {
  if (!user?.verification) {
    return null;
  }
  const docs = Array.isArray(user.documents) ? user.documents : [];
  const indian = String(user.phoneNumber || '').startsWith('+91');
  if (!indian) {
    return {mode: 'single', doc: docs[0] ? {key: 'doc0', label: 'Document', url: docs[0]} : null};
  }
  return {mode: 'list', docs: INDIAN_DOCS.map((label, i) => ({key: `doc${i}`, label, url: docs[i] || null}))};
}

/** Where a document opens: PDFs in the legacy DisplayDoc viewer, images in the photo viewer. */
export function docRoute(doc) {
  if (!doc?.url) {
    return null;
  }
  return isPDF(doc.url)
    ? {name: 'DisplayDoc', params: {Link: doc.url, screen: 'Doc'}}
    : {name: 'PhotoViewer', params: {images: [doc.url], index: 0, title: doc.label}};
}

/**
 * Owned properties that can take a complimentary stay. The old Dashboard showed
 * its "Complimentary Stay" card only on an active holding whose property is
 * complete (PropertyStatus 100), and sent the owned item to Enquire.
 */
export function compStayProperties(ownedProperties) {
  return (ownedProperties || [])
    .filter(o => o?.status === 'active' && Number(o?.propertyDetails?.PropertyStatus) === 100 && o?.propertyDetails?.name)
    .map(o => {
      const d = o.propertyDetails;
      return {id: d._id || o.propertyId || o._id || d.name, propertyId: d._id || o.propertyId || null, name: d.name, city: d.location || '', image: d.image?.Image1 || null, raw: o};
    });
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

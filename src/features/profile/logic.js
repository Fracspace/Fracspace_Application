// Profile tab rules, taken from Screen/Profile.js. No React here.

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
      return {id: d._id || o.propertyId || o._id || d.name, name: d.name, city: d.location || '', image: d.image?.Image1 || null, raw: o};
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
    ? `Invest smarter with Fracspace 🚀\nJoin using my link:\n${shareLinkBase}?code=${referralCode}`
    : `Invest smarter with Fracspace 🚀\nJoin using my code: ${referralCode}`;
}

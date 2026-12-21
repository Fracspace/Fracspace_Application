// Notifications: response mapping and rules. No React here.
//
// GET /users/me/notifications (7 Dec 2026) →
//   {notifications: [{id, title, description, logo, buttonText, buttonLink,
//     sourceLink, relatedTo, category, date, expiresAt, read, readAt}], unread}
// newest first. `read` is this user's own read state; `unread` equals the
// unread-count endpoint. buttonLink is the Android link, sourceLink the iOS one.
// relatedTo is free text. `category` (backend, 21 Dec 2026) is one of payout |
// booking | update | offer on every item; notifications created without one
// get it from relatedTo on the server. Deleted notifications (per user) are
// left out of the list and the counts.
import {toDate} from '@utils/time';

const ABODES = ['FRACSPACE ABODE-I', 'FRACSPACE ABODE-II'];

export const CATEGORIES = ['payout', 'booking', 'update', 'offer'];

/**
 * The board's category: the server's `category` when it is one of the four,
 * else a guess from the free-text `relatedTo` (kept for a missing or unknown
 * value, using the server's own rules plus the old Wallet one).
 */
export function categoryOf(n) {
  const c = typeof n?.category === 'string' ? n.category.trim().toLowerCase() : '';
  if (CATEGORIES.includes(c)) {
    return c;
  }
  const r = String(n?.relatedTo || '');
  if (r === 'Wallet' || /^finance$/i.test(r)) {
    return 'payout';
  }
  if (/book|stay|concert/i.test(r)) {
    return 'booking';
  }
  if (/offer|promo|discount/i.test(r)) {
    return 'offer';
  }
  return 'update'; // appUpdate, newsletter, Stories, property updates, inAppNav
}

const newestFirst = (a, b) => (b.at ? b.at.getTime() : -Infinity) - (a.at ? a.at.getTime() : -Infinity);

const str = v => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** One list item → row model, or null when it has no id. */
export function notificationOf(n) {
  const id = str(n?.id) || str(n?._id);
  if (!id) {
    return null;
  }
  return {
    id,
    title: str(n.title) || 'Fracspace',
    body: str(n.description) || '',
    at: toDate(n.date || n.createdAt),
    category: categoryOf(n),
    // Only an explicit read: true counts as read.
    unread: n.read !== true,
    raw: n,
  };
}

/**
 * The list the screen shows: everything the server sends (it already drops
 * expired ones), newest first; items without a date go last. The old app's
 * 45-day window is gone (owner's decision, 7 Dec 2026). Property updates for
 * the Abodes are hidden unless the user owns both Abodes (the old screen's
 * rule).
 */
export function notificationsOf(data, ownedProperties = []) {
  const list = Array.isArray(data?.notifications) ? data.notifications : Array.isArray(data) ? data : [];
  const owned = new Set((ownedProperties || []).map(p => p?.propertyDetails?.name));
  const ownsBoth = ABODES.every(a => owned.has(a));
  return list
    .filter(n => n && typeof n === 'object' && (ownsBoth || !ABODES.includes(n.relatedTo)))
    .map(notificationOf)
    .filter(Boolean)
    .sort(newestFirst);
}

/**
 * The link a notification opens on this platform: sourceLink on iOS,
 * buttonLink on Android. An app update needs the store of this platform, so
 * it never borrows the other one; any other link falls back to the other
 * field when its own is empty.
 */
export function linkFor(raw, os) {
  const ios = str(raw?.sourceLink);
  const android = str(raw?.buttonLink);
  const own = os === 'ios' ? ios : android;
  if (raw?.relatedTo === 'appUpdate') {
    return own;
  }
  return own || (os === 'ios' ? android : ios);
}

/** Puts rows back after a failed delete: no duplicates, newest first again. */
export function withRestored(list, rows) {
  const have = new Set((list || []).map(n => n.id));
  return [...(list || []), ...(rows || []).filter(n => n && !have.has(n.id))].sort(newestFirst);
}

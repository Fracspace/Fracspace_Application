// Notifications: same endpoints and rules as Screen/Version2_O/NotificationsScreen.js.
import {DeleteNotification, GetAllNotification, MonitorNotification} from '@legacy/index';
import {daysAgo, isSameDay, toDate} from '@utils/time';

const WINDOW_DAYS = 45; // the old screen only shows the last 45 days
const ABODES = ['FRACSPACE ABODE-I', 'FRACSPACE ABODE-II'];

/** Map the backend's `relatedTo` to the board's 4 categories. */
function categoryOf(n) {
  const r = String(n.relatedTo || '');
  if (r === 'Wallet') {
    return 'payout';
  }
  if (/book|stay/i.test(r)) {
    return 'booking';
  }
  if (/offer|promo|discount/i.test(r)) {
    return 'offer';
  }
  return 'update'; // appUpdate, newsletter, Stories, property updates, inAppNav
}

function normalise(n, email) {
  const at = toDate(n.date || n.createdAt);
  return {
    id: n._id,
    title: n.title || 'Fracspace',
    body: n.description || '',
    at,
    category: categoryOf(n),
    unread: !(n.buttonClicks || []).some(c => c.email === email),
    raw: n,
  };
}

/**
 * All notifications for this user, newest first, last 45 days. Property
 * updates for the Abodes are hidden unless the user owns both Abodes (the
 * old screen's rule; see note in the Phase 1 summary).
 */
export async function fetchNotifications(email, ownedProperties = []) {
  const {data: res} = await GetAllNotification(JSON.stringify({email}));
  const owned = new Set(ownedProperties.map(p => p?.propertyDetails?.name));
  const ownsBoth = ABODES.every(a => owned.has(a));
  return (res?.data || [])
    .filter(n => ownsBoth || !ABODES.includes(n?.relatedTo))
    .map(n => normalise(n, email))
    .filter(n => n.at && daysAgo(n.at) <= WINDOW_DAYS)
    .sort((a, b) => b.at - a.at);
}

/** Marks one as read (the backend records a "click"). */
export async function markRead(id, email) {
  const {data: res} = await MonitorNotification(JSON.stringify({notificationId: id, email, type: 'click'}));
  return !!res?.success;
}

export async function deleteNotification(id) {
  const {data: res} = await DeleteNotification(JSON.stringify({notificationId: id}));
  return !!res?.success;
}

export const groupLabel = d => (isSameDay(d) ? 'Today' : 'Earlier');

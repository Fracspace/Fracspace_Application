// Notifications, token calls (7 Dec 2026, no email sent):
//   GET  /users/me/notifications            → {notifications: [...], unread}
//   POST /users/me/notifications/:id/read   (opening one counts as read)
//   POST /users/me/notifications/read-all
// Delete is not offered: the backend's only delete removes a notification
// for every user (no per-user delete yet).
import {request} from '@services/http/client';
import {isSameDay} from '@utils/time';
import {notificationsOf} from './logic';

const TIMEOUT_MS = 10000;

/** This user's notifications, newest first, last 45 days (notificationsOf). */
export async function fetchNotifications(ownedProperties = []) {
  return notificationsOf(await request('GET', '/users/me/notifications', {timeout: TIMEOUT_MS}), ownedProperties);
}

/** Marks one as read. */
export async function markRead(id) {
  await request('POST', `/users/me/notifications/${encodeURIComponent(id)}/read`, {timeout: TIMEOUT_MS});
  return true;
}

/** Marks every notification read. */
export async function markAllRead() {
  await request('POST', '/users/me/notifications/read-all', {timeout: TIMEOUT_MS});
  return true;
}

export const groupLabel = d => (isSameDay(d) ? 'Today' : 'Earlier');

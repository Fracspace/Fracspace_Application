// Notifications, token calls (7 Dec 2026, no email sent):
//   GET  /users/me/notifications            → {notifications: [...], unread}
//   POST /users/me/notifications/:id/read   (opening one counts as read)
//   POST /users/me/notifications/read-all
//   DELETE /users/me/notifications/:id      → {id, deleted: true}; hidden for this user only
//   DELETE /users/me/notifications/read     → {deleted: n}; every notification this user has read
// (backend, 21 Dec 2026). A deleted notification leaves the list, `unread`
// and /notifications/unread-count.
import {request} from '@services/http/client';
import {isSameDay} from '@utils/time';
import {notificationsOf} from './logic';

const TIMEOUT_MS = 10000;

/** This user's notifications, newest first (notificationsOf). */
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

/** Deletes one for this user. A 404 (not in this user's list, or already deleted) counts as gone. */
export async function deleteNotification(id) {
  try {
    await request('DELETE', `/users/me/notifications/${encodeURIComponent(id)}`, {timeout: TIMEOUT_MS});
  } catch (e) {
    if (e?.status !== 404) {
      throw e;
    }
  }
  return true;
}

/** Deletes every notification this user has read. Resolves how many went (null when the answer has no number). */
export async function deleteReadNotifications() {
  const res = await request('DELETE', '/users/me/notifications/read', {timeout: TIMEOUT_MS});
  return Number.isFinite(res?.deleted) ? res.deleted : null;
}

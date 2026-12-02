// Small date helpers (no moment in new code).

const DAY = 24 * 60 * 60 * 1000;

export const toDate = v => {
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

export function isSameDay(a, b = new Date()) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export const daysAgo = (d, now = Date.now()) => Math.floor((now - d.getTime()) / DAY);

/** "Just now", "5m ago", "2h ago", "Yesterday", "3 days ago", "12 Mar". */
export function timeAgo(v, now = new Date()) {
  const d = toDate(v);
  if (!d) {
    return '';
  }
  const s = Math.max(0, (now - d) / 1000);
  if (s < 60) {
    return 'Just now';
  }
  if (s < 3600) {
    return `${Math.floor(s / 60)}m ago`;
  }
  if (isSameDay(d, now)) {
    return `${Math.floor(s / 3600)}h ago`;
  }
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (isSameDay(d, y)) {
    return 'Yesterday';
  }
  const days = daysAgo(d, now.getTime());
  if (days < 7) {
    return `${Math.max(2, days)} days ago`;
  }
  return d.toLocaleDateString('en-IN', {day: 'numeric', month: 'short'});
}

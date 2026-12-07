// Site visit history rules. No React here.
//
// GET /users/me/site-visits (tracker row 22) sends {id, propertyId,
// propertyName, propertyImage, visitAt (ISO), slot, date, time, status, …} and
// status is exactly Scheduled, Visited or Cancelled, so those rows are shown
// as the backend says (no date guessing). visitAt is null on visits booked
// before it existed: the old date/time strings are read then.
//
// The fallback (old getSiteVisitDetails list) is described below.
// getSiteVisitDetails returns [{_id, propertyDetails: {_id, name, image: {Image1}, …},
// status, time, date}]. `time` and `date` are the device locale string the app
// sent when booking (Date#toLocaleString). On apitest (3 Dec 2026) they are
// day-first, e.g. "24/2/2026, 3:08:21 PM" (en-IN phones), and every row's
// status is "Scheduled", including visits whose date has passed. The old
// screen showed `status` and `time` as given and coloured "Visited" green.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = 24 * 60 * 60 * 1000;

/**
 * "a/b/YYYY" → [day, month]. Day-first (en-IN, what the phones send) unless
 * only month-first fits (second number > 12).
 */
function dayMonth(a, b) {
  return a <= 12 && b > 12 ? [b, a] : [a, b];
}

/** Locale string or ISO → Date, or null. Reads "D/M/YYYY, h:mm[:ss] PM" (24-hour too), then Date(). */
export function parseVisitTime(v) {
  if (!v) {
    return null;
  }
  const s = String(v).trim();
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp]\.?[Mm]\.?)?)?$/);
  if (m) {
    const [day, month] = dayMonth(Number(m[1]), Number(m[2]));
    if (month < 1 || month > 12 || day < 1 || day > 31) {
      return null;
    }
    let h = m[4] ? Number(m[4]) % 24 : 0;
    if (m[6]) {
      h = (h % 12) + (/p/i.test(m[6]) ? 12 : 0);
    }
    const d = new Date(Number(m[3]), month - 1, day, h, m[5] ? Number(m[5]) : 0);
    return d.getDate() === day ? d : null;
  }
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return null;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Backend status → 'done' | 'cx' | 'sch'. Unknown values count as scheduled (shown with their own label). */
export function visitState(status) {
  const s = String(status || '').toLowerCase();
  if (/cancel/.test(s) || /not\s*visited|missed|no.?show|reject/.test(s)) {
    return 'cx';
  }
  if (/visited|complete|done/.test(s)) {
    return 'done';
  }
  return 'sch';
}

const LABEL = {sch: 'Scheduled', done: 'Completed', cx: 'Cancelled', past: 'Past'};
const EXACT = {scheduled: 'sch', visited: 'done', cancelled: 'cx'};
const SLOT_LABEL = {morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening'};

/** "morning" → "Morning"; anything else as sent, '' for nothing. */
export const slotLabel = slot => (slot ? SLOT_LABEL[String(slot).toLowerCase()] || String(slot) : '');

/** Which tab a visit belongs to: a scheduled visit whose day has gone is "past", not upcoming. */
export const TAB_OF = {sch: 'sch', done: 'past', past: 'past', cx: 'cx'};

const titleCase = s =>
  String(s)
    .toLowerCase()
    .replace(/\b[a-z]/g, c => c.toUpperCase());

const fmtDate = d => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const fmtTime = d => {
  const h = d.getHours();
  return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

/** "today" | "tomorrow" | "5 days" for an upcoming visit, else ''. */
export function inDaysLabel(when, now = new Date()) {
  if (!when) {
    return '';
  }
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const b = new Date(when.getFullYear(), when.getMonth(), when.getDate());
  const n = Math.round((b - a) / DAY);
  if (n < 0) {
    return '';
  }
  return n === 0 ? 'today' : n === 1 ? 'tomorrow' : `${n} days`;
}

/**
 * One API row → card model. `exact`: the row is from /users/me/site-visits, so
 * its status is used as given, except that a scheduled visit with isPast true
 * (or, when isPast is null, a day that has gone by) is past; old rows (exact
 * false) treat a scheduled visit whose day has gone as past.
 */
export function toVisit(v, i, now = new Date(), exact = false) {
  const p = v?.propertyDetails || {};
  const when = parseVisitTime(v?.visitAt) || parseVisitTime(v?.time) || parseVisitTime(v?.date);
  const named = EXACT[String(v?.status || '').trim().toLowerCase()];
  const status = exact && named ? named : visitState(v?.status);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // isPast (GET /users/me/site-visits, 7 Dec 2026): true once visitAt has gone
  // by, null on older rows with no exact time. The backend leaves status at
  // Scheduled (it can't know the visit happened), so a scheduled visit with
  // isPast true is shown as Past. When isPast is null / missing (older rows),
  // the app decides from the date instead: a day that has gone by is past
  // (owner's rule, 7 Dec 2026). isPast false always wins.
  const byDate = !!when && when < today;
  const gone = exact ? v?.isPast === true || (v?.isPast == null && byDate) : byDate;
  const state = status === 'sch' && gone ? 'past' : status;
  const id = exact && typeof v?.id === 'string' && v.id ? v.id : null;
  const slot = slotLabel(v?.slot);
  const raw = String(v?.status || '').trim();
  // A raw status we don't recognise keeps its own wording (e.g. "Pending").
  const known = /^(scheduled|visited|completed|cancell?ed)$/i.test(raw);
  return {
    key: id || v?._id || `${p._id || p.name || v?.propertyName || 'visit'}-${i}`,
    id,
    state,
    tab: TAB_OF[state],
    label: raw && !known && state === 'sch' ? titleCase(raw) : LABEL[state],
    name: v?.propertyName || p.name || 'Property',
    image: v?.propertyImage || p.image?.Image1 || null,
    propertyId: v?.propertyId || p._id || null,
    property: p,
    date: when ? fmtDate(when) : String(v?.time || v?.date || ''),
    // The chosen slot when the row has one, else the clock time read from the date.
    time: slot || (when ? fmtTime(when) : ''),
    when,
    inDays: state === 'sch' ? inDaysLabel(when, now) : '',
    // Only the Cancel action is offered (product decision), and only on a scheduled visit with an id.
    canCancel: !!id && state === 'sch',
    lat: Number(p.Latitude ?? p.latitude),
    lng: Number(p.Longitude ?? p.longitude),
  };
}

/** Newest first; visits without a readable date keep their API order at the end. */
export function visitsOf(list, now = new Date(), exact = false) {
  const rows = (Array.isArray(list) ? list : []).filter(v => v && typeof v === 'object').map((v, i) => toVisit(v, i, now, exact));
  return rows
    .map((r, i) => ({r, i}))
    .sort((a, b) => {
      if (a.r.when && b.r.when) {
        return b.r.when - a.r.when;
      }
      if (a.r.when || b.r.when) {
        return a.r.when ? -1 : 1;
      }
      return a.i - b.i;
    })
    .map(x => x.r);
}

export const countsOf = visits => ({
  sch: visits.filter(v => v.tab === 'sch').length,
  past: visits.filter(v => v.tab === 'past').length,
  cx: visits.filter(v => v.tab === 'cx').length,
});

/** Maps link for Directions: coordinates when the property has them, else a search on its name and location. */
export function directionsUrl(v) {
  if (Number.isFinite(v?.lat) && Number.isFinite(v?.lng) && (v.lat || v.lng)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${v.lat},${v.lng}`;
  }
  const q = [v?.name, v?.property?.location].filter(Boolean).join(', ');
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : null;
}

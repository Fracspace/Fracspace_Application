// Complimentary stay request rules. No React here.
//
// Same request as the old Screen/Enquire.js (bookYourFreeStays), now sent to
// POST /users/me/stay-requests (token, no email): propertyName, check-in / check-out as the device locale string,
// numberOfGuests as a string, bookingFor "me"; plus propertyId and ISO
// checkIn / checkOut (tracker row 23). Product decision (3 Dec 2026): no night or guest
// caps (the old form had none), legacy fee notice and confirmation wording.

const DAY = 24 * 60 * 60 * 1000;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const same = (a, b) => !!a && !!b && a.getTime() === b.getTime();

export const monthLabel = (y, m) => `${MONTHS[m]} ${y}`;

/** "Fri, 12 Dec" (the board's check-in / check-out format). */
export const shortDate = d => (d ? `${WD[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}` : 'Select');

export const nightsBetween = (cin, cout) => (cin && cout ? Math.round((startOfDay(cout) - startOfDay(cin)) / DAY) : 0);

export const nightsLabel = n => (n ? `${n} ${n === 1 ? 'night' : 'nights'}` : '—');
export const guestsLabel = g => `${g} ${g === 1 ? 'guest' : 'guests'}`;

/** Is `dt` too far after check-in for a stay of at most `max` nights? (max null: no limit) */
const tooLong = (cin, dt, max) => max != null && !!cin && nightsBetween(cin, dt) > max;

/**
 * A tap on day `dt`: starts a new range unless a check-in is set, no check-out
 * yet, and `dt` is after it. Past days are ignored, and so is a check-out more
 * than `max` nights after check-in.
 */
export function pickDay({cin, cout}, dt, today = startOfDay(new Date()), max = null) {
  if (dt < today) {
    return {cin, cout};
  }
  if (!cin || cout || dt <= cin) {
    return {cin: dt, cout: null};
  }
  if (tooLong(cin, dt, max)) {
    return {cin, cout};
  }
  return {cin, cout: dt};
}

/**
 * Cells for a month: leading blanks, then each day with its state. `blocked`:
 * while choosing a check-out, a day more than `max` nights after check-in.
 * → [{key, day, date, past, blocked, start, end, inRange}]
 */
export function monthCells(y, m, {cin, cout} = {}, today = startOfDay(new Date()), max = null) {
  const first = new Date(y, m, 1);
  const n = new Date(y, m + 1, 0).getDate();
  const cells = [];
  for (let k = 0; k < first.getDay(); k++) {
    cells.push({key: `b${k}`, day: null});
  }
  for (let d = 1; d <= n; d++) {
    const date = new Date(y, m, d);
    cells.push({
      key: `d${d}`,
      day: d,
      date,
      past: date < today,
      blocked: !cout && tooLong(cin, date, max),
      start: same(date, cin),
      end: same(date, cout),
      inRange: !!(cin && cout && date > cin && date < cout),
    });
  }
  return cells;
}

/** Can the calendar go back to (y, m)? Not before the current month. */
export const canGoBack = (y, m, today = new Date()) => y > today.getFullYear() || (y === today.getFullYear() && m > today.getMonth());

/** Dates are sent at noon so a day never slips across midnight in the locale string. */
const atNoon = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0);

/** The old Enquire payload plus propertyId (left out when unknown) and ISO checkIn / checkOut. */
export function stayPayload({propertyId, propertyName, cin, cout, guests}) {
  return {
    propertyName,
    checkInDate: atNoon(cin).toLocaleString(),
    checkOutDate: atNoon(cout).toLocaleString(),
    numberOfGuests: String(guests),
    bookingFor: 'me',
    ...(propertyId ? {propertyId} : {}),
    checkIn: atNoon(cin).toISOString(),
    checkOut: atNoon(cout).toISOString(),
  };
}

// ---- Your requests: GET /users/me/stay-requests → {requests: [...]} ----
// Item fields as the backend spec names them (id, propertyId, propertyName,
// checkIn, checkOut, guests, status, requestedAt); status is pending or
// confirmed. Anything missing is left out of the card.

const STAY_STATUS = {pending: 'Pending', confirmed: 'Confirmed'};

const isoDay = v => {
  if (typeof v !== 'string' || !v) {
    return null;
  }
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** → [{key, name, dates, nights, guests, status, state}], newest check-in first. */
export function stayRequestsOf(data) {
  const list = Array.isArray(data?.requests) ? data.requests : [];
  return list
    .filter(r => r && typeof r === 'object')
    .map((r, i) => {
      const cin = isoDay(r.checkIn);
      const cout = isoDay(r.checkOut);
      const g = Number(r.guests);
      const st = String(r.status || '').toLowerCase();
      return {
        key: r.id || r._id || `stay-${i}`,
        name: r.propertyName || null,
        dates: cin && cout ? `${shortDate(cin)} → ${shortDate(cout)}` : cin ? shortDate(cin) : null,
        nights: cin && cout && nightsBetween(cin, cout) > 0 ? nightsLabel(nightsBetween(cin, cout)) : null,
        guests: Number.isFinite(g) && g > 0 ? guestsLabel(g) : null,
        status: STAY_STATUS[st] || (st ? st.charAt(0).toUpperCase() + st.slice(1).replace(/[_-]+/g, ' ') : null),
        state: STAY_STATUS[st] ? st : null,
        at: cin ? cin.getTime() : null,
      };
    })
    .map((r, i) => ({r, i}))
    .sort((a, b) => (a.r.at != null && b.r.at != null ? b.r.at - a.r.at : a.r.at != null ? -1 : b.r.at != null ? 1 : a.i - b.i))
    .map(x => x.r);
}

// ---- Rooms: 2 guests per room; each room-night uses one complimentary night ----

export const GUESTS_PER_ROOM = 2;
export const roomsFor = guests => Math.max(1, Math.ceil(guests / GUESTS_PER_ROOM));
export const roomsLabel = r => `${r} ${r === 1 ? 'room' : 'rooms'}`;
/** Complimentary nights a stay uses: nights × rooms (4 guests, 3 nights → 6). */
export const nightsUsed = (nights, guests) => nights * roomsFor(guests);

/** Longest stay (nights) the nights left allow for `guests`; null: no limit. */
export const maxStayNights = (left, guests) => (left == null ? null : Math.floor(left / roomsFor(guests)));

/** Most guests the nights left allow for a stay of `nights` (at least 1 night); null: no limit. */
export const maxGuestsFor = (left, nights) => (left == null ? null : Math.floor(left / Math.max(1, nights)) * GUESTS_PER_ROOM);

/** `max`: the property's nights left (null: no limit), spent as nights × rooms. */
export const canSubmit = ({property, cin, cout, guests, max = null}) => {
  const n = nightsBetween(cin, cout);
  return !!property && n > 0 && (max == null || nightsUsed(n, guests) <= max) && guests >= 1;
};

// ---- Who sees complimentary stays: GET /users/me/stay-allowance (guide, 29 Dec 2026) ----
// The server decides (stays promised with a purchase can be at any Fracspace
// property), not PropertyStatus 100.

const text = v => (typeof v === 'string' && v.trim() ? v.trim() : null);
export const STAY_WHY = ['owned', 'any'];

const nights = v => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null);

/**
 * Nights a property can still be booked for: its `perProperty` entry, else
 * the account's `nightsAvailable`, capped by `maxNights`. null: no limit sent.
 */
function nightsLeftOf(d, propertyId) {
  const per = Array.isArray(d?.perProperty) ? d.perProperty.find(x => x && x.propertyId === propertyId) : null;
  const left = per ? nights(per.nightsAvailable) : nights(d?.nightsAvailable);
  const cap = nights(d?.maxNights);
  return left == null ? cap : cap == null ? left : Math.min(left, cap);
}

/**
 * The answer's `data` → {show, canRequest, message, properties[{id,
 * propertyId, name, city, image, why, nightsLeft}], nightsAvailable}. show false → no card;
 * canRequest false → the card with the message and no list.
 */
export function stayAllowanceOf(d) {
  const properties = (Array.isArray(d?.properties) ? d.properties : [])
    .filter(p => p && text(p.propertyId) && text(p.name))
    .map(p => ({
      id: text(p.propertyId),
      propertyId: text(p.propertyId),
      name: text(p.name),
      city: text(p.location) || '',
      image: text(p.image),
      why: STAY_WHY.includes(p.why) ? p.why : null,
      nightsLeft: nightsLeftOf(d, text(p.propertyId)),
    }))
    .filter((p, i, all) => all.findIndex(q => q.id === p.id) === i);
  const show = d?.show === true;
  const canRequest = show && d?.canRequest === true;
  return {
    show,
    canRequest,
    message: show && !canRequest ? text(d?.message) : null,
    properties: canRequest ? properties : [],
    nightsAvailable: canRequest ? nights(d?.nightsAvailable) : null, // the Profile card's "7 nights available"
  };
}

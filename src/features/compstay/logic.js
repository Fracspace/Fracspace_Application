// Complimentary stay request rules. No React here.
//
// Same request as the old Screen/Enquire.js (POST stay booking): propertyName,
// email, check-in / check-out as the device locale string, numberOfGuests as a
// string, bookingFor "me". Product decision (3 Dec 2026): no night or guest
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

/**
 * A tap on day `dt`: starts a new range unless a check-in is set, no check-out
 * yet, and `dt` is after it. Past days are ignored.
 */
export function pickDay({cin, cout}, dt, today = startOfDay(new Date())) {
  if (dt < today) {
    return {cin, cout};
  }
  if (!cin || cout || dt <= cin) {
    return {cin: dt, cout: null};
  }
  return {cin, cout: dt};
}

/**
 * Cells for a month: leading blanks, then each day with its state.
 * → [{key, day, date, past, start, end, inRange}]
 */
export function monthCells(y, m, {cin, cout} = {}, today = startOfDay(new Date())) {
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

/** The old Enquire payload. */
export function stayPayload({propertyName, email, cin, cout, guests}) {
  return {
    propertyName,
    email,
    checkInDate: atNoon(cin).toLocaleString(),
    checkOutDate: atNoon(cout).toLocaleString(),
    numberOfGuests: String(guests),
    bookingFor: 'me',
  };
}

export const canSubmit = ({property, cin, cout, guests}) => !!property && nightsBetween(cin, cout) > 0 && guests >= 1;

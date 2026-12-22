// The guest's trip on Stay Detail: dates and guests chosen before Reserve, the
// hold they turn into, and the Reserve bar's state. Kept free of React so the
// rules are unit-tested (__tests__/stayDetailTrip.test.js).
import {day, roomsFor, ymd} from '../api/stays';

const midnight = t => new Date(t.getFullYear(), t.getMonth(), t.getDate());

/**
 * The search's dates when the guest really chose them; otherwise null, and
 * Stay Detail asks for dates. Never a silent default: no dates from the Hub,
 * none for a flexible-month search (`trip.flex`), none once they have passed.
 */
export function initialDates(trip, now = new Date()) {
  if (!trip?.checkIn || !trip?.checkOut || trip.flex) {
    return null;
  }
  const cin = day(trip.checkIn);
  const cout = day(trip.checkOut);
  if (isNaN(cin) || isNaN(cout) || cout <= cin || cin < midnight(now)) {
    return null;
  }
  return {cin, cout};
}

/** The search's guests (at least one adult). */
export const initialParty = trip => ({
  adults: Math.max(1, trip?.adults || 1),
  children: Math.max(0, trip?.children || 0),
});

/** The dates as GET /stays/properties/:id params (prices and sold-out for them). */
export const datesParams = dates => (dates ? {checkIn: ymd(dates.cin), checkOut: ymd(dates.cout)} : undefined);

/**
 * POST /holds input for `suite` on exactly the chosen dates and guests: as
 * many rooms as the guests need, guests capped at what those rooms take
 * (children only where the suite allows them). `want` is what was asked.
 */
export function holdInput({stayId, suite, dates, party}) {
  const want = {a: party.adults, c: suite.maxChildren ? party.children : 0};
  const rooms = roomsFor(want.a, want.c, suite);
  return {
    propertyId: stayId,
    roomTypeId: suite.id,
    cin: dates.cin,
    cout: dates.cout,
    rooms,
    adults: Math.min(want.a, rooms * (suite.maxAdults || 2)),
    children: Math.min(want.c, rooms * (suite.maxChildren || 0)),
  };
}

/** Same nights (both null counts as same): re-applying them keeps the room held. */
export const sameDates = (a, b) =>
  a === b || (!!a && !!b && +a.cin === +b.cin && +a.cout === +b.cout);

/** Same guests: a stepper tap that changes nothing keeps the room held. */
export const sameParty = (a, b) => a.adults === b.adults && a.children === b.children;

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/**
 * The toast when the hold takes fewer guests than chosen (`input` from
 * holdInput), or null when everyone fits. Says so when the suite takes no
 * children at all, instead of quietly leaving them out.
 */
export function capNote({input, party, suite}) {
  const lessA = input.adults < party.adults;
  const lessC = input.children < party.children;
  if (!lessA && !lessC) {
    return null;
  }
  const who =
    count(input.adults, 'adult', 'adults') +
    (input.children ? ` and ${count(input.children, 'child', 'children')}` : '');
  if (lessC && !suite.maxChildren) {
    return `Held for ${who}. This room type doesn't take children`;
  }
  return `Held for ${who}, the most this room type takes`;
}

/**
 * The line under the dates while their prices load or fail, or null: the
 * suites on screen may still show the previous dates' prices.
 */
export function priceNote({dates, repricing, failed}) {
  if (!dates) {
    return null;
  }
  if (failed) {
    return "Couldn't update prices for these dates. Tap Try again.";
  }
  return repricing ? 'Updating prices for these dates…' : null;
}

/**
 * What the Reserve button says instead of "Reserve" while it can't hold a
 * room, or null when it can. `repricing`: the chosen dates' prices are still
 * loading; `failed`: they couldn't be loaded.
 */
export function reservePrompt({dates, suite, repricing, failed}) {
  if (!dates) {
    return 'Choose dates';
  }
  if (failed) {
    return 'Try again';
  }
  if (repricing || !suite) {
    return 'Checking…';
  }
  if (suite.soldOut) {
    return 'Sold out';
  }
  return null;
}

/**
 * Whether the suites on screen are priced for the chosen dates. `shown` is the
 * copy that appeared the moment the dates changed (a cached one can be old),
 * so prices count as fresh only once a newer copy has come from the server.
 * Returns {repricing, failed} for reservePrompt.
 */
export function priceState({dates, data, shown, error, mock}) {
  if (!dates || mock) {
    return {repricing: false, failed: false};
  }
  const fresh = !!data && data !== shown;
  return {repricing: !fresh && !error, failed: !fresh && !!error};
}

/**
 * Numbers Reserve attempts so a hold that answers late, after the guest has
 * changed the suite, dates or guests or left the page, is recognised as stale
 * (and given back) instead of being shown as the room held.
 */
export function reserveAttempts() {
  let n = 0;
  let alive = true;
  return {
    next: () => ++n,
    cancel: () => {
      n += 1;
    },
    start: () => {
      alive = true;
    },
    stop: () => {
      alive = false;
    },
    isCurrent: id => alive && id === n,
  };
}

export const initialBooking = (trip, now) => ({
  dates: initialDates(trip, now),
  party: initialParty(trip),
  phase: 'idle', // idle | loading | done (a room is held)
  sheet: false, // the "Room held" sheet
});

/**
 * Stay Detail's booking state. Changing dates, guests or the suite drops back
 * to Reserve (the screen releases any hold); coming back from Review Booking
 * (which released the hold) does too, but keeps the chosen dates and guests.
 */
export function bookingReducer(s, a) {
  switch (a.type) {
    case 'dates':
      return {...s, dates: a.dates, phase: 'idle', sheet: false};
    case 'party':
      return {...s, party: a.party, phase: 'idle', sheet: false};
    case 'suite':
    case 'returned':
      return {...s, phase: 'idle', sheet: false};
    case 'loading':
      return {...s, phase: 'loading'};
    case 'held':
      return {...s, phase: 'done', sheet: true};
    case 'failed':
      return {...s, phase: 'idle'};
    case 'sheet':
      return {...s, sheet: a.open};
    default:
      return s;
  }
}

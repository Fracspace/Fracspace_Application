// Stay Detail: dates and guests are chosen before Reserve, and the hold uses
// exactly them (Screen/Version2_O/SpecialSection/StayDetail/trip.js).
import {
  bookingReducer,
  capNote,
  datesParams,
  holdInput,
  initialBooking,
  initialDates,
  initialParty,
  priceNote,
  priceState,
  reserveAttempts,
  reservePrompt,
  sameDates,
  sameParty,
} from '../Screen/Version2_O/SpecialSection/StayDetail/trip';

// trip.js uses the real day / ymd / roomsFor from api/stays; its network and
// storage pieces aren't needed here.
jest.mock('../Screen/Version2_O/SpecialSection/api/client', () => ({request: jest.fn(), USE_MOCK: {}}));
jest.mock('../Screen/Version2_O/SpecialSection/api/openBookings', () => ({forget: jest.fn(), remember: jest.fn()}));
jest.mock('../Screen/Version2_O/SpecialSection/api/useQuery', () => ({useQuery: jest.fn()}));

const NOW = new Date(2026, 11, 22, 15, 30); // 22 Dec 2026, afternoon
const suite = {id: 'rt1', maxAdults: 2, maxChildren: 1, soldOut: false};

describe('initial dates', () => {
  it('has no dates without a search (Hub rails pass no trip)', () => {
    expect(initialDates(undefined, NOW)).toBeNull();
    expect(initialBooking(undefined, NOW).dates).toBeNull();
  });

  it('has no dates when the search had guests only', () => {
    expect(initialDates({adults: 2, children: 0}, NOW)).toBeNull();
  });

  it('never defaults to tomorrow: past or broken search dates give no dates', () => {
    expect(initialDates({checkIn: '2026-12-20', checkOut: '2026-12-21'}, NOW)).toBeNull();
    expect(initialDates({checkIn: '2026-12-25', checkOut: '2026-12-25'}, NOW)).toBeNull();
    expect(initialDates({checkIn: 'soon', checkOut: 'later'}, NOW)).toBeNull();
  });

  it('ignores a flexible-month search (its dates are a guess)', () => {
    expect(initialDates({checkIn: '2027-01-01', checkOut: '2027-01-03', flex: true}, NOW)).toBeNull();
  });

  it('pre-fills the search dates when they are real, today included', () => {
    expect(initialDates({checkIn: '2026-12-24', checkOut: '2026-12-26'}, NOW)).toEqual({
      cin: new Date(2026, 11, 24),
      cout: new Date(2026, 11, 26),
    });
    expect(initialDates({checkIn: '2026-12-22', checkOut: '2026-12-23'}, NOW).cin).toEqual(new Date(2026, 11, 22));
  });

  it('pre-fills the search guests, at least one adult', () => {
    expect(initialParty({adults: 3, children: 2})).toEqual({adults: 3, children: 2});
    expect(initialParty(undefined)).toEqual({adults: 1, children: 0});
    expect(initialBooking({adults: 2, children: 1}, NOW).party).toEqual({adults: 2, children: 1});
  });

  it('asks GET /properties for the chosen dates only', () => {
    expect(datesParams(null)).toBeUndefined();
    expect(datesParams({cin: new Date(2026, 11, 24), cout: new Date(2026, 11, 26)})).toEqual({
      checkIn: '2026-12-24',
      checkOut: '2026-12-26',
    });
  });
});

describe('Reserve', () => {
  const dates = {cin: new Date(2026, 11, 24), cout: new Date(2026, 11, 26)};

  it('asks for dates until there are some', () => {
    expect(reservePrompt({dates: null, suite})).toBe('Choose dates');
  });

  it('waits while the chosen dates are priced, and offers a retry if that fails', () => {
    expect(reservePrompt({dates, suite, repricing: true})).toBe('Checking…');
    expect(reservePrompt({dates, suite, repricing: true, failed: true})).toBe('Try again');
  });

  it('is blocked for a suite sold out on those dates', () => {
    expect(reservePrompt({dates, suite: {...suite, soldOut: true}})).toBe('Sold out');
  });

  it('can hold once there are dates and a suite with rooms', () => {
    expect(reservePrompt({dates, suite})).toBeNull();
  });
});

describe('hold body', () => {
  const dates = {cin: new Date(2027, 0, 9), cout: new Date(2027, 0, 12)};

  it('uses exactly the chosen dates and guests', () => {
    expect(holdInput({stayId: 'p1', suite, dates, party: {adults: 2, children: 1}})).toEqual({
      propertyId: 'p1',
      roomTypeId: 'rt1',
      cin: dates.cin,
      cout: dates.cout,
      rooms: 1,
      adults: 2,
      children: 1,
    });
  });

  it('takes as many rooms as the guests need (roomsFor)', () => {
    const h = holdInput({stayId: 'p1', suite, dates, party: {adults: 5, children: 0}});
    expect(h.rooms).toBe(3);
    expect(h.adults).toBe(5);
  });

  it('holds no children in a suite that takes none', () => {
    const h = holdInput({stayId: 'p1', suite: {...suite, maxChildren: 0}, dates, party: {adults: 2, children: 2}});
    expect(h.children).toBe(0);
    expect(h.rooms).toBe(1);
  });
});

describe('booking state', () => {
  const trip = {checkIn: '2026-12-24', checkOut: '2026-12-26', adults: 2, children: 1};
  const run = (s, ...actions) => actions.reduce(bookingReducer, s);

  it('keeps the chosen dates and guests after coming back from Review', () => {
    const chosen = {cin: new Date(2027, 0, 9), cout: new Date(2027, 0, 12)};
    const s = run(
      initialBooking(trip, NOW),
      {type: 'dates', dates: chosen},
      {type: 'party', party: {adults: 3, children: 0}},
      {type: 'loading'},
      {type: 'held'},
      {type: 'returned'},
    );
    expect(s).toEqual({dates: chosen, party: {adults: 3, children: 0}, phase: 'idle', sheet: false});
  });

  it('goes back to Reserve when the dates or guests change after a hold', () => {
    const held = run(initialBooking(trip, NOW), {type: 'loading'}, {type: 'held'});
    expect(held).toMatchObject({phase: 'done', sheet: true});
    const later = {cin: new Date(2027, 1, 1), cout: new Date(2027, 1, 2)};
    expect(bookingReducer(held, {type: 'dates', dates: later})).toMatchObject({dates: later, phase: 'idle', sheet: false});
    expect(bookingReducer(held, {type: 'party', party: {adults: 1, children: 0}})).toMatchObject({phase: 'idle', sheet: false});
  });

  it('a failed hold returns to Reserve with the dates kept', () => {
    const s = run(initialBooking(trip, NOW), {type: 'loading'}, {type: 'failed'});
    expect(s.phase).toBe('idle');
    expect(s.dates).toEqual({cin: new Date(2026, 11, 24), cout: new Date(2026, 11, 26)});
  });
});

describe('prices for the chosen dates', () => {
  const dates = {cin: new Date(2027, 0, 9), cout: new Date(2027, 0, 12)};
  const cached = {suites: []};
  const fetched = {suites: []};

  it('waits while a cached copy is all there is for the new dates', () => {
    expect(priceState({dates, data: cached, shown: cached, error: null})).toEqual({repricing: true, failed: false});
  });

  it('waits while nothing has loaded for the new dates', () => {
    expect(priceState({dates, data: undefined, shown: undefined, error: null})).toEqual({repricing: true, failed: false});
  });

  it('is fresh once the server answers', () => {
    expect(priceState({dates, data: fetched, shown: cached, error: null})).toEqual({repricing: false, failed: false});
    expect(priceState({dates, data: fetched, shown: undefined, error: null}).repricing).toBe(false);
  });

  it('offers a retry when the reload fails, even with a cached copy on screen', () => {
    expect(priceState({dates, data: cached, shown: cached, error: new Error('x')})).toEqual({repricing: false, failed: true});
  });

  it('has nothing to wait for without dates, or with mock data', () => {
    expect(priceState({dates: null, data: cached, shown: cached})).toEqual({repricing: false, failed: false});
    expect(priceState({dates, data: cached, shown: cached, mock: true})).toEqual({repricing: false, failed: false});
  });

  it('makes Reserve say "Checking…" on a cached copy', () => {
    const {repricing, failed} = priceState({dates, data: cached, shown: cached, error: null});
    expect(reservePrompt({dates, suite: {id: 'rt1'}, repricing, failed})).toBe('Checking…');
  });
});

describe('a hold that answers late', () => {
  it('is current while nothing has changed', () => {
    const a = reserveAttempts();
    const id = a.next();
    expect(a.isCurrent(id)).toBe(true);
  });

  it('is stale once the suite, dates or guests change', () => {
    const a = reserveAttempts();
    const id = a.next();
    a.cancel();
    expect(a.isCurrent(id)).toBe(false);
  });

  it('is stale once a newer Reserve starts', () => {
    const a = reserveAttempts();
    const first = a.next();
    const second = a.next();
    expect(a.isCurrent(first)).toBe(false);
    expect(a.isCurrent(second)).toBe(true);
  });

  it('is stale once the guest leaves the page', () => {
    const a = reserveAttempts();
    const id = a.next();
    a.stop();
    expect(a.isCurrent(id)).toBe(false);
  });

  it('works again after a remount (dev StrictMode)', () => {
    const a = reserveAttempts();
    a.stop();
    a.start();
    expect(a.isCurrent(a.next())).toBe(true);
  });
});

describe('re-applying the same trip', () => {
  const a = {cin: new Date(2027, 0, 9), cout: new Date(2027, 0, 12)};

  it('counts the same nights as unchanged, even as new Date objects', () => {
    expect(sameDates(a, {cin: new Date(2027, 0, 9), cout: new Date(2027, 0, 12)})).toBe(true);
    expect(sameDates(null, null)).toBe(true);
  });

  it('counts other nights, or first dates, as a change', () => {
    expect(sameDates(a, {cin: new Date(2027, 0, 9), cout: new Date(2027, 0, 13)})).toBe(false);
    expect(sameDates(a, null)).toBe(false);
    expect(sameDates(null, a)).toBe(false);
  });

  it('counts the same guests as unchanged', () => {
    expect(sameParty({adults: 2, children: 1}, {adults: 2, children: 1})).toBe(true);
    expect(sameParty({adults: 2, children: 1}, {adults: 2, children: 0})).toBe(false);
  });
});

describe('guests the hold leaves out', () => {
  const dates = {cin: new Date(2027, 0, 9), cout: new Date(2027, 0, 12)};
  const note = (s, party) => capNote({input: holdInput({stayId: 'p1', suite: s, dates, party}), party, suite: s});

  it('says nothing when everyone fits', () => {
    expect(note(suite, {adults: 2, children: 1})).toBeNull();
  });

  it('says so when the room type takes no children', () => {
    expect(note({...suite, maxChildren: 0}, {adults: 2, children: 2})).toBe(
      "Held for 2 adults. This room type doesn't take children",
    );
  });

  it('names adults and children when the rooms are full', () => {
    expect(note(suite, {adults: 9, children: 1})).toBe('Held for 8 adults and 1 child, the most this room type takes');
  });
});

describe('the line while prices load', () => {
  const dates = {cin: new Date(2027, 0, 9), cout: new Date(2027, 0, 12)};

  it('says the prices are updating, or that they failed', () => {
    expect(priceNote({dates, repricing: true})).toBe('Updating prices for these dates…');
    expect(priceNote({dates, repricing: false, failed: true})).toMatch(/Try again/);
  });

  it('is gone once prices are fresh, or without dates', () => {
    expect(priceNote({dates, repricing: false, failed: false})).toBeNull();
    expect(priceNote({dates: null, repricing: true})).toBeNull();
  });
});

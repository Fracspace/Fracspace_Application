import {canGoBack, canSubmit, monthCells, nightsBetween, pickDay, shortDate, stayPayload} from '../src/features/compstay/logic';

const today = new Date(2026, 11, 3);
const d = n => new Date(2026, 11, n);

describe('complimentary stay logic', () => {
  it('picks a range: start, end, restart', () => {
    let r = {cin: null, cout: null};
    r = pickDay(r, d(10), today);
    expect(r).toEqual({cin: d(10), cout: null});
    r = pickDay(r, d(14), today);
    expect(r).toEqual({cin: d(10), cout: d(14)});
    r = pickDay(r, d(20), today); // a full range → new check-in
    expect(r).toEqual({cin: d(20), cout: null});
    r = pickDay(r, d(18), today); // earlier than check-in → new check-in
    expect(r).toEqual({cin: d(18), cout: null});
    expect(pickDay(r, d(1), today)).toEqual(r); // past ignored
    expect(pickDay({cin: null, cout: null}, d(1), today)).toEqual({cin: null, cout: null});
  });

  it('no night cap (product decision): a 12-night range is fine', () => {
    const r = pickDay(pickDay({cin: null, cout: null}, d(4), today), d(16), today);
    expect(nightsBetween(r.cin, r.cout)).toBe(12);
  });

  it('month grid marks blanks, past, range', () => {
    const cells = monthCells(2026, 11, {cin: d(10), cout: d(13)}, today);
    expect(cells.filter(c => !c.day)).toHaveLength(2); // 1 Dec 2026 is a Tuesday
    const at = n => cells.find(c => c.day === n);
    expect(at(2).past).toBe(true);
    expect(at(3).past).toBe(false);
    expect([at(10).start, at(11).inRange, at(12).inRange, at(13).end, at(13).inRange]).toEqual([true, true, true, true, false]);
  });

  it('cannot page before this month', () => {
    expect(canGoBack(2026, 11, today)).toBe(false);
    expect(canGoBack(2027, 0, today)).toBe(true);
  });

  it('labels', () => {
    expect(shortDate(d(12))).toBe('Sat, 12 Dec');
    expect(shortDate(null)).toBe('Select');
  });

  it('sends the old Enquire payload, without email, plus ISO checkIn / checkOut (no propertyId when unknown)', () => {
    const p = stayPayload({propertyName: 'Dreamscape', email: 'a@b.c', cin: d(10), cout: d(12), guests: 3});
    expect(p).toEqual({
      propertyName: 'Dreamscape',
      checkInDate: new Date(2026, 11, 10, 12).toLocaleString(),
      checkOutDate: new Date(2026, 11, 12, 12).toLocaleString(),
      numberOfGuests: '3',
      bookingFor: 'me',
      checkIn: new Date(2026, 11, 10, 12).toISOString(),
      checkOut: new Date(2026, 11, 12, 12).toISOString(),
    });
  });

  it('adds propertyId when the property has one', () => {
    expect(stayPayload({propertyId: 'p1', propertyName: 'X', email: 'a@b.c', cin: d(10), cout: d(11), guests: 1}).propertyId).toBe('p1');
  });

  it('submit needs a property and at least one night', () => {
    expect(canSubmit({property: {}, cin: d(10), cout: d(11), guests: 1})).toBe(true);
    expect(canSubmit({property: {}, cin: d(10), cout: null, guests: 1})).toBe(false);
    expect(canSubmit({property: null, cin: d(10), cout: d(11), guests: 1})).toBe(false);
  });
});

describe('stay-allowance: who sees complimentary stays (guide, 29 Dec)', () => {
  const {stayAllowanceOf} = require('../src/features/compstay/logic');
  const ANSWER = {
    nightsAvailable: 7,
    show: true,
    canRequest: true,
    message: null,
    properties: [
      {propertyId: 'a', name: 'FRACSPACE AVTARA VIDA-I', location: 'Goa', image: 'https://img.example/1.jpg', why: 'any'},
      {propertyId: 'a', name: 'FRACSPACE AVTARA VIDA-I', location: 'Goa', why: 'any'},
      {propertyId: 'b', name: 'Hilltop', why: 'new_reason'},
      {name: 'No id'},
    ],
  };
  test('the list as sent, one per property', () => {
    expect(stayAllowanceOf(ANSWER)).toEqual({
      show: true,
      canRequest: true,
      message: null,
      properties: [
        {id: 'a', propertyId: 'a', name: 'FRACSPACE AVTARA VIDA-I', city: 'Goa', image: 'https://img.example/1.jpg', why: 'any'},
        {id: 'b', propertyId: 'b', name: 'Hilltop', city: '', image: null, why: null},
      ],
    });
  });
  test('card with the message and no list while a request is not possible', () => {
    expect(stayAllowanceOf({...ANSWER, canRequest: false, message: 'Available once your purchase is complete.'})).toEqual({
      show: true,
      canRequest: false,
      message: 'Available once your purchase is complete.',
      properties: [],
    });
  });
  test('no card when show is false or missing', () => {
    expect(stayAllowanceOf({...ANSWER, show: false}).show).toBe(false);
    expect(stayAllowanceOf({...ANSWER, show: false}).canRequest).toBe(false);
    expect(stayAllowanceOf(undefined)).toEqual({show: false, canRequest: false, message: null, properties: []});
  });
});

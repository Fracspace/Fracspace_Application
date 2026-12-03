import {countsOf, directionsUrl, inDaysLabel, parseVisitTime, toVisit, visitState, visitsOf} from '../src/features/visits/logic';

describe('site visit logic', () => {
  it('parses the locale strings phones sent when booking (day-first, as on apitest)', () => {
    expect(parseVisitTime('24/2/2026, 3:08:21\u202fPM')).toEqual(new Date(2026, 1, 24, 15, 8));
    expect(parseVisitTime('6/8/2025, 4:15:10\u202fPM')).toEqual(new Date(2025, 7, 6, 16, 15));
    expect(parseVisitTime('5/12/2026, 12:30:00 am')).toEqual(new Date(2026, 11, 5, 0, 30));
    expect(parseVisitTime('5/12/2026 17:00')).toEqual(new Date(2026, 11, 5, 17, 0));
    expect(parseVisitTime('2/24/2026, 3:08 PM')).toEqual(new Date(2026, 1, 24, 15, 8)); // only month-first fits
    expect(parseVisitTime('31/2/2026')).toBeNull();
    expect(parseVisitTime('2026-02-03T10:54:00.000Z')).toEqual(new Date('2026-02-03T10:54:00.000Z'));
    expect(parseVisitTime('whenever')).toBeNull();
    expect(parseVisitTime('')).toBeNull();
  });

  it('maps statuses (old screen: "Visited" was the done state)', () => {
    expect(visitState('Visited')).toBe('done');
    expect(visitState('Completed')).toBe('done');
    expect(visitState('Not Visited')).toBe('cx');
    expect(visitState('Cancelled')).toBe('cx');
    expect(visitState('Pending')).toBe('sch');
    expect(visitState(undefined)).toBe('sch');
  });

  it('days to go', () => {
    const now = new Date(2026, 11, 3, 18, 0);
    expect(inDaysLabel(new Date(2026, 11, 3, 10), now)).toBe('today');
    expect(inDaysLabel(new Date(2026, 11, 4, 10), now)).toBe('tomorrow');
    expect(inDaysLabel(new Date(2026, 11, 10, 10), now)).toBe('7 days');
    expect(inDaysLabel(new Date(2026, 11, 1), now)).toBe('');
    expect(inDaysLabel(null, now)).toBe('');
  });

  it('card model keeps an unknown status label and unreadable times as given', () => {
    const now = new Date(2026, 11, 3);
    const v = toVisit({status: 'pending', time: '9/12/2026, 10:00:00 AM', propertyDetails: {_id: 'p1', name: 'Dreamscape', image: {Image1: 'img'}}}, 0, now);
    expect(v).toMatchObject({state: 'sch', label: 'Pending', name: 'Dreamscape', propertyId: 'p1', image: 'img', date: '9 Dec 2026', time: '10:00 AM', inDays: '6 days'});
    const w = toVisit({status: 'Visited', time: 'sometime'}, 1, now);
    expect(w).toMatchObject({state: 'done', tab: 'past', label: 'Completed', date: 'sometime', time: '', inDays: '', propertyId: null});
  });

  it('a "Scheduled" visit whose day has gone is past, not upcoming', () => {
    const now = new Date(2026, 11, 3, 15);
    expect(toVisit({status: 'Scheduled', time: '6/8/2025, 4:15:10 PM'}, 0, now)).toMatchObject({state: 'past', tab: 'past', label: 'Past', inDays: ''});
    expect(toVisit({status: 'Scheduled', time: '3/12/2026, 10:00:00 AM'}, 0, now)).toMatchObject({state: 'sch', tab: 'sch', inDays: 'today'});
  });

  it('newest first, undated last, and counts', () => {
    const now = new Date(2026, 11, 3);
    const list = visitsOf(
      [
        {status: 'Visited', time: '6/8/2025, 4:15:00 PM', propertyDetails: {name: 'A'}},
        {status: 'Cancelled', time: '??', propertyDetails: {name: 'B'}},
        {status: 'Scheduled', time: '14/12/2026, 11:00:00 AM', propertyDetails: {name: 'C'}},
        {status: 'Scheduled', time: '24/2/2026, 3:08:21 PM', propertyDetails: {name: 'D'}},
      ],
      now,
    );
    expect(list.map(v => v.name)).toEqual(['C', 'D', 'A', 'B']);
    expect(countsOf(list)).toEqual({sch: 1, past: 2, cx: 1});
    expect(visitsOf(null)).toEqual([]);
  });

  it('directions use coordinates, else a search', () => {
    expect(directionsUrl({lat: 17.4, lng: 78.4, name: 'X'})).toBe('https://www.google.com/maps/dir/?api=1&destination=17.4,78.4');
    expect(directionsUrl({lat: NaN, lng: NaN, name: 'Dreamscape', property: {location: 'Hyderabad'}})).toBe(
      'https://www.google.com/maps/search/?api=1&query=Dreamscape%2C%20Hyderabad',
    );
    expect(directionsUrl({lat: NaN, lng: NaN})).toBeNull();
  });
});

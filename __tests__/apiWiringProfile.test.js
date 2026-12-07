// API wiring 3: Privacy & data, Profile edit, KYC bank line, Site visits,
// Complimentary stays. Sample payloads follow the live apitest shapes seen on
// 4 Dec 2026; the empty lists there (privacy and stay requests) use the
// backend spec's item names.
// kyc/logic reads the KYC store, which pulls in the API client: stub both.
jest.mock('../src/features/kyc/store', () => ({isDone: () => false, isStepLocked: () => false}));

import {
  DEFAULT_PREFS,
  marketingPrefsOf,
  privacyRequestsOf,
  profileDraftOf,
  profileUpdateBody,
  requestBadge,
  responseLine,
  statusLabel,
} from '../src/features/profile/logic';
import {bankDetailLines, bankDetails, dayLabel} from '../src/features/kyc/logic';
import {countsOf, slotLabel, toVisit, visitsOf} from '../src/features/visits/logic';
import {stayRequestsOf} from '../src/features/compstay/logic';

describe('marketing preferences', () => {
  it('reads the four switches from the live answer', () => {
    expect(marketingPrefsOf({sms: true, whatsapp: false, email: true, offers: false, updatedAt: null})).toEqual({
      sms: true,
      whatsapp: false,
      email: true,
      offers: false,
    });
  });

  it('keeps the fallback for missing or non-boolean keys', () => {
    expect(marketingPrefsOf({sms: false, email: 'yes'})).toEqual({...DEFAULT_PREFS, sms: false});
    expect(marketingPrefsOf(null)).toEqual(DEFAULT_PREFS);
    expect(marketingPrefsOf({}, {sms: false, whatsapp: false, email: true, offers: true})).toEqual({sms: false, whatsapp: false, email: true, offers: true});
  });
});

describe('privacy requests', () => {
  it('reads the live empty answer: no requests, no response time', () => {
    expect(privacyRequestsOf({requests: [], responseDays: null})).toEqual({requests: [], responseDays: null});
  });

  it('maps ticket, type and status', () => {
    const h = privacyRequestsOf({
      requests: [
        {ticket: 'PRV-2026-000002', type: 'complaint', status: 'in_progress'},
        {ticket: 'PRV-2026-000001', type: 'export', status: 'closed'},
      ],
      responseDays: 30,
    });
    expect(h.responseDays).toBe(30);
    expect(h.requests).toEqual([
      {key: 'PRV-2026-000002', ticket: 'PRV-2026-000002', type: 'complaint', typeLabel: 'Complaint', status: 'In progress'},
      {key: 'PRV-2026-000001', ticket: 'PRV-2026-000001', type: 'export', typeLabel: 'Data request', status: 'Closed'},
    ]);
  });

  it('copes with missing fields and junk', () => {
    const h = privacyRequestsOf({requests: [null, 'x', {type: 'deletion'}, {ticket: '  ', status: null}]});
    expect(h.responseDays).toBeNull();
    expect(h.requests).toEqual([
      {key: 'req-0', ticket: null, type: 'deletion', typeLabel: 'Deletion', status: null},
      {key: 'req-1', ticket: null, type: null, typeLabel: 'Request', status: null},
    ]);
    expect(privacyRequestsOf(undefined)).toEqual({requests: [], responseDays: null});
  });

  it('only a positive number of days is a response time', () => {
    expect(privacyRequestsOf({requests: [], responseDays: 0}).responseDays).toBeNull();
    expect(privacyRequestsOf({requests: [], responseDays: 'soon'}).responseDays).toBeNull();
    expect(privacyRequestsOf({requests: [], responseDays: '15'}).responseDays).toBe(15);
  });

  it('promises no number of days while responseDays is null', () => {
    expect(responseLine(null)).toBeNull();
    expect(responseLine(1)).toBe('We’ll respond within 1 day.');
    expect(responseLine(30)).toBe('We’ll respond within 30 days.');
  });

  it('row badge: newest request of that type, its status before its ticket', () => {
    const {requests} = privacyRequestsOf({requests: [{ticket: 'PRV-2', type: 'export'}, {ticket: 'PRV-1', type: 'export', status: 'closed'}]});
    expect(requestBadge(requests, 'export')).toBe('PRV-2');
    expect(requestBadge(requests, 'complaint')).toBeUndefined();
    expect(requestBadge(undefined, 'export')).toBeUndefined();
  });

  it('status labels', () => {
    expect(statusLabel('RESOLVED')).toBe('Resolved');
    expect(statusLabel(undefined)).toBe('');
  });
});

describe('profile edit', () => {
  const user = {userName: 'Fs App Demo', postalAddress: 'Road No. 12, Banjara Hills', pincode: '500034', phoneNumber: '+919100000000'};

  it('edits name and postal address only', () => {
    expect(profileDraftOf(user)).toEqual({name: 'Fs App Demo', address: 'Road No. 12, Banjara Hills'});
    expect(profileDraftOf({})).toEqual({name: '', address: ''});
    expect(profileDraftOf(null)).toEqual({name: '', address: ''});
  });

  it('sends only what changed, trimmed', () => {
    const before = profileDraftOf(user);
    expect(profileUpdateBody(before, {...before, name: '  Ananya Rao '})).toEqual({userName: 'Ananya Rao'});
    expect(profileUpdateBody(before, {...before, address: 'New address'})).toEqual({postalAddress: 'New address'});
    expect(profileUpdateBody(before, {name: 'A', address: 'B'})).toEqual({userName: 'A', postalAddress: 'B'});
  });

  it('nothing to send when unchanged or the name is empty', () => {
    const before = profileDraftOf(user);
    expect(profileUpdateBody(before, {...before, address: `${before.address}  `})).toBeNull();
    expect(profileUpdateBody(before, {...before, name: '   '})).toBeNull();
    expect(profileUpdateBody(profileDraftOf({}), {name: 'A', address: ''})).toEqual({userName: 'A'});
  });
});

describe('KYC bank line', () => {
  const at = '2026-12-04T06:30:00.000Z';

  it('reads holder name, match and verified day', () => {
    const identity = {bank: {accountMasked: 'XXXXXX4321', bankName: 'YES BANK', holderName: 'ANANYA RAO', nameMatch: true, verifiedAt: at}};
    expect(bankDetails(identity)).toEqual({holderName: 'ANANYA RAO', nameMatch: true, verifiedOn: '4 Dec 2026'});
    expect(bankDetailLines(identity)).toEqual(['Account holder: ANANYA RAO · name matched', 'Verified on 4 Dec 2026']);
  });

  it('nameMatch null says nothing about the name; false says it didn’t match', () => {
    expect(bankDetailLines({bank: {holderName: 'A RAO', nameMatch: null}})).toEqual(['Account holder: A RAO']);
    expect(bankDetailLines({bank: {holderName: 'A RAO', nameMatch: false}})).toEqual(['Account holder: A RAO', 'The name on this account didn’t match']);
    expect(bankDetailLines({bank: {nameMatch: true}})).toEqual(['Name matched']);
  });

  it('live not-started answer (bank null) and missing fields show nothing', () => {
    expect(bankDetails({name: null, aadhaarLast4: null, panMasked: null, bank: null})).toEqual({holderName: null, nameMatch: null, verifiedOn: null});
    expect(bankDetailLines(undefined)).toEqual([]);
    expect(bankDetailLines({bank: {holderName: '  ', nameMatch: 'yes', verifiedAt: 'not a date'}})).toEqual([]);
  });

  it('day labels', () => {
    expect(dayLabel(null)).toBeNull();
    expect(dayLabel('')).toBeNull();
    expect(dayLabel('2026-03-11T05:26:40.000Z')).toBe('11 Mar 2026');
  });
});

describe('site visits from /users/me/site-visits', () => {
  const now = new Date(2026, 11, 4, 9, 0);
  // The live row (apitest, 4 Dec 2026): booked before visitAt existed.
  const live = {
    id: '69b0fd107c49725c9f6031d6',
    propertyId: '663074e88c3bd1839dd17c35',
    propertyName: 'LAKEVIEW BY FRACSPACE CEYLON',
    propertyImage: 'https://cdn.example/image1.jpeg',
    visitAt: null,
    slot: null,
    date: '11/03/2026, 10:51:00',
    time: '11/03/2026, 10:51:00',
    status: 'Scheduled',
    rating: null,
    review: null,
    cancelledAt: null,
    requestedAt: '2026-03-11T05:26:40.000Z',
  };

  it('a Scheduled row whose old date string has gone by is Past when isPast is null (owner\'s rule, 7 Dec 2026)', () => {
    const v = toVisit(live, 0, now, true);
    expect(v).toMatchObject({
      key: live.id,
      id: live.id,
      state: 'past',
      tab: 'past',
      label: 'Past',
      name: 'LAKEVIEW BY FRACSPACE CEYLON',
      image: 'https://cdn.example/image1.jpeg',
      propertyId: '663074e88c3bd1839dd17c35',
      date: '11 Mar 2026',
      time: '10:51 AM',
      inDays: '',
      canCancel: false,
    });
  });

  it('visitAt and slot win over the old strings', () => {
    const v = toVisit({...live, visitAt: new Date(2026, 11, 6, 14).toISOString(), slot: 'afternoon'}, 0, now, true);
    expect(v).toMatchObject({date: '6 Dec 2026', time: 'Afternoon', inDays: '2 days', canCancel: true});
  });

  it('Visited and Cancelled are exact; neither can be cancelled', () => {
    expect(toVisit({...live, status: 'Visited'}, 0, now, true)).toMatchObject({state: 'done', tab: 'past', label: 'Completed', canCancel: false});
    expect(toVisit({...live, status: 'Cancelled', cancelledAt: '2026-12-01T00:00:00Z'}, 0, now, true)).toMatchObject({state: 'cx', tab: 'cx', canCancel: false});
  });

  it('no id → no Cancel; old fallback rows are never cancellable and keep the date guess', () => {
    expect(toVisit({...live, id: null}, 0, now, true).canCancel).toBe(false);
    const old = toVisit({_id: 'x', status: 'Scheduled', time: '6/8/2025, 4:15:10 PM', propertyDetails: {_id: 'p', name: 'Old'}}, 0, now, false);
    expect(old).toMatchObject({state: 'past', canCancel: false, id: null, name: 'Old', propertyId: 'p'});
  });

  it('missing fields fall back quietly', () => {
    const v = toVisit({id: 'v1', status: 'Scheduled'}, 3, now, true);
    expect(v).toMatchObject({name: 'Property', image: null, propertyId: null, date: '', time: '', canCancel: true});
  });

  it('lists the live answer and skips junk', () => {
    const list = visitsOf([live, null, {...live, id: 'v2', status: 'Cancelled', visitAt: new Date(2026, 10, 1, 10).toISOString()}], now, true);
    expect(list.map(v => v.id)).toEqual(['v2', live.id]);
    expect(countsOf(list)).toEqual({sch: 0, past: 1, cx: 1});
    expect(visitsOf(undefined, now, true)).toEqual([]);
  });

  it('slot labels', () => {
    expect(slotLabel('morning')).toBe('Morning');
    expect(slotLabel('EVENING')).toBe('Evening');
    expect(slotLabel('10:00-12:00')).toBe('10:00-12:00');
    expect(slotLabel(null)).toBe('');
  });
});

describe('complimentary stay requests', () => {
  it('live empty answer', () => {
    expect(stayRequestsOf({requests: []})).toEqual([]);
    expect(stayRequestsOf(null)).toEqual([]);
  });

  it('maps a pending and a confirmed request, newest check-in first', () => {
    const list = stayRequestsOf({
      requests: [
        {id: 's1', propertyId: 'p1', propertyName: 'Dreamscape', checkIn: new Date(2026, 11, 10, 12).toISOString(), checkOut: new Date(2026, 11, 12, 12).toISOString(), guests: 2, status: 'pending', requestedAt: '2026-12-04T05:00:00Z'},
        {id: 's2', propertyName: 'Lakeview', checkIn: new Date(2027, 0, 5, 12).toISOString(), checkOut: new Date(2027, 0, 6, 12).toISOString(), guests: 1, status: 'confirmed'},
      ],
    });
    expect(list.map(({at, ...r}) => r)).toEqual([
      {key: 's2', name: 'Lakeview', dates: 'Tue, 5 Jan → Wed, 6 Jan', nights: '1 night', guests: '1 guest', status: 'Confirmed', state: 'confirmed'},
      {key: 's1', name: 'Dreamscape', dates: 'Thu, 10 Dec → Sat, 12 Dec', nights: '2 nights', guests: '2 guests', status: 'Pending', state: 'pending'},
    ]);
  });

  it('leaves out what is missing', () => {
    const [r] = stayRequestsOf({requests: [{status: 'on_hold', guests: 'two'}, null]});
    expect(r).toEqual({key: 'stay-0', name: null, dates: null, nights: null, guests: null, status: 'On hold', state: null, at: null});
  });
});

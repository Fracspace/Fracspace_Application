// Release pass 2: the new UI moves the email-in-body calls onto the backend's
// token versions (/api/v1/users/me/..., live on apitest 7 Dec 2026, api
// 6e81c9a). Mappers get sample payloads (old-call shapes, null and missing
// fields); the api functions are checked for path, method and "no email".
jest.mock('@services/http/client', () => ({request: jest.fn()}));
jest.mock('../src/legacy/index', () => ({
  ...require('../Screen/constants/bookingEnums'),
  trackLead: jest.fn(),
  GetFeedbackFormForExit: jest.fn(),
  PropertyDetailsById: jest.fn(),
  UploadEnquiry: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn(async k => (k === 'mytoken' ? 'tok' : k === 'Email' ? 'stored@x.in' : null))}));
jest.mock('@features/home', () => ({withTimeout: p => p}));
jest.mock('@features/portfolio', () => jest.requireActual('../src/features/portfolio/logic'));

import {request} from '@services/http/client';
import {trackLead} from '../src/legacy/index';
import {savedOf} from '../src/features/saved/logic';
import {fetchSaved, unsave} from '../src/features/saved/api';
import {likedIdsOf} from '../src/features/home/logic';
import {fetchLikedIds, setSaved} from '../src/features/home/api';
import {walletInfoOf, walletTransactionsOf} from '../src/features/wallet/logic';
import {fetchWallet, requestWithdrawal, sendAccountOtp, verifyAndAddAccount} from '../src/features/wallet/api';
import {transferBody} from '../src/features/portfolio/logic';
import {errorText, sendExitOtp, sendTransferOtp, submitExitFeedback, verifyAndTransfer, verifyExit} from '../src/features/portfolio/ownershipApi';
import {profileOf} from '../src/features/profile/logic';
import {applyPhoto, fetchProfile, uploadProfilePhoto} from '../src/features/profile/account';
import {bookingsOf, cancelBooking, fetchBookings} from '../src/features/profile/purchases';
import {siteVisitBody} from '../src/features/property/logic';
import {requestSiteVisit} from '../src/features/property/api';
import {requestCompStay} from '../src/features/compstay/api';
import {categoryOf, linkFor, notificationOf, notificationsOf, withRestored} from '../src/features/notifications/logic';
import {deleteNotification, deleteReadNotifications, fetchNotifications, markAllRead, markRead} from '../src/features/notifications/api';
import {toVisit} from '../src/features/visits/logic';

const NOW = Date.now();
const daysBack = n => new Date(NOW - n * 86400000).toISOString();
const IN = '+919876543210';

/** Every request body and param, as one string: none may carry an email. */
const sentEmail = () => request.mock.calls.some(([, , opts = {}]) => /email/i.test(JSON.stringify({b: opts.body instanceof FormData ? [...opts.body._parts] : opts.body, p: opts.params})));

beforeEach(() => {
  request.mockReset();
  request.mockResolvedValue({});
  trackLead.mockReset();
});
afterEach(() => {
  expect(sentEmail()).toBe(false);
});

describe('saved properties', () => {
  const prop = {_id: 'p1', name: 'Dreamscape', city: 'Goa', image: {Image1: 'u'}, FC_Price: 500000, AvailableFractions: 2};

  it('maps the old interestedProperties shape', () => {
    const r = savedOf({properties: [prop, null, {name: 'no id'}], pIds: ['p1', null, 'p2']});
    expect(r.likedIds).toEqual(['p1', 'p2']);
    expect(r.items).toHaveLength(1);
    expect(r.items[0]).toMatchObject({id: 'p1', name: 'Dreamscape', city: 'Goa', image: 'u', status: '2 FRACS LEFT', soldOut: false});
  });

  it('hides the fracs-left line when AvailableFractions is null or missing', () => {
    expect(savedOf({properties: [{...prop, AvailableFractions: null}]}).items[0]).toMatchObject({status: '', soldOut: false});
    expect(savedOf({properties: [{_id: 'p'}]}).items[0]).toMatchObject({name: 'Property', image: null, status: ''});
    expect(savedOf({properties: [{...prop, AvailableFractions: 0}]}).items[0]).toMatchObject({status: 'SOLD OUT', soldOut: true});
  });

  it('copes with an empty, null or odd answer', () => {
    expect(savedOf(null)).toEqual({items: [], likedIds: []});
    expect(savedOf({properties: 'x', pIds: {}})).toEqual({items: [], likedIds: []});
    expect(likedIdsOf({pIds: ['a', '', 'b']})).toEqual(['a', 'b']);
    expect(likedIdsOf(undefined)).toEqual([]);
  });

  it('calls GET / POST / DELETE /users/me/saved-properties', async () => {
    request.mockResolvedValueOnce({properties: [prop], pIds: ['p1']});
    expect((await fetchSaved()).likedIds).toEqual(['p1']);
    request.mockResolvedValueOnce({pIds: ['x']});
    expect(await fetchLikedIds()).toEqual(['x']);
    await setSaved('p 1', true);
    await setSaved('p 1', false);
    await unsave('p2');
    expect(request.mock.calls.map(([m, p, o]) => [m, p, o.body])).toEqual([
      ['GET', '/users/me/saved-properties', undefined],
      ['GET', '/users/me/saved-properties', undefined],
      ['POST', '/users/me/saved-properties', {propertyId: 'p 1'}],
      ['DELETE', '/users/me/saved-properties/p%201', undefined],
      ['DELETE', '/users/me/saved-properties/p2', undefined],
    ]);
  });
});

describe('wallet', () => {
  it('maps wallet info and transactions (old shapes, null and missing)', () => {
    expect(walletInfoOf({balance: 10})).toEqual({balance: 10});
    expect(walletInfoOf(null)).toBeNull();
    expect(walletInfoOf([])).toBeNull();
    expect(walletTransactionsOf({transactions: [{id: 1}, null]})).toEqual([{id: 1}]);
    expect(walletTransactionsOf([{id: 2}])).toEqual([{id: 2}]);
    expect(walletTransactionsOf({transactions: null})).toEqual([]);
    expect(walletTransactionsOf(undefined)).toEqual([]);
  });

  it('loads both lists from /users/me/wallet', async () => {
    request.mockImplementation(async (m, p) => (p === '/users/me/wallet' ? {balance: 5} : {success: true, transactions: [{id: 't'}]}));
    expect(await fetchWallet()).toEqual({info: {balance: 5}, transactions: [{id: 't'}]});
    expect(request.mock.calls.map(c => [c[0], c[1], c[2].params])).toEqual([
      ['GET', '/users/me/wallet', undefined],
      ['GET', '/users/me/wallet/transactions', undefined],
    ]);
  });

  it('withdraws to a non-primary account after making it primary', async () => {
    await requestWithdrawal(2500, {number: '0183', primary: false});
    await requestWithdrawal(100, {number: '9', primary: true});
    expect(request.mock.calls.map(c => [c[1], c[2].body])).toEqual([
      ['/users/me/wallet/primary-account', {accountNumber: '0183'}],
      ['/users/me/wallet/withdrawals', {amount: '2500', accountNumber: '0183'}],
      ['/users/me/wallet/withdrawals', {amount: '100', accountNumber: '9'}],
    ]);
  });

  it('bank account OTP goes to the account’s own phone or email, then saves the account', async () => {
    expect(await sendAccountOtp(IN)).toBe('sms');
    expect(await sendAccountOtp('')).toBe('email');
    await verifyAndAddAccount({phone: IN, otp: '123456', account: {name: ' A ', number: '11', ifsc: 'sbin0001234', bank: ' SBI '}});
    await verifyAndAddAccount({phone: null, otp: '654321', account: {name: 'B', number: '22', ifsc: 'HDFC0000001', bank: 'HDFC'}});
    expect(request.mock.calls.map(c => [c[1], c[2].body])).toEqual([
      ['/users/me/otp/phone/send', {}],
      ['/users/me/otp/email/send', {isWalletTransaction: true}],
      ['/users/me/otp/phone/verify', {otp: '123456'}],
      ['/users/me/wallet/bank-accounts', {bankDetails: {accountHolderName: 'A', accountNumber: '11', ifscCode: 'SBIN0001234', bankName: 'SBI', branch: '', upiId: ''}}],
      ['/users/me/otp/email/verify', {otp: '654321', isWalletTransaction: true}],
      ['/users/me/wallet/bank-accounts', {bankDetails: {accountHolderName: 'B', accountNumber: '22', ifscCode: 'HDFC0000001', bankName: 'HDFC', branch: '', upiId: ''}}],
    ]);
  });

  it('a wrong OTP stops before the account is saved', async () => {
    request.mockRejectedValueOnce(new Error('Invalid OTP'));
    await expect(verifyAndAddAccount({phone: IN, otp: '1', account: {name: 'A', number: '1', ifsc: 'X', bank: 'B'}})).rejects.toThrow('Invalid OTP');
    expect(request).toHaveBeenCalledTimes(1);
  });
});

describe('exit and transfer', () => {
  const from = {id: 'f1', name: 'Abode I'};
  const to = {_id: 't1', name: 'Dreamscape'};

  it('builds the transfer body without email', () => {
    expect(transferBody(from, to)).toEqual({fromPropertyId: 'f1', fromPropertyName: 'Abode I', toPropertyId: 't1', toPropertyName: 'Dreamscape', action: 'transfer'});
    expect(transferBody(null, undefined)).toEqual({fromPropertyId: undefined, fromPropertyName: undefined, toPropertyId: undefined, toPropertyName: undefined, action: 'transfer'});
  });

  it('exit feedback goes to /users/me/exit-feedback with the answered questions only', async () => {
    const questions = [
      {id: 'q1', question: 'Why?', type: 'text'},
      {id: 'q2', question: 'Rate', type: 'choice'},
    ];
    await submitExitFeedback({propertyId: 'p', propertyName: 'P', questions, answers: {q1: ' moving ', q2: ''}});
    expect(request.mock.calls[0]).toEqual([
      'POST',
      '/users/me/exit-feedback',
      {body: {propertyId: 'p', propertyName: 'P', responses: [{questionId: 'q1', question: 'Why?', answer: 'moving', type: 'text'}]}, timeout: 15000},
    ]);
  });

  it('exit by email uses the token email OTP calls', async () => {
    expect(await sendExitOtp({phone: '+1555', propertyId: 'p1', propertyName: 'P'})).toBe('email');
    await verifyExit({phone: '+1555', otp: '1', propertyId: 'p1', propertyName: 'P', message: 'bye'});
    expect(request.mock.calls.map(c => [c[1], c[2].body])).toEqual([
      ['/users/me/otp/email/send', {propertyName: 'P'}],
      ['/users/me/otp/email/verify', {otp: '1', message: 'bye', isExit: true, propertyName: 'P'}],
    ]);
  });

  it('exit by SMS uses /users/me/exit/otp with the property id, no phone or email', async () => {
    expect(await sendExitOtp({phone: IN, propertyId: 'p1', propertyName: 'P'})).toBe('sms');
    await verifyExit({phone: IN, otp: '123456', propertyId: 'p1', propertyName: 'P', message: 'Moving · Neutral'});
    expect(request.mock.calls).toEqual([
      ['POST', '/users/me/exit/otp/send', {body: {propertyId: 'p1'}, timeout: 15000}],
      ['POST', '/users/me/exit/otp/verify', {body: {propertyId: 'p1', otp: '123456', message: 'Moving · Neutral'}, timeout: 15000}],
    ]);
  });

  it('exit by SMS falls back to the property name when there is no id', async () => {
    await sendExitOtp({phone: IN, propertyId: undefined, propertyName: 'HILLTOP BY FRACSPACE'});
    await verifyExit({phone: IN, otp: '1', propertyId: null, propertyName: 'HILLTOP BY FRACSPACE', message: 'Exit'});
    expect(request.mock.calls.map(c => c[2].body)).toEqual([
      {propertyName: 'HILLTOP BY FRACSPACE'},
      {propertyName: 'HILLTOP BY FRACSPACE', otp: '1', message: 'Exit'},
    ]);
  });

  it.each([
    ['send', 404, 'You don’t own a share in this property'],
    ['send', 400, 'Add a phone number to your account first'],
    ['verify', 400, 'Invalid OTP'],
    ['verify', 400, 'OTP has expired'],
  ])('exit %s passes the server error through (%i %s)', async (step, status, msg) => {
    // The client throws ApiError(status, server message); the screen toasts errorText(e).
    request.mockRejectedValueOnce(Object.assign(new Error(msg), {status}));
    const e = await (step === 'send' ? sendExitOtp({phone: IN, propertyId: 'p1'}) : verifyExit({phone: IN, otp: '1', propertyId: 'p1', message: 'x'})).catch(x => x);
    expect(e).toBeInstanceOf(Error);
    expect(errorText(e, 'Incorrect code')).toBe(msg);
  });

  it('transfer: OTP to the own phone or email, verify, then POST /users/me/transfers', async () => {
    expect(await sendTransferOtp({phone: IN, propertyName: 'Abode I'})).toBe('sms');
    expect(await sendTransferOtp({phone: '', propertyName: 'Abode I'})).toBe('email');
    await verifyAndTransfer({phone: IN, otp: '9', from, to});
    await verifyAndTransfer({phone: '', otp: '8', from, to});
    expect(request.mock.calls.map(c => [c[1], c[2].body])).toEqual([
      ['/users/me/otp/phone/send', {}],
      ['/users/me/otp/email/send', {propertyName: 'Abode I'}],
      ['/users/me/otp/phone/verify', {otp: '9', isTransfer: true, propertyName: 'Abode I'}],
      ['/users/me/transfers', transferBody(from, to)],
      ['/users/me/otp/email/verify', {otp: '8', isTransfer: true, propertyName: 'Abode I'}],
      ['/users/me/transfers', transferBody(from, to)],
    ]);
  });

  it('a failed transfer after a good code says so', async () => {
    request.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error(''));
    await expect(verifyAndTransfer({phone: IN, otp: '9', from, to})).rejects.toThrow('The code was accepted but the transfer failed');
  });
});

describe('profile', () => {
  it('maps GET /users/me/profile (record, nested user, null)', () => {
    const u = {_id: 'u1', email: 'a@b.c', userName: 'A'};
    expect(profileOf(u)).toBe(u);
    expect(profileOf({user: u})).toBe(u);
    expect(profileOf(null)).toBeNull();
    expect(profileOf({})).toBeNull();
    expect(profileOf([u])).toBeNull();
  });

  it('fetchProfile reads the token record; the stored email fills in only for app state', async () => {
    request.mockResolvedValueOnce({_id: 'u1', userName: 'A', email: 'a@b.c'});
    expect(await fetchProfile()).toEqual({user: {_id: 'u1', userName: 'A', email: 'a@b.c'}, email: 'a@b.c', token: 'tok'});
    request.mockResolvedValueOnce({_id: 'u2'});
    expect((await fetchProfile()).email).toBe('stored@x.in');
    request.mockResolvedValueOnce(null);
    await expect(fetchProfile()).rejects.toThrow('Could not load your profile');
    expect(request.mock.calls[0].slice(0, 2)).toEqual(['GET', '/users/me/profile']);
  });

  it('uploads the photo as multipart to /users/me/profile/photo', async () => {
    global.FormData = class {
      constructor() {
        this._parts = [];
      }
      append(k, v) {
        this._parts.push([k, v]);
      }
    };
    request.mockResolvedValueOnce({success: true, message: 'Profile picture uploaded successfully', profilePic: 'https://cdn/x/p1.jpg'});
    expect(await uploadProfilePhoto({uri: 'file://a.jpg', type: 'image/jpeg', fileName: 'a.jpg'})).toEqual({
      message: 'Profile picture uploaded successfully',
      url: 'https://cdn/x/p1.jpg',
    });
    const [m, p, o] = request.mock.calls[0];
    expect([m, p, o.headers]).toEqual(['POST', '/users/me/profile/photo', {'Content-Type': 'multipart/form-data'}]);
    // One part only: the file in `profile`, no email (the token names the account).
    expect(o.body._parts).toEqual([['profile', {uri: 'file://a.jpg', type: 'image/jpeg', name: 'a.jpg'}]]);
    request.mockResolvedValueOnce({url: 'x'});
    expect(await uploadProfilePhoto({uri: 'file://b.png'})).toEqual({message: 'Profile photo updated', url: null});
    expect(request.mock.calls[1][2].body._parts[0][1]).toEqual({uri: 'file://b.png', type: 'image/png', name: 'profile.png'});
  });

  it('refuses HEIC and > 10 MB before calling the server', async () => {
    await expect(uploadProfilePhoto({uri: 'file://a.heic', type: 'image/heic', fileName: 'a.heic'})).rejects.toThrow('The photo must be a JPEG or PNG');
    await expect(uploadProfilePhoto({uri: 'file://a.jpg', type: 'image/jpeg', fileSize: 10 * 1024 * 1024 + 1})).rejects.toThrow('The photo is too big: 10 MB at most');
    expect(request).not.toHaveBeenCalled();
  });

  it('applyPhoto puts the new URL everywhere the screens read the photo', () => {
    expect(applyPhoto('https://cdn/p2.jpg')({userProfile: 'old', userDetails: {email: 'a', profilePicture: 'old'}})).toEqual({
      userProfile: 'https://cdn/p2.jpg',
      userDetails: {email: 'a', profilePicture: 'https://cdn/p2.jpg'},
    });
  });
});

describe('purchase history', () => {
  const b = {bookingReference: 'R1', propertyId: 'p1', propertyName: 'Dreamscape', bookingStatus: 'success', bookingStage: 'bookingAmountPaid', propertyImage: null, fracCount: null};

  it('maps the bookings list (array, wrapped, null fields)', () => {
    expect(bookingsOf([b, null])).toHaveLength(1);
    expect(bookingsOf({data: [b]})[0]).toMatchObject({reference: 'R1', name: 'Dreamscape', image: null, fracs: null});
    expect(bookingsOf([])).toEqual([]);
    expect(() => bookingsOf(null)).toThrow('Couldn’t load bookings');
    expect(() => bookingsOf({data: null})).toThrow();
  });

  it('GET /users/me/fraction-bookings and POST …/cancel', async () => {
    request.mockResolvedValueOnce([b]);
    expect(await fetchBookings()).toHaveLength(1);
    request.mockResolvedValueOnce({success: true, message: 'Cancelled, refund in 7 days'});
    expect(await cancelBooking({reference: 'R1', propertyId: 'p1'})).toBe('Cancelled, refund in 7 days');
    request.mockResolvedValueOnce({});
    expect(await cancelBooking({reference: 'R2', propertyId: 'p2'})).toBe('Your booking has been cancelled.');
    expect(request.mock.calls.map(c => [c[0], c[1], c[2].body])).toEqual([
      ['GET', '/users/me/fraction-bookings', undefined],
      ['POST', '/users/me/fraction-bookings/cancel', {bookingReference: 'R1', propertyId: 'p1'}],
      ['POST', '/users/me/fraction-bookings/cancel', {bookingReference: 'R2', propertyId: 'p2'}],
    ]);
  });
});

describe('site visit and stay requests', () => {
  const when = new Date(2026, 11, 20, 14);
  const user = {name: 'Asha', email: 'asha@x.in', phone: IN};
  const property = {_id: 'p1', name: 'Dreamscape', Price: 100, FC_Price: 50};

  it('sends slot as morning / afternoon / evening, and no email or phone', () => {
    const body = siteVisitBody({user, property, when, slot: 'afternoon'});
    expect(body).toEqual({
      userName: 'Asha',
      propertyId: 'p1',
      propertyName: 'Dreamscape',
      price: 100,
      FC_Price: 50,
      date: when.toLocaleString(),
      time: when.toLocaleString(),
      visitAt: when.toISOString(),
      slot: 'afternoon',
    });
    expect(siteVisitBody({user, property, when, slot: 'Evening'}).slot).toBe('evening');
    expect('slot' in siteVisitBody({user, property, when, slot: 'night'})).toBe(false);
    expect('slot' in siteVisitBody({user: null, property: null, when, slot: undefined})).toBe(false);
  });

  it('POSTs /users/me/site-visits and /users/me/stay-requests, logging the leads', async () => {
    await requestSiteVisit({user, property, when, slot: 'morning'});
    await requestCompStay({propertyId: 'p1', propertyName: 'Dreamscape', email: 'asha@x.in', cin: new Date(2026, 11, 1), cout: new Date(2026, 11, 3), guests: 2});
    expect(request.mock.calls.map(c => [c[0], c[1]])).toEqual([
      ['POST', '/users/me/site-visits'],
      ['POST', '/users/me/stay-requests'],
    ]);
    expect(request.mock.calls[1][2].body).toMatchObject({propertyId: 'p1', propertyName: 'Dreamscape', numberOfGuests: '2', bookingFor: 'me'});
    expect(trackLead.mock.calls).toEqual([['site_visit'], ['stay_booking_request']]);
  });

  it('a refused request is not logged as a lead', async () => {
    request.mockRejectedValueOnce(new Error('Slot full'));
    await expect(requestSiteVisit({user, property, when, slot: 'morning'})).rejects.toThrow('Slot full');
    expect(trackLead).not.toHaveBeenCalled();
  });

  it('shows "Past" from isPast; when isPast is null the date decides', () => {
    const row = {id: 'v1', status: 'Scheduled', visitAt: '2026-11-01T04:30:00.000Z', slot: 'morning'};
    const now = new Date(2026, 11, 7);
    expect(toVisit({...row, isPast: true}, 0, now, true)).toMatchObject({state: 'past', tab: 'past', label: 'Past', canCancel: false, inDays: ''});
    // isPast null or missing: 1 Nov has gone by on 7 Dec, so it's past.
    expect(toVisit({...row, isPast: null}, 0, now, true)).toMatchObject({state: 'past', canCancel: false});
    expect(toVisit(row, 0, now, true)).toMatchObject({state: 'past'});
    // isPast false always wins over the date.
    expect(toVisit({...row, isPast: false}, 0, now, true)).toMatchObject({state: 'sch'});
    // A future visit with isPast null stays scheduled and cancellable.
    expect(toVisit({...row, visitAt: '2026-12-20T04:30:00.000Z', isPast: null}, 0, now, true)).toMatchObject({state: 'sch', tab: 'sch', canCancel: true});
    // A visited or cancelled row stays what it is.
    expect(toVisit({...row, status: 'Visited', isPast: true}, 0, new Date(2026, 11, 7), true)).toMatchObject({state: 'done', label: 'Completed'});
    expect(toVisit({...row, status: 'Cancelled', isPast: true}, 0, new Date(2026, 11, 7), true)).toMatchObject({state: 'cx'});
  });
});

describe('notifications', () => {
  const item = (o = {}) => ({
    id: 'n1',
    title: 'Payout credited',
    description: 'Q2 payout',
    logo: null,
    buttonText: null,
    buttonLink: 'https://play.example',
    sourceLink: 'https://apps.example',
    relatedTo: 'Wallet',
    date: daysBack(1),
    expiresAt: null,
    read: false,
    readAt: null,
    ...o,
  });

  it('maps an item, using the per-item read flag', () => {
    expect(notificationOf(item())).toMatchObject({id: 'n1', title: 'Payout credited', body: 'Q2 payout', category: 'payout', unread: true});
    expect(notificationOf(item({read: true})).unread).toBe(false);
    expect(notificationOf(item({read: null})).unread).toBe(true);
    expect(notificationOf(item({title: null, description: undefined}))).toMatchObject({title: 'Fracspace', body: ''});
    expect(notificationOf(item({id: null}))).toBeNull();
    expect(notificationOf({_id: 'old', date: daysBack(0)}).id).toBe('old');
  });

  it('uses the server category when it is one of the four', () => {
    expect(notificationOf(item({category: 'offer'})).category).toBe('offer');
    expect(notificationOf(item({relatedTo: 'newsletter', category: 'payout'})).category).toBe('payout');
    expect(categoryOf({category: ' Booking '})).toBe('booking');
    expect(categoryOf({category: 'update', relatedTo: 'Wallet'})).toBe('update');
  });

  it('guesses from relatedTo only when category is missing or unknown', () => {
    expect(categoryOf({relatedTo: 'Wallet'})).toBe('payout');
    expect(categoryOf({relatedTo: 'finance', category: null})).toBe('payout');
    expect(categoryOf({relatedTo: 'Concert tickets', category: 'news'})).toBe('booking');
    expect(categoryOf({relatedTo: 'stay booking'})).toBe('booking');
    expect(categoryOf({relatedTo: 'Promo'})).toBe('offer');
    expect(categoryOf({relatedTo: 'appUpdate', category: ''})).toBe('update');
    expect(categoryOf(null)).toBe('update');
  });

  it('puts deleted rows back newest first, without duplicates', () => {
    const [b, a, old] = notificationsOf({notifications: [item({id: 'a', date: daysBack(3)}), item({id: 'b', date: daysBack(1)}), item({id: 'old', date: daysBack(60)})]});
    expect(withRestored([b], [old, a]).map(n => n.id)).toEqual(['b', 'a', 'old']);
    expect(withRestored([b, a], [a]).map(n => n.id)).toEqual(['b', 'a']);
    expect(withRestored(null, [a, null]).map(n => n.id)).toEqual(['a']);
  });

  it('lists everything newest first (no 45-day window, undated last) and hides Abode updates unless both are owned', () => {
    const data = {
      notifications: [
        item({id: 'a', date: daysBack(3)}),
        item({id: 'b', date: daysBack(1)}),
        item({id: 'old', date: daysBack(60)}),
        item({id: 'nodate', date: null}),
        item({id: 'abode', relatedTo: 'FRACSPACE ABODE-I'}),
        null,
      ],
      unread: 4,
    };
    expect(notificationsOf(data).map(n => n.id)).toEqual(['b', 'a', 'old', 'nodate']);
    const both = [{propertyDetails: {name: 'FRACSPACE ABODE-I'}}, {propertyDetails: {name: 'FRACSPACE ABODE-II'}}];
    expect(notificationsOf(data, both).map(n => n.id)).toEqual(['b', 'abode', 'a', 'old', 'nodate']);
    expect(notificationsOf(null)).toEqual([]);
    expect(notificationsOf({notifications: null, unread: null})).toEqual([]);
  });

  it('opens buttonLink on Android and sourceLink on iOS; an app update never borrows the other store', () => {
    expect(linkFor(item(), 'android')).toBe('https://play.example');
    expect(linkFor(item(), 'ios')).toBe('https://apps.example');
    expect(linkFor(item({sourceLink: null}), 'ios')).toBe('https://play.example');
    expect(linkFor(item({relatedTo: 'appUpdate', sourceLink: ''}), 'ios')).toBeNull();
    expect(linkFor(item({buttonLink: null, sourceLink: null}), 'android')).toBeNull();
    expect(linkFor(null, 'ios')).toBeNull();
  });

  it('GET /users/me/notifications, mark one read, mark all read', async () => {
    request.mockResolvedValueOnce({notifications: [item()], unread: 1});
    expect((await fetchNotifications()).map(n => n.id)).toEqual(['n1']);
    await markRead('n 1');
    await markAllRead();
    expect(request.mock.calls.map(c => [c[0], c[1]])).toEqual([
      ['GET', '/users/me/notifications'],
      ['POST', '/users/me/notifications/n%201/read'],
      ['POST', '/users/me/notifications/read-all'],
    ]);
  });

  it('DELETE one for this user (404 = already gone) and DELETE all read', async () => {
    request.mockReset();
    request
      .mockResolvedValueOnce({id: 'n 1', deleted: true})
      .mockRejectedValueOnce(Object.assign(new Error('Notification not found'), {status: 404}))
      .mockRejectedValueOnce(Object.assign(new Error('Server error'), {status: 500}))
      .mockResolvedValueOnce({deleted: 3})
      .mockResolvedValueOnce({});
    await expect(deleteNotification('n 1')).resolves.toBe(true);
    await expect(deleteNotification('gone')).resolves.toBe(true);
    await expect(deleteNotification('n2')).rejects.toThrow('Server error');
    await expect(deleteReadNotifications()).resolves.toBe(3);
    await expect(deleteReadNotifications()).resolves.toBeNull();
    expect(request.mock.calls.map(c => [c[0], c[1]])).toEqual([
      ['DELETE', '/users/me/notifications/n%201'],
      ['DELETE', '/users/me/notifications/gone'],
      ['DELETE', '/users/me/notifications/n2'],
      ['DELETE', '/users/me/notifications/read'],
      ['DELETE', '/users/me/notifications/read'],
    ]);
  });
});

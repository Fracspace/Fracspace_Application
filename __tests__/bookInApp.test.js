// In-app PayU frac booking: reading the /api/v1/fractions answers (backend doc
// "Fracspace App API: in-app PayU booking and App rules", 9 Dec 2026).
import {
  NEXT,
  OUTCOME_BADGE,
  availabilityOf,
  fracNewsText,
  fracResultOf,
  hashPath,
  isIdempotencyKey,
  newIdempotencyKey,
  payErrorOf,
  priceChanged,
  stampArc,
  toFracBooking,
  toPayStart,
  toPayStatus,
  whenLabel,
} from '../src/features/book/logic';

// The doc's POST /bookings example.
const BOOKING = {
  id: 'FB251208K3M9Q2XA',
  status: 'pending_payment',
  next: 'pending',
  property: {id: 'p1', name: 'Villa'},
  fracCount: 2,
  holdExpiresAt: '2026-12-08T10:15:00.000Z',
  quote: {unitAmount: 25000, fracCount: 2, baseAmount: 50000, platformFee: 1100, gst: 198, offer: false, payable: 51298, total: 51298, currency: 'INR'},
  test: false,
  payment: {status: 'pending', paidAmount: null, paidAt: null, reference: null},
  bookingReference: null,
  confirmedAt: null,
  message: null,
  createdAt: '2026-12-08T10:00:00.000Z',
};
const PAYMENT = {
  attemptId: 'FR251208ABCD2345',
  gateway: 'payu',
  status: 'pending',
  amount: 51298,
  sdk: {key: 'k', txnid: 'FR251208ABCD2345', amount: '51298.00', hashes: {payment: 'h'}, hashEndpoint: '/api/v1/fractions/payments/payu/hash'},
};
const HOLD = Date.parse(BOOKING.holdExpiresAt);

describe('availabilityOf', () => {
  test('reads the doc example', () => {
    expect(availabilityOf({enabled: true, test: false, holdMinutes: 15, failedPaymentMessage: ' If any money left… '})).toEqual({
      enabled: true,
      test: false,
      holdMinutes: 15,
      failedMessage: 'If any money left…',
    });
  });
  test('anything but true is off, so the payment page stays', () => {
    expect(availabilityOf(null).enabled).toBe(false);
    expect(availabilityOf({enabled: 'true'}).enabled).toBe(false);
    expect(availabilityOf({enabled: true, test: 1}).test).toBe(false);
  });
});

describe('idempotency key', () => {
  test('fits the backend rule and differs per tap', () => {
    const a = newIdempotencyKey(1765000000000, 0.123);
    const b = newIdempotencyKey(1765000000000, 0.124);
    expect(isIdempotencyKey(a)).toBe(true);
    expect(a).not.toBe(b);
    expect(isIdempotencyKey(newIdempotencyKey(0, 0))).toBe(true);
  });
  test('rule', () => {
    expect(isIdempotencyKey('short')).toBe(false);
    expect(isIdempotencyKey('has space 123')).toBe(false);
    expect(isIdempotencyKey('a'.repeat(81))).toBe(false);
  });
});

describe('toFracBooking', () => {
  test('maps the doc example', () => {
    const b = toFracBooking(BOOKING);
    expect(b).toMatchObject({
      id: 'FB251208K3M9Q2XA',
      status: 'pending_payment',
      next: 'pending',
      propertyId: 'p1',
      propertyName: 'Villa',
      fracCount: 2,
      holdExpiresAt: HOLD,
      test: false,
      paidAmount: null,
      bookingReference: '',
      message: '',
    });
    expect(b.quote).toEqual({unit: 25000, count: 2, base: 50000, platformFee: 1100, gst: 198, offer: false, payable: 51298, total: 51298});
  });
  test('missing figures stay null, never 0', () => {
    const b = toFracBooking({id: 'x', quote: {}});
    expect(b.quote.payable).toBeNull();
    expect(b.fracCount).toBeNull();
    expect(b.holdExpiresAt).toBeNull();
  });
  test('numeric strings are read; junk is not', () => {
    expect(toFracBooking({quote: {payable: '1'}}).quote.payable).toBe(1);
    expect(toFracBooking({quote: {payable: 'abc'}}).quote.payable).toBeNull();
  });
  test('no booking → null', () => {
    expect(toFracBooking(null)).toBeNull();
  });
});

describe('toPayStart', () => {
  test('keeps the SDK fields as sent', () => {
    const s = toPayStart({booking: BOOKING, payment: PAYMENT});
    expect(s.booking.id).toBe(BOOKING.id);
    expect(s.payment).toBe(PAYMENT);
  });
  test('no checkout without attemptId or txnid', () => {
    expect(toPayStart({booking: BOOKING, payment: {...PAYMENT, attemptId: ''}}).payment).toBeNull();
    expect(toPayStart({booking: BOOKING, payment: {...PAYMENT, sdk: {}}}).payment).toBeNull();
    expect(toPayStart({booking: BOOKING}).payment).toBeNull();
  });
});

describe('toPayStatus', () => {
  test('every documented next', () => {
    NEXT.forEach(n => expect(toPayStatus({next: n}).next).toBe(n));
  });
  test('unknown or missing next is asked again (pending)', () => {
    expect(toPayStatus({next: 'weird'}).next).toBe('pending');
    expect(toPayStatus(null).next).toBe('pending');
    expect(toPayStatus({booking: {next: 'confirmed'}}).next).toBe('confirmed');
  });
  test('poll interval: default 3 s, kept between 1 and 15 s', () => {
    expect(toPayStatus({next: 'pending'}).pollAfterMs).toBe(3000);
    expect(toPayStatus({next: 'pending', pollAfterMs: 10}).pollAfterMs).toBe(1000);
    expect(toPayStatus({next: 'pending', pollAfterMs: 600000}).pollAfterMs).toBe(15000);
  });
  test('only pending polls', () => {
    expect(toPayStatus({next: 'pending', shouldPoll: true}).shouldPoll).toBe(true);
    expect(toPayStatus({next: 'pending', shouldPoll: false}).shouldPoll).toBe(false);
    expect(toPayStatus({next: 'confirmed', shouldPoll: true}).shouldPoll).toBe(false);
  });
});

describe('hashPath', () => {
  test('uses the server hint without the /api/v1 prefix', () => {
    expect(hashPath(PAYMENT.sdk)).toBe('/fractions/payments/payu/hash');
  });
  test('anything outside /fractions falls back to the documented path', () => {
    expect(hashPath({hashEndpoint: '/api/v1/payments/payu/hash'})).toBe('/fractions/payments/payu/hash');
    expect(hashPath({hashEndpoint: 'https://evil.example/hash'})).toBe('/fractions/payments/payu/hash');
    expect(hashPath({})).toBe('/fractions/payments/payu/hash');
  });
});

describe('payErrorOf', () => {
  const err = (status, code, message, body) => ({status, code, message, body: {code, ...body}});
  test('sold out carries fracsLeft and the server message', () => {
    expect(payErrorOf(err(409, 'sold_out', 'Only 1 frac left', {fracsLeft: 1}))).toMatchObject({action: 'sold_out', fracsLeft: 1, message: 'Only 1 frac left'});
  });
  test('switched off → the payment page', () => {
    expect(payErrorOf(err(403, 'fraction_pay_off', 'Off')).action).toBe('legacy');
  });
  test('502 keeps the hold (pay again); 503 waits', () => {
    expect(payErrorOf(err(502, 'gateway_unavailable', 'PayU')).action).toBe('retry');
    expect(payErrorOf(err(503, 'gateway_unavailable', 'PayU')).action).toBe('retry_later');
  });
  test('ended bookings start over', () => {
    ['hold_expired', 'not_payable', 'too_many_attempts'].forEach(c => expect(payErrorOf(err(409, c, 'x')).action).toBe('restart'));
  });
  test('offline, and a fallback message only when none came', () => {
    expect(payErrorOf({status: 0, message: 'No internet connection.'})).toMatchObject({code: 'offline', message: 'No internet connection.'});
    expect(payErrorOf({status: 400, code: 'invalid'}).message).toBe('Something went wrong. Please try again.');
  });
});

describe('priceChanged', () => {
  const b = toFracBooking(BOOKING);
  test('same price, or under ₹1 apart: no question', () => {
    expect(priceChanged(51298, b)).toBe(false);
    expect(priceChanged(51297.5, b)).toBe(false);
  });
  test('₹1 or more apart: ask', () => {
    expect(priceChanged(51000, b)).toBe(true);
  });
  test('test bookings always charge ₹1', () => {
    expect(priceChanged(51298, toFracBooking({...BOOKING, test: true, quote: {...BOOKING.quote, payable: 1}}))).toBe(false);
  });
});

describe('fracResultOf', () => {
  const at = (next, extra = {}) => fracResultOf({booking: toFracBooking({...BOOKING, ...extra}), next, now: HOLD - 60000, property: {city: 'Goa', image: {Image1: 'img'}}});

  test('confirmed: success with the paid amount and booking reference', () => {
    const r = at('confirmed', {bookingReference: 'BR-1', confirmedAt: '2026-12-08T10:05:00.000Z', payment: {status: 'success', paidAmount: 51298, reference: '403993715'}});
    expect(r).toMatchObject({kind: 'success', success: true, total: 51298, bookingId: 'BR-1', txnId: '403993715', count: 2, base: 50000, tax: 1298, refundNote: '', canRetry: false, location: 'Goa', image: 'img'});
    expect(r.time).not.toBe('');
  });
  test('failed while the hold lasts: Pay again, the server message as the note', () => {
    const r = at('failed', {message: 'If any money left your account, it will be returned within 5-6 working days.'});
    expect(r).toMatchObject({kind: 'failed', canRetry: true, canRebook: false, refundNote: 'If any money left your account, it will be returned within 5-6 working days.'});
  });
  test('failed after the hold ran out: Book again', () => {
    const r = fracResultOf({booking: toFracBooking(BOOKING), next: 'failed', now: HOLD + 1});
    expect(r).toMatchObject({canRetry: false, canRebook: true});
  });
  test('expired: Book again, no Pay again', () => {
    expect(at('expired', {message: 'm'})).toMatchObject({kind: 'expired', canRetry: false, canRebook: true, refundNote: 'm'});
  });
  test('review: no retry of any kind', () => {
    expect(at('review', {message: 'm'})).toMatchObject({kind: 'review', canRetry: false, canRebook: false, refundNote: 'm'});
  });
  test('pending: the amount asked for, no note', () => {
    expect(at('pending', {message: 'ignored'})).toMatchObject({kind: 'pending', total: 51298, refundNote: ''});
  });
  test('test booking flag passes through', () => {
    expect(at('confirmed', {test: true}).test).toBe(true);
  });
  test('every kind has a badge', () => {
    ['success', 'pending', 'failed', 'expired', 'review'].forEach(k => expect(OUTCOME_BADGE[k]).toBeTruthy());
  });
  test('no booking at all still draws', () => {
    expect(fracResultOf({next: 'pending'})).toMatchObject({kind: 'pending', name: '-'});
  });
});

describe('labels', () => {
  test('whenLabel', () => {
    const d = new Date(2026, 11, 9, 15, 4);
    expect(whenLabel(d.toISOString())).toBe('9 Dec 2026, 3:04 PM');
    expect(whenLabel(new Date(2026, 0, 1, 0, 30).toISOString())).toBe('1 Jan 2026, 12:30 AM');
    expect(whenLabel('')).toBe('');
    expect(whenLabel('nope')).toBe('');
  });
  test('fracNewsText', () => {
    expect(fracNewsText('confirmed', 'Villa')).toEqual(['Frac booking confirmed', 'Your payment for Villa went through.']);
    expect(fracNewsText('failed', '')[1]).toBe('Your frac booking wasn’t paid.');
    expect(fracNewsText('review', 'Villa')[0]).toBe('Payment under review');
    expect(fracNewsText('expired', 'Villa')[0]).toBe('Frac booking expired');
  });
});

describe('stampArc', () => {
  test('board ring text', () => {
    expect(stampArc('Hyderabad')).toBe('HYDERABAD ★ FRACSPACE ★ CO-OWNER ★ ');
    expect(stampArc('')).toBe('FRACSPACE ★ CO-OWNER ★ ');
    expect(stampArc('  ')).toBe('FRACSPACE ★ CO-OWNER ★ ');
  });
});

describe('bug fixes (17 Dec)', () => {
  const {keepKeyAfter, isComingSoon} = require('../src/features/book/logic');
  test('the booking key is kept only when the answer may have been lost', () => {
    expect(keepKeyAfter({status: 0})).toBe(true);
    expect(keepKeyAfter({status: 502})).toBe(true);
    expect(keepKeyAfter({status: 503})).toBe(true);
    expect(keepKeyAfter({status: 409, code: 'sold_out'})).toBe(false);
    expect(keepKeyAfter({status: 400})).toBe(false);
  });
  test('coming soon from badges or the legacy flag', () => {
    expect(isComingSoon({badges: ['hot', 'coming_soon']})).toBe(true);
    expect(isComingSoon({UpcommingProject: true})).toBe(true);
    expect(isComingSoon({badges: ['hot'], UpcommingProject: false})).toBe(false);
    expect(isComingSoon(null)).toBe(false);
  });
  test('coming_soon error has its own title', () => {
    expect(payErrorOf({status: 409, code: 'coming_soon', message: 'This property isn’t open for booking yet'})).toMatchObject({action: 'coming_soon', title: 'Not open for booking yet'});
  });
});

describe('hold countdown and unpaid bookings', () => {
  const {holdLeftLabel, toFracBookingList, unpaidFracBookings} = require('../src/features/book/logic');
  const now = Date.parse('2026-12-17T10:00:00Z');

  test('holdLeftLabel counts down and ends empty', () => {
    expect(holdLeftLabel(now + 14 * 60000 + 5000, now)).toBe('14:05');
    expect(holdLeftLabel(now + 999, now)).toBe('0:01');
    expect(holdLeftLabel(now + 3723000, now)).toBe('1:02:03');
    expect(holdLeftLabel(now, now)).toBe('');
    expect(holdLeftLabel(now - 1000, now)).toBe('');
    expect(holdLeftLabel(null, now)).toBe('');
  });

  test('toFracBookingList reads an array or a wrapped list', () => {
    const b = {id: 'FB1', next: 'pending', property: {id: 'p', name: 'Villa'}, fracCount: 1};
    expect(toFracBookingList([b])[0]).toMatchObject({id: 'FB1', propertyName: 'Villa'});
    expect(toFracBookingList({bookings: [b, null, {}]})).toHaveLength(1);
    expect(toFracBookingList({items: [b]})).toHaveLength(1);
    expect(toFracBookingList(null)).toEqual([]);
  });

  test('unpaidFracBookings keeps pending and failed-with-hold, newest hold first', () => {
    const iso = d => new Date(now + d).toISOString();
    const list = toFracBookingList([
      {id: 'a', next: 'pending', holdExpiresAt: iso(60000)},
      {id: 'b', next: 'failed', holdExpiresAt: iso(600000)},
      {id: 'c', next: 'failed', holdExpiresAt: iso(-1000)},
      {id: 'd', next: 'confirmed', holdExpiresAt: iso(600000)},
      {id: 'e', next: 'expired'},
      {id: 'f', next: 'review'},
    ]);
    expect(unpaidFracBookings(list, now).map(b => b.id)).toEqual(['b', 'a']);
    expect(unpaidFracBookings(null, now)).toEqual([]);
  });
});

describe('closedUnpaid', () => {
  const {closedUnpaid} = require('../src/features/book/logic');
  const pending = {next: 'pending', shouldPoll: true, pollAfterMs: 3000, booking: {id: 'FB1'}};

  test('a checkout closed before paying shows as failed', () => {
    expect(closedUnpaid({event: 'onPaymentCancel', isTxnInitiated: false}, pending)).toEqual({...pending, next: 'failed', shouldPoll: false, closedUnpaid: true});
  });

  test('anything else stays as the server said', () => {
    expect(closedUnpaid({event: 'onPaymentCancel', isTxnInitiated: true}, pending)).toBe(pending);
    expect(closedUnpaid({event: 'onPaymentCancel'}, pending)).toBe(pending);
    expect(closedUnpaid({event: 'onPaymentFailure', isTxnInitiated: false}, pending)).toBe(pending);
    const ok = {...pending, next: 'confirmed'};
    expect(closedUnpaid({event: 'onPaymentCancel', isTxnInitiated: false}, ok)).toBe(ok);
    expect(closedUnpaid(null, pending)).toBe(pending);
  });
});

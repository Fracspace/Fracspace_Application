import {
  MAX_PER_BOOKING,
  amountLabel,
  bookingQuote,
  fracValueLabel,
  isPayable,
  maxFracs,
  newTxnId,
  pad2,
  paymentErrorText,
  payuPayload,
  resultOf,
  roundedLabel,
} from '../src/features/book/logic';

// The legacy Screen/Book.js maths, written out again so a change to logic.js
// that moves any amount fails here.
function legacy(Property, N) {
  const baseAmount = N * (Property?.BookingAmount || 0);
  const platformFee = N * (Property?.BookingAmount * 0.022);
  const subTotal = baseAmount + platformFee;
  const gst = platformFee * 0.18;
  const taxAmount = platformFee + gst;
  const totalAmount = subTotal + gst;
  const platformFeeFromBackend = Property?.platformFeeAmount || 0;
  const gstFromBackend = Property?.gstAmount || 0;
  const totalAmountFromBackend = baseAmount + platformFeeFromBackend + gstFromBackend || 0;
  const offerSavings = Property?.offer ? Math.max(0, platformFee + gst - (platformFeeFromBackend + gstFromBackend)) : 0;
  const payableAmount = Number((Property?.offer ? totalAmountFromBackend : totalAmount).toFixed(2));
  return {baseAmount, platformFee, gst, taxAmount, totalAmount, totalAmountFromBackend, offerSavings, payableAmount};
}

describe('bookingQuote matches the legacy Book screen', () => {
  const cases = [
    [{BookingAmount: 25000}, 1],
    [{BookingAmount: 25000}, 3],
    [{BookingAmount: 10000}, 5],
    [{BookingAmount: 33333}, 2],
    [{BookingAmount: 25000, offer: true, platformFeeAmount: 0, gstAmount: 0}, 2],
    [{BookingAmount: 25000, offer: true, platformFeeAmount: 300, gstAmount: 54}, 4],
  ];
  test.each(cases)('%j × %i', (p, n) => {
    const q = bookingQuote(p, n);
    const l = legacy(p, n);
    expect(q.base).toBe(l.baseAmount);
    expect(q.platformFee).toBe(l.platformFee);
    expect(q.gst).toBe(l.gst);
    expect(q.taxAmount).toBe(l.taxAmount);
    expect(q.total).toBe(l.totalAmount);
    expect(q.offerTotal).toBe(l.totalAmountFromBackend);
    expect(q.savings).toBe(l.offerSavings);
    expect(q.payable).toBe(l.payableAmount);
  });

  test('known amounts: 1 × ₹25,000 → ₹25,649 payable', () => {
    const q = bookingQuote({BookingAmount: 25000}, 1);
    expect(q.platformFee).toBeCloseTo(550);
    expect(q.gst).toBeCloseTo(99);
    expect(q.payable).toBe(25649);
  });

  test('offer with no fees charges the booking amount only', () => {
    const q = bookingQuote({BookingAmount: 25000, offer: true}, 2);
    expect(q.payable).toBe(50000);
    expect(q.savings).toBeCloseTo(1298);
  });

  test('a property with no price is not payable', () => {
    expect(isPayable(bookingQuote({}, 1))).toBe(false);
    expect(isPayable(bookingQuote({BookingAmount: 0}, 1))).toBe(false);
    expect(isPayable(bookingQuote({BookingAmount: 25000}, 1))).toBe(true);
  });
});

describe('labels and limits', () => {
  test('maxFracs caps at 5 and at what is left', () => {
    expect(MAX_PER_BOOKING).toBe(5);
    expect(maxFracs(14)).toBe(5);
    expect(maxFracs(3)).toBe(3);
    expect(maxFracs('2')).toBe(2);
    expect(maxFracs(0)).toBe(0);
    expect(maxFracs(undefined)).toBe(0);
  });

  test('amountLabel shows paise only when there are some', () => {
    expect(amountLabel(125000)).toBe('₹1,25,000');
    expect(amountLabel(550)).toBe('₹550');
    expect(amountLabel(733.326)).toBe('₹733.33');
    expect(amountLabel(undefined)).toBe('');
  });

  test('roundedLabel rounds like the legacy bar', () => {
    expect(roundedLabel(25649.4)).toBe('₹25,649');
    expect(roundedLabel(NaN)).toBe('');
  });

  test('pad2', () => {
    expect(pad2(1)).toBe('01');
    expect(pad2(12)).toBe('12');
  });

  test('fracValueLabel follows the legacy rules', () => {
    expect(fracValueLabel({FC_Price: '10,00,000'})).toBe('₹10,00,000');
    expect(fracValueLabel({FC_Price: 1000000})).toBe('₹10,00,000');
    expect(fracValueLabel({FC_Price: ''})).toBe('');
    expect(fracValueLabel({name: 'ALTAIRA – VILLA', FC_Price: '10,00,000'})).toBe('');
  });
});

describe('payment request', () => {
  test('txn id has the legacy shape', () => {
    expect(newTxnId(1700000000000, 0.4567)).toBe('fracspace1700000000000456');
  });

  test('payload is the legacy PayU payload', () => {
    expect(payuPayload({amount: 25649, txnid: 't1', userName: '', email: 'a@b.c', phone: '99'})).toEqual({
      amount: 25649,
      productinfo: 'Co-ownership Product',
      firstname: 'User',
      email: 'a@b.c',
      phone: '99',
      txnid: 't1',
      surl: 'https://test.bunknbeyond.com/paymentsuccess',
      furl: 'https://test.bunknbeyond.com/paymentfailure',
    });
  });

  test('error text as the legacy alerts', () => {
    expect(paymentErrorText({response: {data: {message: 'Nope'}}})).toEqual(['Response Error', 'Nope']);
    expect(paymentErrorText({response: {}})).toEqual(['Response Error', 'Server Error']);
    expect(paymentErrorText({request: {}})).toEqual(['Network Error', 'Please check your internet connection']);
    expect(paymentErrorText(new Error('timeout'))).toEqual(['Network Error', 'Please check your internet connection']);
    expect(paymentErrorText(new Error('x'))).toEqual(['Error', 'x']);
  });
});

describe('resultOf', () => {
  test('tax uses backend fees when an offer applied', () => {
    const r = resultOf({success: true, property: {name: 'A', offer: true, gstAmount: 10, platformFeeAmount: 20}, taxAmount: 649});
    expect(r.tax).toBe(30);
    expect(r.success).toBe(true);
  });
  test('tax is the passed amount otherwise', () => {
    const r = resultOf({property: {name: 'A'}, taxAmount: 649, Number: 1, totalAmount: 25649});
    expect(r.tax).toBe(649);
    expect(r.success).toBe(false);
    expect(r.total).toBe(25649);
    expect(r.count).toBe(1);
  });
});

describe('outcomeOf (result screen states from PaymentPage params)', () => {
  const {outcomeOf, REFUND_NOTE, reservedLabel, supportMailto} = require('../src/features/book/logic');

  test('success', () => {
    expect(outcomeOf({success: true, message: 'Booking confirmed successfully.'})).toEqual({kind: 'success', reason: '', refundNote: '', canRetry: false});
  });
  test('paid but not recorded: no retry (would charge twice)', () => {
    const o = outcomeOf({success: false, verifySuccess: true, message: 'Payment received but the booking could not be confirmed. Please contact support with your Transaction ID.'});
    expect(o.kind).toBe('paid');
    expect(o.canRetry).toBe(false);
    expect(o.refundNote).toBe('');
    expect(o.reason).toMatch(/contact support/);
  });
  test('paid with no message still explains', () => {
    expect(outcomeOf({verifySuccess: true}).reason).toMatch(/Payment received/);
  });
  test('cancelled keeps the legacy text, retry allowed', () => {
    expect(outcomeOf({message: 'Payment was cancelled.'})).toEqual({kind: 'cancelled', reason: 'Payment was cancelled.', refundNote: '', canRetry: true});
  });
  test('legacy failure splits off the refund sentence word for word', () => {
    const o = outcomeOf({message: 'Payment failed. Any amount deducted will be refunded to the source account within 5-6 working days.'});
    expect(o).toEqual({kind: 'failed', reason: 'Payment failed.', refundNote: REFUND_NOTE, canRetry: true});
    expect(REFUND_NOTE).toBe('Any amount deducted will be refunded to the source account within 5-6 working days.');
  });
  test('other failures show their message and no refund sentence', () => {
    const msg = 'We could not confirm your payment. If money was deducted, please contact support with your Transaction ID.';
    expect(outcomeOf({message: msg})).toEqual({kind: 'failed', reason: msg, refundNote: '', canRetry: true});
    expect(outcomeOf({}).reason).toBe('The booking was unsuccessful.');
    expect(outcomeOf({message: '  '}).reason).toBe('The booking was unsuccessful.');
  });
  test('verifySuccess must be true, not truthy', () => {
    expect(outcomeOf({verifySuccess: 'yes', message: 'x'}).kind).toBe('failed');
  });
  test('resultOf carries the outcome', () => {
    const r = resultOf({success: false, verifySuccess: false, message: 'Payment was cancelled.'});
    expect(r.kind).toBe('cancelled');
    expect(r.canRetry).toBe(true);
  });
  test('reservedLabel', () => {
    expect(reservedLabel(1)).toBe('01 frac reserved');
    expect(reservedLabel('3')).toBe('03 fracs reserved');
    expect(reservedLabel(undefined)).toBe('');
    expect(reservedLabel(0)).toBe('');
    expect(reservedLabel(1.5)).toBe('');
  });
  test('supportMailto carries the IDs and skips the missing ones', () => {
    const url = supportMailto('support@fracspace.com', {name: 'Hilltop', txnId: 'fracspace1', bookingId: '', time: ''});
    expect(url.startsWith('mailto:support@fracspace.com?subject=')).toBe(true);
    const body = decodeURIComponent(url.split('&body=')[1]);
    expect(body).toContain('Property: Hilltop');
    expect(body).toContain('Transaction ID: fracspace1');
    expect(body).not.toContain('Booking ID');
    expect(decodeURIComponent(supportMailto('a@b.c', {name: '-'}).split('&body=')[1])).toBe('');
  });
});

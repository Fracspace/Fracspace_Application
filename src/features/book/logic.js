// BookFrac money and labels. Every formula here is copied from the legacy
// Screen/Book.js so the amounts sent to PayU are unchanged; only the screen
// around them is new. Change nothing here without the product owner.
// (In-app PayU at the bottom: there the server prices and the app only reads.)
import {groupIN, inr} from '@utils/money';

/** Legacy rule: at most 5 fracs per booking, and never more than are left. */
export const MAX_PER_BOOKING = 5;

/** The rates the payment maths below charges (legacy Screen/Book.js). */
export const FEE_RATE = 0.022;
export const GST_RATE = 0.18;

const toInt = v => {
  const n = parseInt(String(v ?? '').replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Fracs allowed in one booking: the backend's `booking.maxFracsPerBooking`
 * when it is a whole number ≥ 1, else the legacy 5.
 */
export function perBookingLimit(property) {
  const n = property?.booking?.maxFracsPerBooking;
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 ? n : MAX_PER_BOOKING;
}

/** How many fracs the stepper allows (0 when sold out). */
export function maxFracs(available, limit = MAX_PER_BOOKING) {
  return Math.max(0, Math.min(toInt(available), limit));
}

const pctText = n => `${Math.round(n * 1000) / 1000}%`;
const sameRate = (pct, rate) => typeof pct === 'number' && Number.isFinite(pct) && Math.abs(pct / 100 - rate) < 1e-9;

/**
 * The notes beside the fee rows. Display only: the amounts always come from
 * bookingQuote. The backend's `booking.platformFeePct` / `gstPct` are shown
 * when they match the rate the payment charges; a different rate is not shown
 * (it would not match the amount), and a missing block keeps the old text.
 */
export function feeNotes(property) {
  const b = property?.booking;
  const fee = b?.platformFeePct;
  const gst = b?.gstPct;
  return {
    fee: fee == null ? '2.2%' : sameRate(fee, FEE_RATE) ? pctText(fee) : '',
    gst: gst == null ? '18% on platform fee' : sameRate(gst, GST_RATE) ? `${pctText(gst)} on platform fee` : '',
  };
}

/**
 * The legacy price maths for `count` fracs of `property`:
 *   platform fee 2.2% of the booking amount, GST 18% on that fee;
 *   with `offer`, the fee and GST come from the backend (platformFeeAmount,
 *   gstAmount: not multiplied by count, as before) and are what is charged.
 * `payable` is the PayU amount (rounded to 2 decimals, as before).
 */
export function bookingQuote(property, count) {
  const unit = property?.BookingAmount;
  const base = count * (unit || 0);
  const platformFee = count * (unit * FEE_RATE);
  const subTotal = base + platformFee;
  const gst = platformFee * GST_RATE;
  const taxAmount = platformFee + gst;
  const total = subTotal + gst;

  const offer = !!property?.offer;
  const offerFee = property?.platformFeeAmount || 0;
  const offerGst = property?.gstAmount || 0;
  const offerTotal = base + offerFee + offerGst || 0;
  const savings = offer ? Math.max(0, platformFee + gst - (offerFee + offerGst)) : 0;
  const payable = Number((offer ? offerTotal : total).toFixed(2));

  return {unit, count, base, platformFee, gst, taxAmount, total, offer, offerFee, offerGst, offerTotal, savings, payable};
}

/** A quote can be paid only when the price is a real positive number. */
export const isPayable = q => Number.isFinite(q.payable) && q.payable > 0 && Number.isFinite(q.unit) && q.unit > 0;

/** ₹1,25,000 for whole rupees, ₹550.55 when there are paise (fees). */
export function amountLabel(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) {
    return '';
  }
  const r = Math.round(n * 100) / 100;
  return Number.isInteger(r) ? inr(r) : inr(r, {paise: true});
}

/** Whole-rupee label, as the legacy bottom bar showed totals (Math.round). */
export const roundedLabel = v => (Number.isFinite(Number(v)) ? inr(Math.round(Number(v))) : '');

/** "01", "05". */
export const pad2 = n => String(n).padStart(2, '0');

/**
 * The frac value shown on review. Legacy hid it for "ALTAIRA – VILLA" and
 * printed FC_Price as given ("10,00,000" or a number); empty → hidden.
 */
export function fracValueLabel(property) {
  if (property?.name === 'ALTAIRA – VILLA') {
    return '';
  }
  const v = property?.FC_Price;
  if (v == null || String(v).trim() === '') {
    return '';
  }
  if (typeof v === 'number') {
    return `₹${groupIN(v)}`;
  }
  return `₹${String(v).trim()}`;
}

/** Legacy PayU transaction id. */
export const newTxnId = (now = Date.now(), rand = Math.random()) => `fracspace${now}${Math.floor(rand * 1000)}`;

/** Legacy PayU initiate payload (same fields, same return URLs). */
export function payuPayload({amount, txnid, userName, email, phone}) {
  return {
    amount,
    productinfo: 'Co-ownership Product',
    firstname: userName || 'User',
    email,
    phone,
    txnid,
    surl: 'https://test.bunknbeyond.com/paymentsuccess',
    furl: 'https://test.bunknbeyond.com/paymentfailure',
  };
}

/** Legacy error → [title, message] for the alert. */
export function paymentErrorText(error) {
  if (error?.response) {
    return ['Response Error', error.response?.data?.message || 'Server Error'];
  }
  if (error?.request || error?.message === 'timeout') {
    return ['Network Error', 'Please check your internet connection'];
  }
  return ['Error', error?.message || 'Something went wrong'];
}

/**
 * What the result screen shows, from the params PaymentPage hands to the
 * `PaymentSummary` route (unchanged). "Tax & GST" is computed as before.
 */
export function resultOf(params = {}) {
  const p = params.property || {};
  const success = !!params.success;
  const tax = p.offer ? (p.gstAmount || 0) + (p.platformFeeAmount || 0) : params.taxAmount;
  return {
    success,
    name: p.name || '-',
    image: p.image?.Image1 || null,
    location: params.location || '',
    count: params.Number,
    bookingId: params.bookingId || '',
    txnId: params.txnId || '',
    time: params.time || '',
    base: params.baseAmount,
    tax,
    total: params.totalAmount,
    message: params.message || '',
    ...outcomeOf(params, success),
  };
}

/** The refund sentence of the legacy failure message, kept word for word (owner, 8 Dec 2026). */
export const REFUND_NOTE = 'Any amount deducted will be refunded to the source account within 5-6 working days.';
const LEGACY_FAILED = `Payment failed. ${REFUND_NOTE}`;
const LEGACY_CANCELLED = 'Payment was cancelled.';

/**
 * How the result screen reads PaymentPage's params:
 *   success      booking confirmed;
 *   paid         PayU says paid but the booking was not recorded: no Retry
 *                (a second payment would charge twice), support only;
 *   cancelled    the user closed the gateway;
 *   failed       anything else, with the legacy refund sentence only where
 *                the legacy message carried it.
 * `reason` is PaymentPage's message (minus the refund sentence when split off).
 */
export function outcomeOf(params = {}, success = !!params.success) {
  const message = String(params.message || '').trim();
  if (success) {
    return {kind: 'success', reason: '', refundNote: '', canRetry: false};
  }
  if (params.verifySuccess === true) {
    return {kind: 'paid', reason: message || 'Payment received but the booking could not be confirmed. Please contact support with your Transaction ID.', refundNote: '', canRetry: false};
  }
  if (message === LEGACY_CANCELLED) {
    return {kind: 'cancelled', reason: LEGACY_CANCELLED, refundNote: '', canRetry: true};
  }
  if (message === LEGACY_FAILED) {
    return {kind: 'failed', reason: 'Payment failed.', refundNote: REFUND_NOTE, canRetry: true};
  }
  return {kind: 'failed', reason: message || 'The booking was unsuccessful.', refundNote: '', canRetry: true};
}

/** The pill at the top of the result screen, per outcome. */
export const OUTCOME_BADGE = {
  success: 'BOOKING AMOUNT PAID',
  paid: 'BOOKING NOT CONFIRMED',
  cancelled: 'PAYMENT CANCELLED',
  failed: 'PAYMENT FAILED',
  // in-app PayU only
  pending: 'CHECKING PAYMENT',
  expired: 'BOOKING EXPIRED',
  review: 'PAYMENT UNDER REVIEW',
};

/** "01 frac reserved", "03 fracs reserved"; '' without a count. */
export function reservedLabel(count) {
  const n = Number(count);
  if (!Number.isInteger(n) || n < 1) {
    return '';
  }
  return `${pad2(n)} ${n === 1 ? 'frac' : 'fracs'} reserved`;
}

/** mailto: for Contact support, carrying the IDs support needs. */
export function supportMailto(email, r = {}) {
  const subject = `Frac booking payment${r.txnId ? ` · ${r.txnId}` : ''}`;
  const lines = [
    r.name && r.name !== '-' ? `Property: ${r.name}` : '',
    r.txnId ? `Transaction ID: ${r.txnId}` : '',
    r.bookingId ? `Booking ID: ${r.bookingId}` : '',
    r.time ? `Time: ${r.time}` : '',
  ].filter(Boolean);
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n') + (lines.length ? '\n\n' : ''))}`;
}

// ---------------------------------------------------------------------------
// In-app PayU booking (/api/v1/fractions, backend doc "Fracspace App API:
// in-app PayU booking and App rules", 9 Dec 2026). The server prices the
// booking, holds the fracs, signs PayU's hashes and decides the outcome; the
// app never sends an amount. Everything below only reads its answers.

const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
const str = v => (v == null ? '' : String(v).trim());
const ms = v => {
  const t = Date.parse(v || '');
  return Number.isFinite(t) ? t : null;
};

/** GET /fractions/availability → whether this account books in the app. Anything unreadable → off (legacy flow). */
export function availabilityOf(d) {
  return {
    enabled: d?.enabled === true,
    test: d?.test === true,
    holdMinutes: num(d?.holdMinutes),
    failedMessage: str(d?.failedPaymentMessage),
  };
}

/** A new key per tap of Pay: 8–80 of A-Z a-z 0-9 - _ . : (backend rule). */
export function newIdempotencyKey(now = Date.now(), rand = Math.random()) {
  const r = Math.floor(rand * 36 ** 8)
    .toString(36)
    .padStart(8, '0');
  return `bf-${now.toString(36)}-${r}`;
}
export const isIdempotencyKey = k => typeof k === 'string' && /^[A-Za-z0-9\-_.:]{8,80}$/.test(k);

/** The server's booking → what the screens read. Missing figures stay null, never guessed. */
export function toFracBooking(b) {
  if (!b || typeof b !== 'object') {
    return null;
  }
  const q = b.quote || {};
  const pay = b.payment || {};
  return {
    id: str(b.id),
    status: str(b.status),
    next: str(b.next),
    propertyId: str(b.property?.id),
    propertyName: str(b.property?.name),
    fracCount: num(b.fracCount ?? q.fracCount),
    holdExpiresAt: ms(b.holdExpiresAt),
    quote: {
      unit: num(q.unitAmount),
      count: num(q.fracCount),
      base: num(q.baseAmount),
      platformFee: num(q.platformFee),
      gst: num(q.gst),
      offer: q.offer === true,
      payable: num(q.payable),
      total: num(q.total),
    },
    test: b.test === true,
    paidAmount: num(pay.paidAmount),
    paidAt: str(pay.paidAt),
    reference: str(pay.reference),
    bookingReference: str(b.bookingReference),
    confirmedAt: str(b.confirmedAt),
    createdAt: str(b.createdAt),
    message: str(b.message),
  };
}

/**
 * POST /bookings or /bookings/:id/pay → {booking, payment}. `payment` stays
 * as the server sent it (openPayU reads payment.sdk); null when it can't open
 * a checkout.
 */
export function toPayStart(d) {
  const booking = toFracBooking(d?.booking);
  const p = d?.payment;
  const payment = p && p.attemptId && p.sdk && p.sdk.txnid ? p : null;
  return {booking, payment};
}

export const NEXT = ['confirmed', 'pending', 'failed', 'expired', 'review'];
const POLL_MIN = 1000;
const POLL_MAX = 15000;

/** payment-result / payment-status → {next, shouldPoll, pollAfterMs, booking}. An unknown `next` is read as pending (ask again). */
export function toPayStatus(d) {
  const next = NEXT.includes(d?.next) ? d.next : NEXT.includes(d?.booking?.next) ? d.booking.next : 'pending';
  const wait = num(d?.pollAfterMs);
  return {
    next,
    shouldPoll: next === 'pending' && d?.shouldPoll !== false,
    pollAfterMs: wait == null ? 3000 : Math.min(POLL_MAX, Math.max(POLL_MIN, wait)),
    booking: toFracBooking(d?.booking),
  };
}

/** The signing path from payment.sdk.hashEndpoint, kept under /fractions; else the documented one. */
export function hashPath(sdk) {
  const p = str(sdk?.hashEndpoint).replace(/^\/api\/v1(?=\/)/, '');
  return /^\/fractions\/[\w/-]+$/.test(p) ? p : '/fractions/payments/payu/hash';
}

/**
 * Start / pay-again error → what Book does next:
 *   action: 'retry'     the fracs stay held; the next tap calls /pay (502);
 *           'restart'   start a new booking on the next tap;
 *           'legacy'    in-app booking is off: use the payment page;
 *           'sold_out'  fewer fracs left (fracsLeft, may be 0);
 *           'retry_later' / null.
 * `message` is the server's, shown as it is; a fallback only when it sent none.
 */
export function payErrorOf(e) {
  const code = e?.code || e?.body?.code || null;
  const status = e?.status;
  const left = num(e?.body?.fracsLeft ?? e?.data?.fracsLeft);
  const message = str(e?.message) || 'Something went wrong. Please try again.';
  if (status === 0) {
    return {code: 'offline', action: 'retry_later', message, title: 'No connection'};
  }
  switch (code) {
    case 'sold_out':
      return {code, action: 'sold_out', fracsLeft: left == null ? null : Math.max(0, left), message, title: 'Not enough fracs left'};
    case 'fraction_pay_off':
      return {code, action: 'legacy', message, title: 'Payment page'};
    case 'hold_expired':
    case 'not_payable':
    case 'too_many_attempts':
      return {code, action: 'restart', message, title: code === 'too_many_attempts' ? 'Too many tries' : 'Booking ended'};
    case 'already_paid':
      return {code, action: null, message, title: 'Already paid'};
    case 'coming_soon':
      return {code, action: 'coming_soon', message, title: 'Not open for booking yet'};
    case 'gateway_unavailable':
      return {code, action: status === 502 ? 'retry' : 'retry_later', message, title: 'Payment couldn’t start'};
    default:
      return {code, action: null, message, title: status >= 500 ? 'Payment couldn’t start' : 'Can’t book right now'};
  }
}

/**
 * Keep the booking key for the next tap only when the server may have got the
 * request without the app hearing back (no connection, timeout, 5xx): the
 * same key then returns that booking instead of holding more fracs.
 */
export const keepKeyAfter = e => !e || e.status === 0 || e.status >= 500;

/** The property is marked coming soon (`badges` or the legacy flag): no booking yet. */
export const isComingSoon = p => !!p && ((Array.isArray(p.badges) && p.badges.includes('coming_soon')) || p.UpcommingProject === true);

/** The server's price differs from what Review showed (by ₹1 or more), so the guest confirms before PayU opens. Test bookings always charge ₹1. */
export function priceChanged(shown, booking) {
  if (!booking || booking.test) {
    return false;
  }
  const p = booking.quote?.payable;
  return Number.isFinite(p) && Number.isFinite(shown) && Math.abs(p - shown) >= 1;
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** ISO → "9 Dec 2026, 3:42 PM" (phone's time zone); '' when unreadable. */
export function whenLabel(iso) {
  const d = new Date(iso || '');
  if (!iso || Number.isNaN(d.getTime())) {
    return '';
  }
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}, ${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
}

const KIND_OF_NEXT = {confirmed: 'success', pending: 'pending', failed: 'failed', expired: 'expired', review: 'review'};
const HEADLINE = {
  pending: 'Checking with your bank. This can take a minute for UPI.',
  failed: 'Payment didn’t go through.',
  expired: 'Your hold ran out before the payment went through.',
  review: 'We received a payment we need to check. Our team will confirm the booking or refund it.',
};

/**
 * In-app outcome → the result screen's model (same keys as resultOf).
 * Amounts are the server's: what was paid when known, else what PayU was
 * asked for. `refundNote` is the server's booking.message, shown as it is
 * (owner, 9 Dec 2026). Pay again only for `failed` while the hold lasts.
 */
export function fracResultOf({booking, next, property, now = Date.now()} = {}) {
  const b = booking || toFracBooking({});
  const kind = KIND_OF_NEXT[next] || 'pending';
  const q = b.quote || {};
  const p = property || {};
  const tax = q.platformFee != null || q.gst != null ? (q.platformFee || 0) + (q.gst || 0) : null;
  const holdLeft = b.holdExpiresAt != null && b.holdExpiresAt > now;
  return {
    inApp: true,
    kind,
    success: kind === 'success',
    name: b.propertyName || p.name || '-',
    image: p.image?.Image1 || null,
    location: p.city || '',
    count: b.fracCount,
    bookingId: b.bookingReference || b.id,
    txnId: b.reference,
    time: whenLabel(b.confirmedAt || b.paidAt || b.createdAt),
    base: q.base,
    tax,
    total: kind === 'success' && b.paidAmount != null ? b.paidAmount : q.payable,
    test: b.test,
    reason: HEADLINE[kind] || '',
    refundNote: kind === 'failed' || kind === 'expired' || kind === 'review' ? b.message : '',
    canRetry: kind === 'failed' && holdLeft,
    canRebook: kind === 'expired' || (kind === 'failed' && !holdLeft),
    message: b.message,
  };
}

/** Relaunch banner for a booking the app never showed the end of. → [title, text] */
export function fracNewsText(next, name) {
  const at = name ? ` for ${name}` : '';
  switch (next) {
    case 'confirmed':
      return ['Frac booking confirmed', `Your payment${at} went through.`];
    case 'review':
      return ['Payment under review', `We received your payment${at}. Our team will confirm the booking or refund it.`];
    case 'expired':
      return ['Frac booking expired', `The hold${at} ran out before the payment went through.`];
    default:
      return ['Payment didn’t go through', `Your frac booking${at} wasn’t paid.`];
  }
}

/** The stamp's ring text (board stampText): "HYDERABAD ★ FRACSPACE ★ CO-OWNER ★ "; no city → without it. */
export const stampArc = city => `${city && String(city).trim() ? `${String(city).trim()} ★ ` : ''}FRACSPACE ★ CO-OWNER ★ `.toUpperCase();

/** Time left on a hold → "14:05" (or "1:02:05"); '' once it has run out or isn't known. */
export function holdLeftLabel(holdExpiresAt, now = Date.now()) {
  const left = holdExpiresAt != null ? Math.ceil((holdExpiresAt - now) / 1000) : 0;
  if (!(left > 0)) {
    return '';
  }
  const h = Math.floor(left / 3600);
  const m = Math.floor((left % 3600) / 60);
  const s = left % 60;
  return h ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
}

/** GET /fractions/bookings → bookings, whatever the list is wrapped in. */
export function toFracBookingList(d) {
  const raw = Array.isArray(d) ? d : Array.isArray(d?.bookings) ? d.bookings : Array.isArray(d?.items) ? d.items : [];
  return raw.map(toFracBooking).filter(b => b && b.id);
}

/**
 * In-app bookings still waiting on the guest or the bank: a payment being
 * checked, or a failed try while the fracs are still held. Newest hold first.
 */
export function unpaidFracBookings(list, now = Date.now()) {
  return (list || [])
    .filter(b => b && b.id && (b.next === 'pending' || (b.next === 'failed' && b.holdExpiresAt != null && b.holdExpiresAt > now)))
    .sort((a, b) => (b.holdExpiresAt || 0) - (a.holdExpiresAt || 0));
}

/**
 * The guest closed PayU before any payment started (SDK onPaymentCancel with
 * isTxnInitiated false): no money can have moved, so a "pending" answer is
 * shown as failed (Pay again while the hold lasts) instead of waiting on a
 * transaction PayU never saw. The backend doc says a cancel answers "failed";
 * the test server answered "pending" (17 Dec 2026, owner's OK for this
 * fallback). Any other answer is kept as the server gave it.
 */
export function closedUnpaid(sdk, st) {
  const neverStarted = sdk?.event === 'onPaymentCancel' && sdk?.isTxnInitiated === false;
  if (!neverStarted || st?.next !== 'pending') {
    return st;
  }
  return {...st, next: 'failed', shouldPoll: false, closedUnpaid: true};
}

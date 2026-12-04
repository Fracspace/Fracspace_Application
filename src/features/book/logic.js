// BookFrac money and labels. Every formula here is copied from the legacy
// Screen/Book.js so the amounts sent to PayU are unchanged; only the screen
// around them is new. Change nothing here without the product owner.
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
  };
}

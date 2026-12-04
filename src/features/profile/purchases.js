// Purchase history (frac bookings): data + rules from Screen/BookingHistory.js
// and Screen/constants/bookingEnums.js. No React here.
import {
  BOOKING_STATUS,
  GetBookingCancleedCoOwned,
  GetBookingDetails,
  canCancelBooking,
  getBookingStageIndex,
  getRemainingCancellationDays,
  normalizeBookingStatus,
} from '@legacy/index';
import {inr} from '@utils/money';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** ISO or legacy "M/D/YYYY" → "12 Oct 2026". */
export function formatBookingDate(v) {
  if (!v) {
    return '';
  }
  const m = String(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  const d = m ? new Date(Number(m[3]), Number(m[1]) - 1, Number(m[2])) : new Date(v);
  return Number.isNaN(d.getTime()) ? '' : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

const numOrNull = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** fracIds ["12", 13] → "Frac #12, #13"; null when there are none. */
export function fracIdsLabel(ids) {
  const list = (Array.isArray(ids) ? ids : []).map(x => String(x ?? '').trim()).filter(Boolean);
  if (!list.length) {
    return null;
  }
  return `Frac${list.length > 1 ? 's' : ''} #${list.join(', #')}`;
}

/**
 * One booking → card model.
 * badge: {label, tone: ok|bad|warn|neutral}; steps: [{title, state: ok|fail|proc|due|wait, pill, note}]
 * Fields from getFractionBookingDetails (tracker row 9): propertyImage,
 * fracCount, fracValue, balanceDue, dueDate, fullPaymentPaidAt, allottedAt,
 * fracIds, processing. Each is shown only when sent; none is filled in from
 * another value.
 */
export function bookingCard(b) {
  const status = normalizeBookingStatus(b);
  const stage = getBookingStageIndex(b);
  const cancelled = status === BOOKING_STATUS.CANCELLED;
  const cancelReq = status === BOOKING_STATUS.CANCELLATION_REQUESTED;
  const closed = cancelled || cancelReq;
  // processing: money received, waiting for finance to confirm. A flag, not a status.
  const processing = b.processing === true && !closed;
  const failed = status === BOOKING_STATUS.FAILED && !processing;
  // Legacy rule (a failed booking can carry stage bookingAmountPaid; its step 1 still reads "failed").
  const paid = !processing && (status === BOOKING_STATUS.SUCCESS || stage >= 0);
  const fullPaidAt = formatBookingDate(b.fullPaymentPaidAt);
  const allottedAt = formatBookingDate(b.allottedAt);
  const fracIds = fracIdsLabel(b.fracIds);
  const allotted = stage >= 2 || !!allottedAt;
  const fullPaid = stage >= 1 || !!fullPaidAt || allotted;
  const balanceDue = numOrNull(b.balanceDue);
  const dueDate = formatBookingDate(b.dueDate);
  // Balance still to pay on a booking whose booking amount went through.
  const due = paid && !failed && !closed && !fullPaid && balanceDue > 0;
  const date = formatBookingDate(b.bookingDate);

  let badge;
  if (cancelled) {
    badge = {label: 'CANCELLED', tone: 'bad'};
  } else if (cancelReq) {
    badge = {label: 'CANCELLATION REQUESTED', tone: 'warn'};
  } else if (processing) {
    badge = {label: 'PROCESSING', tone: 'warn'};
  } else if (failed) {
    badge = {label: 'ACTION NEEDED', tone: 'bad'};
  } else if (allotted) {
    badge = {label: 'ALLOTTED', tone: 'ok'};
  } else if (due) {
    badge = {label: 'PAYMENT DUE', tone: 'warn'};
  } else if (!paid) {
    badge = {label: 'PAYMENT NOT COMPLETED', tone: 'neutral'};
  } else {
    badge = {label: 'IN PROGRESS', tone: 'neutral'};
  }

  const step1 = processing
    ? {state: 'proc', pill: 'Payment being confirmed', note: 'We’ve received your payment and are confirming it. This can take a little while.'}
    : failed
    ? {state: 'fail', pill: 'Payment failed', note: date ? `Attempted on ${date}` : null}
    : cancelled
    ? {state: 'fail', pill: 'Booking cancelled', note: null}
    : cancelReq
    ? {state: 'fail', pill: 'Cancellation requested', note: null}
    : paid
    ? {state: 'ok', pill: 'Paid', note: date ? `Paid on ${date}` : null}
    : {state: 'wait', pill: 'Payment not completed', note: null};

  const step2 = fullPaid
    ? {state: 'ok', pill: 'Paid', note: fullPaidAt ? `Paid on ${fullPaidAt}` : null}
    : due
    ? {state: 'due', pill: 'Payment due', note: [`Balance ${inr(balanceDue)}`, dueDate && `due by ${dueDate}`].filter(Boolean).join(' · ')}
    : {state: 'wait', pill: 'Yet to pay', note: null};

  const step3 = allotted
    ? {state: 'ok', pill: 'Allotted', note: [fracIds && `${fracIds} allotted`, allottedAt].filter(Boolean).join(' · ') || null}
    : {state: 'wait', pill: 'Yet to allocate', note: null};

  const fracCount = numOrNull(b.fracCount);
  const fracValue = numOrNull(b.fracValue);
  return {
    id: b.id || b.bookingReference,
    reference: b.bookingReference,
    propertyId: b.propertyId,
    name: b.propertyName || 'Property',
    location: b.propertyLocation || '',
    image: typeof b.propertyImage === 'string' && b.propertyImage ? b.propertyImage : null,
    fracs: fracCount > 0 ? `${fracCount} frac${fracCount === 1 ? '' : 's'}` : null,
    fracValue: fracValue !== null ? inr(fracValue) : null,
    amount: Number(b.totalBookingAmount) || 0,
    badge,
    group: closed ? 'closed' : failed || due ? 'action' : allotted ? 'done' : 'progress',
    steps: [
      {title: 'Booking amount paid', amountKey: true, ...step1},
      {title: 'Frac full payment', ...step2},
      {title: 'Frac allotment', ...step3},
    ],
    canCancel: canCancelBooking(b),
    cancelDays: getRemainingCancellationDays(b),
    raw: b,
  };
}

/** The old axios helpers have no timeout; a stalled request kept the spinner forever. */
function withTimeout(promise, ms = 20000) {
  let t;
  const timer = new Promise((_, reject) => {
    t = setTimeout(() => reject(new Error('This is taking too long')), ms);
  });
  return Promise.race([promise, timer]).finally(() => clearTimeout(t));
}

export async function fetchBookings(email) {
  if (!email) {
    throw new Error('Not signed in');
  }
  const {data} = await withTimeout(GetBookingDetails(JSON.stringify({email})));
  if (!data?.success || !Array.isArray(data.data)) {
    throw new Error(data?.message || 'Couldn’t load bookings');
  }
  return data.data.map(bookingCard);
}

/** Cancel within the free-cancellation window. Platform fee is non-refundable. */
export async function cancelBooking(email, card) {
  const {data} = await GetBookingCancleedCoOwned(JSON.stringify({email, bookingReference: card.reference, propertyId: card.propertyId}));
  if (!data?.success) {
    throw new Error(data?.message || 'Couldn’t cancel the booking');
  }
  return data.message || 'Your booking has been cancelled.';
}

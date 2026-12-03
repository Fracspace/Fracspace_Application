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

/**
 * One booking → card model.
 * badge: {label, tone: ok|bad|warn|neutral}; steps: [{title, state: ok|fail|wait|due, pill, note, amount?}]
 */
export function bookingCard(b) {
  const status = normalizeBookingStatus(b);
  const stage = getBookingStageIndex(b);
  const paid = status === BOOKING_STATUS.SUCCESS || stage >= 0;
  const cancelled = status === BOOKING_STATUS.CANCELLED;
  const cancelReq = status === BOOKING_STATUS.CANCELLATION_REQUESTED;
  const failed = status === BOOKING_STATUS.FAILED;
  const allotted = stage >= 2;
  const fullPaid = stage >= 1;
  const date = formatBookingDate(b.bookingDate);

  let badge;
  if (cancelled) {
    badge = {label: 'CANCELLED', tone: 'bad'};
  } else if (cancelReq) {
    badge = {label: 'CANCELLATION REQUESTED', tone: 'warn'};
  } else if (failed) {
    badge = {label: 'ACTION NEEDED', tone: 'bad'};
  } else if (allotted) {
    badge = {label: 'ALLOTTED', tone: 'ok'};
  } else if (!paid) {
    badge = {label: 'PAYMENT NOT COMPLETED', tone: 'neutral'};
  } else {
    badge = {label: 'IN PROGRESS', tone: 'neutral'};
  }

  const step1 = failed
    ? {state: 'fail', pill: 'Payment failed', note: date ? `Attempted on ${date}` : null}
    : cancelled
    ? {state: 'fail', pill: 'Booking cancelled', note: null}
    : cancelReq
    ? {state: 'fail', pill: 'Cancellation requested', note: null}
    : paid
    ? {state: 'ok', pill: 'Paid', note: date ? `Paid on ${date}` : null}
    : {state: 'wait', pill: 'Payment not completed', note: null};

  return {
    id: b.id || b.bookingReference,
    reference: b.bookingReference,
    propertyId: b.propertyId,
    name: b.propertyName || 'Property',
    location: b.propertyLocation || '',
    amount: Number(b.totalBookingAmount) || 0,
    badge,
    group: cancelled || cancelReq ? 'closed' : failed ? 'action' : allotted ? 'done' : 'progress',
    steps: [
      {title: 'Booking amount paid', amountKey: true, ...step1},
      {title: 'Frac full payment', state: fullPaid ? 'ok' : 'wait', pill: fullPaid ? 'Paid' : 'Yet to pay', note: null},
      {title: 'Frac allotment', state: allotted ? 'ok' : 'wait', pill: allotted ? 'Allotted' : 'Yet to allocate', note: null},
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

// In-app PayU frac booking (/api/v1/fractions, backend doc "Fracspace App
// API: in-app PayU booking and App rules", 9 Dec 2026). The server prices,
// holds the fracs, signs PayU's hashes and settles the payment (also from
// PayU's own redirect, so a killed app still gets its booking). The app sends
// no amount and never decides the outcome.
//
// Open bookings are kept on the phone until they settle, so a launch after the
// app was killed mid-payment can show what happened (recoverFracBookings).
import AsyncStorage from '@react-native-async-storage/async-storage';
import {openPayU, request} from '@legacy/index';
import {availabilityOf, closedUnpaid, hashPath, toFracBookingList, toPayStart, toPayStatus, unpaidFracBookings} from './logic';

const F = '/fractions';
const LONG = {timeout: 30000};
const path = id => `${F}/bookings/${encodeURIComponent(id)}`;

/** → {enabled, test, holdMinutes, failedMessage}; off when the call fails (the payment page stays). */
export const getAvailability = () =>
  request('GET', `${F}/availability`)
    .then(availabilityOf)
    .catch(() => ({...availabilityOf(null), failed: true}));

/** Prices, holds the fracs and returns the checkout. → {booking, payment} */
export const startBooking = ({propertyId, fracCount, idempotencyKey}) =>
  request('POST', `${F}/bookings`, {body: {propertyId, fracCount, termsAccepted: true, idempotencyKey}, ...LONG}).then(toPayStart);

/** A new try on the same booking (same price, same hold). → {booking, payment} */
export const payAgain = id => request('POST', `${path(id)}/pay`, {body: {}, ...LONG}).then(toPayStart);

export const sendPaymentResult = (id, attemptId, payload) =>
  request('POST', `${path(id)}/payment-result`, {body: {attemptId, payload}, ...LONG}).then(toPayStatus);

export const getPaymentStatus = id => request('GET', `${path(id)}/payment-status`).then(toPayStatus);

/** The guest's in-app bookings still to pay or being checked (Purchase history). [] when the list can't load. */
export const getUnpaidFracBookings = () =>
  request('GET', `${F}/bookings`)
    .then(d => unpaidFracBookings(toFracBookingList(d)))
    .catch(() => []);

/**
 * Opens CheckoutPro for a started payment and reports what the SDK said.
 * → toPayStatus. If the report can't reach the server, the answer is
 * "pending" with the booking as it was, and the result screen asks again.
 * A checkout closed before any payment started shows as failed (closedUnpaid).
 */
export async function checkout({booking, payment}, extra = {}) {
  await remember(booking, extra);
  // The launch check stays off this booking while PayU is open and for a few
  // seconds after, until the result screen claims it (no second banner when
  // the guest comes back from a UPI app).
  const release = own(booking.id);
  try {
    const signPath = hashPath(payment.sdk);
    const sdk = await openPayU(payment, {signHash: body => request('POST', signPath, {body})});
    if (__DEV__) {
      console.log('[bookfrac] sdk', sdk?.event, booking.id);
    }
    try {
      const st = await sendPaymentResult(booking.id, payment.attemptId, sdk);
      return closedUnpaid(sdk, {...st, booking: st.booking || booking});
    } catch (e) {
      return closedUnpaid(sdk, {next: 'pending', shouldPoll: true, pollAfterMs: 3000, booking});
    }
  } finally {
    setTimeout(release, 5000);
  }
}

// ---------------------------------------------------------------------------
// Bookings this phone started and hasn't shown the end of.

const KEY = 'bf:open';
const DAY = 24 * 60 * 60 * 1000;
const owned = new Map(); // id → screens showing it
let chain = Promise.resolve();

const readOpen = () =>
  AsyncStorage.getItem(KEY)
    .then(s => (s ? JSON.parse(s) : {}))
    .catch(() => ({}));
function edit(fn) {
  chain = chain
    .then(readOpen)
    .then(all => AsyncStorage.setItem(KEY, JSON.stringify(fn(all) || all)))
    .catch(() => {});
  return chain;
}

/** Keeps a started booking until its end has been shown. */
export function remember(booking, {property} = {}) {
  if (!booking?.id) {
    return Promise.resolve();
  }
  return edit(all => {
    all[booking.id] = {name: booking.propertyName || property?.name || '', propertyId: booking.propertyId || property?._id || '', at: Date.now()};
  });
}

/** The guest has seen how it ended. */
export const forget = id =>
  edit(all => {
    delete all[id];
  });

/** A screen showing this booking: the launch check leaves it alone. → release */
export function own(id) {
  owned.set(id, (owned.get(id) || 0) + 1);
  return () => {
    const n = (owned.get(id) || 1) - 1;
    n > 0 ? owned.set(id, n) : owned.delete(id);
  };
}

let running = null;
/**
 * On launch and on every return to the app: asks about each open booking no
 * screen shows. → news [{id, next, name, booking}] for the ones that settled.
 * Still pending stays open (a day at most).
 */
export function recoverFracBookings() {
  if (!running) {
    running = (async () => {
      await chain;
      const all = await readOpen();
      const news = [];
      for (const [id, e] of Object.entries(all)) {
        if (owned.has(id)) {
          continue;
        }
        try {
          const st = await getPaymentStatus(id);
          if (st.next === 'pending') {
            if (Date.now() - (e.at || 0) > DAY) {
              await forget(id);
            }
            continue;
          }
          await forget(id);
          news.push({id, next: st.next, name: st.booking?.propertyName || e.name, booking: st.booking});
        } catch (err) {
          if ([403, 404, 410].includes(err?.status)) {
            await forget(id);
          }
        }
      }
      return news;
    })().finally(() => {
      running = null;
    });
  }
  return running;
}

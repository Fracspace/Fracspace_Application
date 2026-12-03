// Starts a PayU payment with the legacy helper and payload (Screen/Book.js).
// The gateway page (legacy PaymentPage) verifies and records the booking.
import {PaymentPayU} from '@legacy/index';
import {withTimeout} from '@features/home';
import {newTxnId, payuPayload} from './logic';

const INITIATE_TIMEOUT_MS = 20000;

/** → {form, txnid}; throws an Error whose message is the backend's. */
export async function initiatePayment({amount, userName, email, phone}) {
  const txnid = newTxnId();
  const payload = JSON.stringify(payuPayload({amount, txnid, userName, email, phone}));
  const {data: res} = await withTimeout(PaymentPayU(payload), INITIATE_TIMEOUT_MS);
  if (res?.success && res?.form) {
    return {form: res.form, txnid};
  }
  const e = new Error(res?.message || 'Unable to initiate payment');
  e.gateway = true;
  throw e;
}

// Wallet endpoints, token calls (release pass 2). Same payloads and order as
// WalletAmount.js, minus the email: the server reads the user from the login
// token. All under /users/me:
//   GET  /wallet  (old getWalletInfoByEmail)   GET /wallet/transactions
//   POST /wallet/primary-account {accountNumber}   POST /wallet/withdrawals {amount}
//   POST /wallet/bank-accounts {bankDetails}
//   PUT  /wallet/bank-accounts {accountNumber, bankDetails (changes only), otp}  (29 Dec 2026)
//   POST /otp/phone/send|verify, /otp/email/send|verify (to the account's own phone / email)
import {request} from '@services/http/client';
import {isNoWallet, otpChannel, walletInfoOf, walletNoteOf, walletTransactionsOf, withdrawalBody} from './logic';

const TIMEOUT_MS = 15000;
const post = (path, body) => request('POST', `/users/me${path}`, {body, timeout: TIMEOUT_MS});

/** The server's message from an ApiError, an axios error or a plain Error. */
export const errorText = (e, fallback = 'Something went wrong. Please try again.') => e?.response?.data?.message || e?.message || fallback;

// No wallet yet (404): shown as an empty wallet (₹0, no payouts, withdraw off).
const orEmpty = empty => e => {
  if (isNoWallet(e)) {
    return empty;
  }
  throw e;
};

export async function fetchWallet() {
  const [info, tx] = await Promise.all([
    // The API's default order, shown as-is (owner, 7 Dec 2026; the old app
    // did the same).
    request('GET', '/users/me/wallet', {timeout: TIMEOUT_MS}).then(walletInfoOf, orEmpty(null)),
    request('GET', '/users/me/wallet/transactions', {timeout: TIMEOUT_MS}).then(walletTransactionsOf, orEmpty([])),
  ]);
  return {info, transactions: tx};
}

/**
 * The admin's Wallet note (payout delays, bank holidays), from
 * GET /app/notes?screen=wallet (needs only x-api-key; the usual headers are
 * fine). → message or null when it is off, empty or the call fails.
 */
export async function fetchWalletNote() {
  return walletNoteOf(await request('GET', '/app/notes', {params: {screen: 'wallet'}, timeout: TIMEOUT_MS}));
}

/**
 * Request a withdrawal to `account`. A different selection is still made
 * primary first (legacy handleOldBankAccount), so the flow behaves as before;
 * `accountNumber` also names the account on the request, so the server pays
 * the chosen one even if that switch is slow to land.
 */
export async function requestWithdrawal(amount, account) {
  if (account && !account.primary) {
    await post('/wallet/primary-account', {accountNumber: account.number});
  }
  try {
    return await post('/wallet/withdrawals', withdrawalBody(amount, account));
  } catch (e) {
    // No answer (timeout or the connection dropped): the server may still
    // have made the withdrawal, so the app must not offer to send it again.
    if (e?.status === 0) {
      e.unsure = true;
    }
    throw e;
  }
}

/** Sends the OTP that protects adding a bank account. `phone` only picks the channel. → 'sms' | 'email' */
export async function sendAccountOtp(phone) {
  const channel = otpChannel(phone);
  if (channel === 'sms') {
    await post('/otp/phone/send', {});
  } else {
    await post('/otp/email/send', {isWalletTransaction: true});
  }
  return channel;
}

/** Verifies the OTP, then saves the account to the wallet. */
export async function verifyAndAddAccount({phone, otp, account}) {
  if (otpChannel(phone) === 'sms') {
    await post('/otp/phone/verify', {otp});
  } else {
    await post('/otp/email/verify', {otp, isWalletTransaction: true});
  }
  return post('/wallet/bank-accounts', {
    bankDetails: {
      accountHolderName: account.name.trim(),
      accountNumber: account.number,
      ifscCode: account.ifsc.toUpperCase(),
      bankName: account.bank.trim(),
      branch: '',
      upiId: '',
    },
  });
}

/**
 * Corrects a saved account (guide, 29 Dec 2026). The code goes inside the PUT:
 * never call /otp/.../verify first, that uses the code up (otp_invalid).
 * → {bankAccount, bankDetails, bankDetailsList, withdrawalsUpdated, withdrawalsBeingPaid}
 */
export function updateAccount({accountNumber, bankDetails, otp}) {
  return request('PUT', '/users/me/wallet/bank-accounts', {body: {accountNumber, bankDetails, otp}, timeout: TIMEOUT_MS});
}

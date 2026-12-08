// Wallet endpoints, token calls (release pass 2). Same payloads and order as
// WalletAmount.js, minus the email: the server reads the user from the login
// token. All under /users/me:
//   GET  /wallet  (old getWalletInfoByEmail)   GET /wallet/transactions
//   POST /wallet/primary-account {accountNumber}   POST /wallet/withdrawals {amount}
//   POST /wallet/bank-accounts {bankDetails}
//   POST /otp/phone/send|verify, /otp/email/send|verify (to the account's own phone / email)
import {request} from '@services/http/client';
import {GetCarousel} from '@legacy/index';
import {otpChannel, walletInfoOf, walletNoteOf, walletTransactionsOf, withdrawalBody} from './logic';

const TIMEOUT_MS = 15000;
const post = (path, body) => request('POST', `/users/me${path}`, {body, timeout: TIMEOUT_MS});

/** The server's message from an ApiError, an axios error or a plain Error. */
export const errorText = (e, fallback = 'Something went wrong. Please try again.') => e?.response?.data?.message || e?.message || fallback;

export async function fetchWallet() {
  const [info, tx] = await Promise.all([
    // The API's default order, shown as-is (owner, 7 Dec 2026; the old app
    // did the same).
    request('GET', '/users/me/wallet', {timeout: TIMEOUT_MS}).then(walletInfoOf),
    request('GET', '/users/me/wallet/transactions', {timeout: TIMEOUT_MS}).then(walletTransactionsOf),
  ]);
  return {info, transactions: tx};
}

/**
 * The admin's Wallet note (payout delays, bank holidays). Still read from the
 * old getCarouselUi, which the new Home no longer calls; moves to the new API
 * when the backend serves it there. → message or null.
 */
export async function fetchWalletNote() {
  const res = await GetCarousel();
  return walletNoteOf(res?.data?.data);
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

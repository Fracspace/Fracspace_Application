// Wallet endpoints, token calls (release pass 2). Same payloads and order as
// WalletAmount.js, minus the email: the server reads the user from the login
// token. All under /users/me:
//   GET  /wallet  (old getWalletInfoByEmail)   GET /wallet/transactions
//   POST /wallet/primary-account {accountNumber}   POST /wallet/withdrawals {amount}
//   POST /wallet/bank-accounts {bankDetails}
//   POST /otp/phone/send|verify, /otp/email/send|verify (to the account's own phone / email)
import {request} from '@services/http/client';
import {otpChannel, walletInfoOf, walletTransactionsOf, withdrawalBody} from './logic';

const TIMEOUT_MS = 15000;
const post = (path, body) => request('POST', `/users/me${path}`, {body, timeout: TIMEOUT_MS});

/** The server's message from an ApiError, an axios error or a plain Error. */
export const errorText = (e, fallback = 'Something went wrong. Please try again.') => e?.response?.data?.message || e?.message || fallback;

export async function fetchWallet() {
  const [info, tx] = await Promise.all([
    // oldest_first gives a guaranteed order ("Last quarter" = the last one);
    // the screen lists them newest on top.
    request('GET', '/users/me/wallet', {params: {sort: 'oldest_first'}, timeout: TIMEOUT_MS}).then(walletInfoOf),
    request('GET', '/users/me/wallet/transactions', {timeout: TIMEOUT_MS}).then(walletTransactionsOf),
  ]);
  return {info, transactions: tx};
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
  return post('/wallet/withdrawals', withdrawalBody(amount, account));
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

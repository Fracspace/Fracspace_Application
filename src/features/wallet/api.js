// Wallet endpoints: the same calls, payloads and order as WalletAmount.js.
// Old axios helpers return {data}; every call identifies the user by email.
import {
  GetWalletInfo,
  GetWalletTransaction,
  RequestForWithdrawal,
  SendOtpForVerification,
  SendOtpForVerificationToEmail,
  SetPrimaryAccount,
  UploadBankData,
  VerifyOtp,
  VerifyOtpAndStoreMessageEmail,
} from '@legacy/index';
import {otpChannel, withdrawalBody} from './logic';

const body = o => JSON.stringify(o);

/** The server's message from an axios error or a {success:false} reply. */
export const errorText = (e, fallback = 'Something went wrong. Please try again.') => e?.response?.data?.message || e?.message || fallback;

async function ok(promise, fallback) {
  const {data} = await promise;
  if (data && data.success === false) {
    throw new Error(data.message || fallback);
  }
  return data;
}

export async function fetchWallet(email) {
  const [info, tx] = await Promise.all([
    // oldest_first: the board lists quarters oldest → newest and "Last
    // quarter" is the last one (the server's default stays newest-first).
    GetWalletInfo(body({email, sort: 'oldest_first'})).then(r => r.data?.data ?? null),
    GetWalletTransaction(body({email})).then(r => r.data?.transactions ?? []),
  ]);
  return {info, transactions: tx};
}

/**
 * Request a withdrawal to `account`. A different selection is still made
 * primary first (legacy handleOldBankAccount), so the flow behaves as before;
 * `accountNumber` also names the account on the request, so the server pays
 * the chosen one even if that switch is slow to land.
 */
export async function requestWithdrawal(email, amount, account) {
  if (account && !account.primary) {
    await ok(SetPrimaryAccount(body({email, accountNumber: account.number})), 'Couldn’t switch account');
  }
  return ok(RequestForWithdrawal(body(withdrawalBody(email, amount, account))), 'Couldn’t request withdrawal');
}

/** Sends the OTP that protects adding a bank account. → 'sms' | 'email' */
export async function sendAccountOtp(email, phone) {
  const channel = otpChannel(phone);
  if (channel === 'sms') {
    await SendOtpForVerification(body({phoneNumber: phone}));
  } else {
    await SendOtpForVerificationToEmail(body({email, isWalletTransaction: true}));
  }
  return channel;
}

/** Verifies the OTP, then saves the account to the wallet. */
export async function verifyAndAddAccount({email, phone, otp, account}) {
  const verified =
    otpChannel(phone) === 'sms'
      ? await ok(VerifyOtp(body({phoneNumber: phone, otp})), 'Incorrect OTP')
      : await ok(VerifyOtpAndStoreMessageEmail(body({email, otp, isWalletTransaction: true})), 'Incorrect OTP');
  if (!verified?.success) {
    throw new Error(verified?.message || 'Incorrect OTP');
  }
  return ok(
    UploadBankData(
      body({
        email,
        bankDetails: {
          accountHolderName: account.name.trim(),
          accountNumber: account.number,
          ifscCode: account.ifsc.toUpperCase(),
          bankName: account.bank.trim(),
          branch: '',
          upiId: '',
        },
      }),
    ),
    'Couldn’t save the account',
  );
}

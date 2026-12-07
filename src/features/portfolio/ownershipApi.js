// Exit and transfer: same payloads and order as Dashboard.js,
// MonthlyInsight.js and Transfer.js. OTP goes by SMS only to +91 numbers
// (13 chars), otherwise by email; `phone` only picks the channel.
//
// Token calls (release pass 2, under /users/me, no email sent):
//   POST /exit-feedback {propertyId, propertyName, responses}
//   POST /otp/phone/send|verify, /otp/email/send|verify (the account's own phone / email)
//   POST /transfers (old transferPropertyInvestment body)
// Exit by SMS stays on the old pair (sendConfirmationOTPToFractionalOwner,
// verifyOtpAndStoreMessageInExcustomerRecord): the backend built no token
// version of them. They send the phone number, never the email.
import {GetFeedbackFormForExit, SendConfirmationOTP, VerifyOtpAndStoreMessage} from '@legacy/index';
import {request} from '@services/http/client';
import {exitQuestionsOf, transferBody} from './logic';

const body = o => JSON.stringify(o);
export const channelFor = phone => (String(phone || '').startsWith('+91') && String(phone).length === 13 ? 'sms' : 'email');
export const errorText = (e, fallback = 'Something went wrong. Please try again.') => e?.response?.data?.message || e?.message || fallback;

const post = (path, data) => request('POST', `/users/me${path}`, {body: data, timeout: 15000});

async function ok(promise, fallback) {
  const {data} = await promise;
  if (!data?.success) {
    throw new Error(data?.message || fallback);
  }
  return data;
}

// ---- exit -------------------------------------------------------------------

/** Server-defined exit questions, mapped by exitQuestionsOf (logic.js). */
export async function fetchExitQuestions() {
  const {data} = await GetFeedbackFormForExit();
  return exitQuestionsOf(data?.data?.questions);
}

/** Saves the answers. Legacy ignored failures; here a failure stops before the OTP. */
export async function submitExitFeedback({propertyId, propertyName, questions, answers}) {
  const responses = questions
    .filter(q => String(answers[q.id] ?? '').trim())
    .map(q => ({questionId: q.id, question: q.question, answer: String(answers[q.id]).trim(), type: q.type === 'text' ? 'text' : 'single choice'}));
  await post('/exit-feedback', {propertyId, propertyName, responses});
}

export async function sendExitOtp({phone, propertyName}) {
  const channel = channelFor(phone);
  if (channel === 'sms') {
    await ok(SendConfirmationOTP(body({propertyName, phoneNumber: phone})), 'Couldn’t send the code');
  } else {
    await post('/otp/email/send', {propertyName});
  }
  return channel;
}

/** The verify call IS the exit submission (isExit: true). */
export async function verifyExit({phone, otp, propertyName, message}) {
  if (channelFor(phone) === 'sms') {
    return ok(VerifyOtpAndStoreMessage(body({phoneNumber: phone, otp, message, isExit: true, propertyName})), 'Incorrect code');
  }
  return post('/otp/email/verify', {otp, message, isExit: true, propertyName});
}

// ---- transfer ---------------------------------------------------------------

export async function sendTransferOtp({phone, propertyName}) {
  const channel = channelFor(phone);
  if (channel === 'sms') {
    await post('/otp/phone/send', {});
  } else {
    await post('/otp/email/send', {propertyName});
  }
  return channel;
}

/** Verify the OTP, then move the investment (two calls, like Transfer.js). */
export async function verifyAndTransfer({phone, otp, from, to}) {
  if (channelFor(phone) === 'sms') {
    await post('/otp/phone/verify', {otp, isTransfer: true, propertyName: from.name});
  } else {
    await post('/otp/email/verify', {otp, isTransfer: true, propertyName: from.name});
  }
  try {
    return await post('/transfers', transferBody(from, to));
  } catch (e) {
    throw new Error(e?.message || 'The code was accepted but the transfer failed. Please try again or call us.');
  }
}

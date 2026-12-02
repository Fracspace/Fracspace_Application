// Exit and transfer: same endpoints, payloads and order as Dashboard.js,
// MonthlyInsight.js and Transfer.js. OTP goes by SMS only to +91 numbers
// (13 chars), otherwise by email.
import {
  GetFeedbackFormForExit,
  SendConfirmationOTP,
  SendConfirmationOTPEmail,
  SubmitFeedbackForm,
  TransferProperty,
  TransferPropertyOTP,
  TransferPropertyOTPVerify,
  VerifyOtpAndStoreMessage,
  VerifyOtpAndStoreMessageEmail,
} from '@legacy/index';

const body = o => JSON.stringify(o);
export const channelFor = phone => (String(phone || '').startsWith('+91') && String(phone).length === 13 ? 'sms' : 'email');
export const errorText = (e, fallback = 'Something went wrong. Please try again.') => e?.response?.data?.message || e?.message || fallback;

async function ok(promise, fallback) {
  const {data} = await promise;
  if (!data?.success) {
    throw new Error(data?.message || fallback);
  }
  return data;
}

// ---- exit -------------------------------------------------------------------

/** Server-defined exit questions: [{id, question, type: 'choice'|'text', options, required}] */
export async function fetchExitQuestions() {
  const {data} = await GetFeedbackFormForExit();
  return (data?.data?.questions || []).map(q => ({
    id: q._id,
    question: q.question,
    type: String(q.type || '').toLowerCase().includes('text') ? 'text' : 'choice',
    options: q.options || [],
    required: !!q.required,
  }));
}

/** Saves the answers. Legacy ignored failures; here a failure stops before the OTP. */
export async function submitExitFeedback({user, email, propertyId, propertyName, questions, answers}) {
  const responses = questions
    .filter(q => String(answers[q.id] ?? '').trim())
    .map(q => ({questionId: q.id, question: q.question, answer: String(answers[q.id]).trim(), type: q.type === 'text' ? 'text' : 'single choice'}));
  const {data} = await SubmitFeedbackForm({userId: user?._id, email, phoneNumber: user?.phoneNumber, propertyId, propertyName, responses});
  if (data && data.success === false) {
    throw new Error(data.message || 'Couldn’t save your answers');
  }
}

export async function sendExitOtp({phone, email, propertyName}) {
  const channel = channelFor(phone);
  if (channel === 'sms') {
    await ok(SendConfirmationOTP(body({propertyName, phoneNumber: phone})), 'Couldn’t send the code');
  } else {
    await ok(SendConfirmationOTPEmail(body({propertyName, email})), 'Couldn’t send the code');
  }
  return channel;
}

/** The verify call IS the exit submission (isExit: true). */
export async function verifyExit({phone, email, otp, propertyName, message}) {
  if (channelFor(phone) === 'sms') {
    return ok(VerifyOtpAndStoreMessage(body({phoneNumber: phone, otp, message, isExit: true, propertyName})), 'Incorrect code');
  }
  return ok(VerifyOtpAndStoreMessageEmail(body({email, otp, message, isExit: true, propertyName})), 'Incorrect code');
}

// ---- transfer ---------------------------------------------------------------

export async function sendTransferOtp({phone, email, propertyName}) {
  const channel = channelFor(phone);
  if (channel === 'sms') {
    await ok(TransferPropertyOTP(body({phoneNumber: phone})), 'Couldn’t send the code');
  } else {
    await ok(SendConfirmationOTPEmail(body({propertyName, email})), 'Couldn’t send the code');
  }
  return channel;
}

/** Verify the OTP, then move the investment (two calls, like Transfer.js). */
export async function verifyAndTransfer({phone, email, otp, from, to}) {
  if (channelFor(phone) === 'sms') {
    await ok(TransferPropertyOTPVerify(body({phoneNumber: phone, otp, isTransfer: true, propertyName: from.name})), 'Incorrect code');
  } else {
    await ok(VerifyOtpAndStoreMessageEmail(body({email, otp, isTransfer: true, propertyName: from.name})), 'Incorrect code');
  }
  return ok(
    TransferProperty(body({email, fromPropertyId: from.id, fromPropertyName: from.name, toPropertyId: to._id, toPropertyName: to.name, action: 'transfer'})),
    'The code was accepted but the transfer failed. Please try again or call us.',
  );
}

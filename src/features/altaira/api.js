// Altaira enquiry: the same UploadEnquiry call and payload as the legacy
// LablePropertyDis form (message sent as typed, no prefix).
import {UploadEnquiry} from '@legacy/index';
import {withTimeout} from '@features/home';

export async function sendAltairaEnquiry({name, email, phone, message}) {
  const {data: res} = await withTimeout(UploadEnquiry(JSON.stringify({name, email, phoneNumber: phone, message})));
  if (!res?.success) {
    throw new Error(res?.message || 'Could not send the enquiry');
  }
  return true;
}

// Complimentary stay request: the legacy StayBooking helper Screen/Enquire.js
// used (it also records the lead), with a timeout.
import {StayBooking} from '@legacy/index';
import {withTimeout} from '@features/home';
import {stayPayload} from './logic';

export async function requestCompStay(input) {
  const {data: res} = await withTimeout(StayBooking(JSON.stringify(stayPayload(input))));
  if (!res?.success) {
    throw new Error(res?.message || 'Could not send your request');
  }
  return true;
}

// Complimentary stay request: the legacy StayBooking helper Screen/Enquire.js
// used (it also records the lead), with a timeout. Past requests come from
// GET /users/me/stay-requests (token, tracker row 23).
import {StayBooking} from '@legacy/index';
import {request} from '@services/http/client';
import {withTimeout} from '@features/home';
import {stayPayload, stayRequestsOf} from './logic';

export async function fetchStayRequests() {
  return stayRequestsOf(await request('GET', '/users/me/stay-requests', {timeout: 10000}));
}

export async function requestCompStay(input) {
  const {data: res} = await withTimeout(StayBooking(JSON.stringify(stayPayload(input))));
  if (!res?.success) {
    throw new Error(res?.message || 'Could not send your request');
  }
  return true;
}

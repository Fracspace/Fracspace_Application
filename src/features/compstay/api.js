// Complimentary stays, token calls: POST /users/me/stay-requests (the old
// bookYourFreeStays body minus email, release pass 2; logged as a
// stay_booking_request lead like the old helper) and GET /users/me/stay-requests
// (tracker row 23).
import {trackLead} from '@legacy/index';
import {request} from '@services/http/client';
import {stayAllowanceOf, stayPayload, stayRequestsOf} from './logic';

/** Whether to show complimentary stays and where (guide, 29 Dec 2026). → stayAllowanceOf */
export async function fetchStayAllowance() {
  return stayAllowanceOf(await request('GET', '/users/me/stay-allowance', {timeout: 10000}));
}

export async function fetchStayRequests() {
  return stayRequestsOf(await request('GET', '/users/me/stay-requests', {timeout: 10000}));
}

export async function requestCompStay(input) {
  await request('POST', '/users/me/stay-requests', {body: stayPayload(input), timeout: 10000});
  trackLead('stay_booking_request');
  return true;
}

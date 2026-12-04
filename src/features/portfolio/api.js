// Portfolio endpoints. GET /users/me/portfolio is a new token endpoint
// (tracker row 7), so it goes through the new-UI client. Exit and transfer
// keep their legacy helpers in ownershipApi.js.
import {request} from '@services/http/client';
import {portfolioOf} from './logic';

const TIMEOUT_MS = 10000;

/** → portfolioOf(data): per-holding figures, totals and payout history. */
export async function fetchPortfolio() {
  return portfolioOf(await request('GET', '/users/me/portfolio', {timeout: TIMEOUT_MS}));
}

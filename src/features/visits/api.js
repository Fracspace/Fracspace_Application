// Site visit history: the legacy helper Screen/Profile.js used (POST
// getSiteVisitDetails with the user's email), with a timeout.
import {SiteVisitHistory} from '@legacy/index';
import {withTimeout} from '@features/home';

export async function fetchSiteVisits(email) {
  const {data: res} = await withTimeout(SiteVisitHistory(JSON.stringify({email})));
  if (!res?.success) {
    throw new Error(res?.message || 'Could not load your site visits');
  }
  return Array.isArray(res.data) ? res.data : [];
}

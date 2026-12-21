// List a Property, token calls (live on apitest since 21 Dec 2026; backend
// answer doc "App spec 18-21 Dec 2026", section 6):
//   POST /users/me/property-listings             JSON → {id, reference, status, createdAt}
//   POST /users/me/property-listings/:id/media   multipart, field `file`, one file per call
// The listing goes first so the lead lands even if a video upload fails, and
// nothing is uploaded unless the listing was accepted. Errors come back as
// ApiError with the server's `message` and `errors` (field → text); 429 after
// 5 listings in 24 h. Logged as a property_listing lead.
import {trackLead} from '@legacy/index';
import {errText, request} from '@services/http/client';
import {listingPayload, uploadTimeout} from './logic';

export async function submitListing(form) {
  const res = await request('POST', '/users/me/property-listings', {body: listingPayload(form), timeout: 20000});
  trackLead('property_listing');
  return {id: res?.id || res?._id || null, reference: res?.reference || null};
}

/**
 * Uploads the media one by one. `onStep(done, total)` before each file.
 * Never throws: → {failed, error} (how many failed, and the first failure's
 * text). Stops after a 401/404: the rest would fail the same way.
 */
export async function uploadListingMedia(listingId, media, onStep) {
  if (!media.length) {
    return {failed: 0, error: null};
  }
  if (!listingId) {
    return {failed: media.length, error: null};
  }
  let failed = 0;
  let error = null;
  for (let i = 0; i < media.length; i += 1) {
    const m = media[i];
    onStep?.(i, media.length);
    const form = new FormData();
    form.append('file', {uri: m.uri, type: m.mime, name: m.name});
    try {
      await request('POST', `/users/me/property-listings/${encodeURIComponent(listingId)}/media`, {
        body: form,
        timeout: uploadTimeout(m),
        headers: {'Content-Type': 'multipart/form-data'},
      });
    } catch (e) {
      failed += 1;
      error = error || errText(e) || null;
      if (e?.status === 401 || e?.status === 404) {
        failed += media.length - i - 1;
        break;
      }
    }
  }
  return {failed, error};
}

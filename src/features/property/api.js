// Property endpoints: the same legacy axios helpers Property.js uses, with a
// timeout (they have none). Exchange rates come from GET /app/fx (the same
// table the old CardConverter read from open.er-api.com, served by our backend).
import {PropertyDetailsById, SiteVisit, UploadEnquiry} from '@legacy/index';
import {request} from '@services/http/client';
import {withTimeout} from '@features/home';
import {fxOf} from './logic';

/** GET getPropertyById/:id → the property, or throws. */
export async function fetchProperty(id) {
  const {data: res} = await withTimeout(PropertyDetailsById(id));
  if (!res?.property?._id) {
    throw new Error(res?.message || 'Property not found');
  }
  return res.property;
}

/**
 * POST users/site-visit, the old payload (`when` as the locale date and time
 * strings old builds and ops read) plus visitAt (ISO) and slot
 * (morning | afternoon | evening), tracker row 22.
 */
export async function requestSiteVisit({user, property, when, slot}) {
  const at = when.toLocaleString();
  const {data: res} = await withTimeout(
    SiteVisit(
      JSON.stringify({
        email: user.email,
        userName: user.name,
        propertyId: property?._id,
        propertyName: property?.name,
        price: property?.Price,
        FC_Price: property?.FC_Price,
        phoneNumber: user.phone,
        date: at,
        time: at,
        visitAt: when.toISOString(),
        slot,
      }),
    ),
  );
  if (res?.success === false) {
    throw new Error(res?.message || 'Could not schedule the visit');
  }
  return true;
}

/**
 * The enquiry form the old screen opened instead of Book for properties not
 * priced in INR (its message prefix kept as it was).
 */
export async function sendEnquiry({user, message}) {
  const {data: res} = await withTimeout(
    UploadEnquiry(
      JSON.stringify({
        name: user.name,
        email: user.email,
        phoneNumber: user.phone,
        message: `Enquiry for Altaira Villa. ${message}`,
      }),
    ),
  );
  if (!res || res.success === false) {
    throw new Error(res?.message || 'Could not send the enquiry');
  }
  return true;
}

let fxCache = null;

/**
 * Rates per 1 INR from our backend (GET /app/fx?base=INR, cached there for
 * 6 hours): {rates: {USD: 0.012, …}, stale}. A fresh table is kept for the
 * session; a stale one (`stale: true`, the source was down) is asked for again
 * next time.
 */
export async function fetchRates() {
  if (fxCache) {
    return fxCache;
  }
  const fx = fxOf(await request('GET', '/app/fx', {params: {base: 'INR'}, timeout: 10000}));
  if (!fx) {
    throw new Error('No rates');
  }
  if (!fx.stale) {
    fxCache = fx;
  }
  return fx;
}

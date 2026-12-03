// Property endpoints: the same legacy axios helpers Property.js uses, with a
// timeout (they have none). Exchange rates come from the public table the old
// CardConverter used.
import {PropertyDetailsById, SiteVisit, UploadEnquiry} from '@legacy/index';
import {withTimeout} from '@features/home';

/** GET getPropertyById/:id → the property, or throws. */
export async function fetchProperty(id) {
  const {data: res} = await withTimeout(PropertyDetailsById(id));
  if (!res?.property?._id) {
    throw new Error(res?.message || 'Property not found');
  }
  return res.property;
}

/** Same payload as the old screen; `when` is sent as date and time. */
export async function requestSiteVisit({user, property, when}) {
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

let ratesCache = null;

/** Rates per 1 INR ({USD: 0.012, …}); cached for the session. */
export async function fetchRates() {
  if (ratesCache) {
    return ratesCache;
  }
  const res = await withTimeout(fetch('https://open.er-api.com/v6/latest/INR'));
  const data = await res.json();
  if (!data?.rates?.USD) {
    throw new Error('No rates');
  }
  ratesCache = data.rates;
  return ratesCache;
}

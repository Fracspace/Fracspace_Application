// Saved (wishlisted) properties: same endpoints as Screen/Like.js.
import {DisLike, LikeData} from '@legacy/index';
import {priceLabel} from '@utils/money';

/** Resort vs home, for the filter chips (best effort from the property's type). */
function kindOf(p) {
  const t = `${p.type || ''} ${p.propertyType || ''} ${p.name || ''}`.toLowerCase();
  return /resort|villa|cottage|hotel|stay/.test(t) ? 'resort' : 'home';
}

function normalise(p) {
  const left = Number(p.AvailableFractions);
  return {
    id: p._id,
    name: p.name || 'Property',
    city: p.city || p.location || p.Location || '',
    image: p.image?.Image1 || null,
    price: priceLabel(p.FC_Price),
    status: Number.isFinite(left) ? (left === 0 ? 'SOLD OUT' : `${left} FRAC${left === 1 ? '' : 'S'} LEFT`) : '',
    soldOut: left === 0,
    kind: kindOf(p),
    raw: p,
  };
}

/** Saved properties and the liked id list (kept in AppContext as LikeData, like the old screen). */
export async function fetchSaved(email) {
  const {data: res} = await LikeData(JSON.stringify({email}));
  if (!res?.success) {
    throw new Error(res?.message || 'Could not load saved properties');
  }
  return {items: (res.properties || []).map(normalise), likedIds: res.pIds || []};
}

export async function unsave(email, propertyId) {
  const {data: res} = await DisLike(JSON.stringify({email, propertyId}));
  if (!res?.success) {
    throw new Error(res?.message || 'Could not remove');
  }
  return true;
}

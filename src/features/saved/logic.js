// Saved (wishlisted) properties: response mapping. No React here.
import {priceLabel} from '@utils/money';

/** Resort vs home, for the filter chips (best effort from the property's type). */
function kindOf(p) {
  const t = `${p.type || ''} ${p.propertyType || ''} ${p.name || ''}`.toLowerCase();
  return /resort|villa|cottage|hotel|stay/.test(t) ? 'resort' : 'home';
}

export function savedCard(p) {
  const left = p.AvailableFractions == null ? NaN : Number(p.AvailableFractions);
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

/**
 * GET /users/me/saved-properties answers like the old interestedProperties:
 * {properties: [...], pIds: [...]} (at the top level or inside `data`).
 * → {items, likedIds}
 */
export function savedOf(data) {
  const d = data && typeof data === 'object' ? data : {};
  const props = Array.isArray(d.properties) ? d.properties : [];
  return {
    items: props.filter(p => p && typeof p === 'object' && p._id).map(savedCard),
    likedIds: Array.isArray(d.pIds) ? d.pIds.filter(Boolean) : [],
  };
}

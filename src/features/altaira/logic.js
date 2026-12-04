// Shapes the Altaira record (GET /api/v1/altaira/getAllProperties, the same
// list the legacy LableProperty / LablePropertyDis screens use) for the
// AltairaV2B board. The fields added on 3 Dec 2026 (numbers, imageCaptions,
// Benefits[].description, shareUrl, highlight kind / distance / travel time,
// amenity icons) are shown only when sent; nothing is made up.

const clean = v => (v == null ? '' : String(v).trim());

/** Drops a leading emoji and space ("💰 Up to 20% ROI" → "Up to 20% ROI"). */
export function stripEmoji(text) {
  return clean(text)
    .replace(/^[^A-Za-z0-9₹]+/, '') // no \p{…}: keep the regex simple for Hermes
    .trim();
}

/** "Altaira By Fracspace" → {title: 'Altaira', sub: 'by Fracspace'}. */
export function splitName(name) {
  const n = clean(name);
  const m = /^(.*?)\s+(by\s+.+)$/i.exec(n);
  if (!m) {
    return {title: n, sub: ''};
  }
  return {title: m[1], sub: m[2].replace(/^by/i, 'by')};
}

/** Last part of "Bulathkohupitiya, Sri Lanka" → "SRI LANKA". */
export const countryOf = location => clean(location).split(',').pop().trim().toUpperCase();

/** First `max` characters on a word boundary, with "…". */
export function shortText(text, max = 150) {
  const t = clean(text);
  if (t.length <= max) {
    return t;
  }
  const cut = t.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:–-]+$/, '')}…`;
}

const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const httpsUrl = v => (/^https:\/\//.test(clean(v)) ? clean(v) : null);

/** 5000000 → "50,00,000" (Indian grouping, by hand: Hermes toLocaleString is unreliable). */
function groupIN(n) {
  const s = String(Math.trunc(Math.abs(n)));
  return s.length <= 3 ? s : `${s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${s.slice(-3)}`;
}

/** "airport" / "railway_station" → "Airport" / "Railway station". */
const kindLabel = k => {
  const t = clean(k).replace(/[_-]+/g, ' ').toLowerCase();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
};

/** locationHighlights[] → cards; kind, distance (distanceKm) and travel time only when sent. */
export function highlightsOf(list) {
  return (Array.isArray(list) ? list : [])
    .filter(h => clean(h?.name))
    .map(h => {
      const km = num(h.distanceKm);
      return {
        name: clean(h.name),
        image: clean(h.image) || null,
        kind: kindLabel(h.kind),
        dist: km != null && km >= 0 ? `${Math.round(km * 10) / 10} km` : '',
        time: clean(h.travelTime),
      };
    });
}

/** DistinctiveAmenities[] → tiles; the monochrome `icon` wins over the old `image`. */
export function amenitiesOf(list) {
  return (Array.isArray(list) ? list : [])
    .filter(a => clean(a?.name))
    .map(a => {
      const image = httpsUrl(a.icon) || clean(a.image) || null;
      return {name: clean(a.name), image, svg: !!image && /\.svg(\?|#|$)/i.test(image)};
    });
}

/**
 * Captions for the gallery, one per image (''= none). imageCaptions may be a
 * list in gallery order or an object keyed like `image` (Image1, Image2 …).
 */
export function captionsFor(image, captions) {
  const keys = Object.keys(image || {}).filter(k => typeof image[k] === 'string' && image[k]);
  if (Array.isArray(captions)) {
    return keys.map((_, i) => clean(captions[i]));
  }
  if (captions && typeof captions === 'object') {
    return keys.map(k => clean(captions[k]));
  }
  return keys.map(() => '');
}


/** FC_Price as the legacy screen printed it ("₹ 50,00,000"), or ''. */
export function rupees(v) {
  const s = clean(v);
  return s ? `₹${s.replace(/^₹\s*/, '')}` : '';
}

export function toAltaira(p) {
  if (!p) {
    return null;
  }
  const {title, sub} = splitName(p.name);
  const images = Object.values(p.image || {}).filter(x => typeof x === 'string' && x);
  const n = p.numbers || {};
  // `numbers` when the backend could read them, else the old text as before.
  const returnsPct = num(n.returnsUpToPct);
  const returnsText = returnsPct != null ? `Up to ${returnsPct}%` : stripEmoji(p.Type);
  const returns = returnsText.replace(/\s*ROI$/i, '');
  const investors = Number.isFinite(Number(p.TotalFractions)) && clean(p.TotalFractions) !== '' ? Number(p.TotalFractions) : null;
  const minNum = num(n.minInvestment) ?? num(n.fcPrice);
  const minInvestment = minNum != null ? `₹${groupIN(minNum)}` : rupees(p.FC_Price);
  const lockMonths = num(n.lockInMonths);
  const lockIn = lockMonths != null ? `${lockMonths} ${lockMonths === 1 ? 'Month' : 'Months'}` : clean(p.Communitylink);
  const stats = [
    minInvestment && {label: 'Min. investment', value: minInvestment},
    returns && {label: 'Annual returns', value: returns, positive: true},
    lockIn && {label: 'Lock-in', value: lockIn.toLowerCase()},
    investors != null && {label: 'Investors', value: `${investors} global`},
  ].filter(Boolean);
  const details = [
    clean(p.P_Type) && {label: 'Property type', value: clean(p.P_Type)},
    clean(p.area) && {label: 'Total area', value: clean(p.area)},
    minInvestment && {label: 'Minimum investment', value: minInvestment},
    returnsText && {label: 'Annual returns', value: returnsText, positive: true},
    lockIn && {label: 'Lock-in period', value: lockIn},
    investors != null && {label: 'Total investors', value: `${investors} Global Investors`},
  ].filter(Boolean);
  return {
    id: p._id,
    raw: p,
    name: clean(p.name),
    title,
    sub,
    country: countryOf(p.Location || p.city),
    location: clean(p.Location || p.city),
    tagline: clean(p.cardDescription),
    video: clean(p.headerVideo) || null,
    images,
    captions: captionsFor(p.image, p.imageCaptions),
    poster: images[0] || null,
    shareUrl: httpsUrl(p.shareUrl),
    description: clean(p.Description),
    amenities: amenitiesOf(p.DistinctiveAmenities),
    stats,
    details,
    benefits: (Array.isArray(p.Benefits) ? p.Benefits : [])
      .filter(b => clean(b?.name))
      .map(b => ({name: clean(b.name), image: clean(b.image) || null, description: clean(b.description)})),
    locationImage: clean(p.LocationImage) || null,
    highlights: highlightsOf(p.locationHighlights),
    sustainImage: clean(p.CarpetArea) || null,
  };
}

/** The legacy list holds one record today; pick the one asked for, else the first. */
export function pickAltaira(list, wanted) {
  const arr = Array.isArray(list) ? list : [];
  if (wanted?._id) {
    return arr.find(x => x?._id === wanted._id) || wanted;
  }
  return arr[0] || null;
}

// Shapes the Altaira record (GET /api/v1/altaira/getAllProperties, the same
// list the legacy LableProperty / LablePropertyDis screens use) for the
// AltairaV2B board. Board facts the backend doesn't send (travel times,
// gallery captions, "why invest" sub-lines) are left out, not made up.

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

const named = list => (Array.isArray(list) ? list.filter(x => clean(x?.name)).map(x => ({name: clean(x.name), image: clean(x.image) || null})) : []);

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
  const returns = stripEmoji(p.Type);
  const investors = Number.isFinite(Number(p.TotalFractions)) && clean(p.TotalFractions) !== '' ? Number(p.TotalFractions) : null;
  const minInvestment = rupees(p.FC_Price);
  const lockIn = clean(p.Communitylink);
  const stats = [
    minInvestment && {label: 'Min. investment', value: minInvestment},
    returns && {label: 'Annual returns', value: returns.replace(/\s*ROI$/i, ''), positive: true},
    lockIn && {label: 'Lock-in', value: lockIn.toLowerCase()},
    investors != null && {label: 'Investors', value: `${investors} global`},
  ].filter(Boolean);
  const details = [
    clean(p.P_Type) && {label: 'Property type', value: clean(p.P_Type)},
    clean(p.area) && {label: 'Total area', value: clean(p.area)},
    minInvestment && {label: 'Minimum investment', value: minInvestment},
    returns && {label: 'Annual returns', value: returns, positive: true},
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
    poster: images[0] || null,
    description: clean(p.Description),
    amenities: named(p.DistinctiveAmenities),
    stats,
    details,
    benefits: named(p.Benefits),
    locationImage: clean(p.LocationImage) || null,
    highlights: named(p.locationHighlights),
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

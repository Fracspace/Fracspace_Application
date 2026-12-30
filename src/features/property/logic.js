// Pure logic for the property listing and detail screens (tested in
// __tests__/propertyLogic.test.js). Input is a getPropertyDetails /
// getPropertyById item. Money the backend doesn't send is left empty so the
// screen hides it (product rule), never filled in from another figure.
import {groupIN, inrOrText, isNumeric} from '@utils/money';
import {BRANDS, brandOf, titleCase} from '@features/home';

const str = v => String(v ?? '').replace(/\s+/g, ' ').trim();

const toInt = v => {
  const n = Number(String(v ?? '').replace(/[^\d.-]/g, ''));
  return String(v ?? '').trim() !== '' && Number.isFinite(n) ? n : null;
};

/** "1,40,00,000 " / 22500000 → "₹1,40,00,000"; empty or non-numeric → "". */
export function money(v) {
  const s = str(v);
  return s && isNumeric(s.replace(/[₹\s]/g, '')) ? inrOrText(s) : '';
}

/** A `numbers` block value: a finite number, else null (the backend sends null when it can't read one). */
export const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/**
 * One money figure: the backend's `numbers` value when it is a number, else
 * today's display string (Price, FC_Price …) exactly as before.
 */
export const pickMoney = (n, text) => (num(n) != null ? num(n) : text);

const BADGES = [
  {key: 'hot', label: 'HOT PROPERTY'},
  {key: 'coming_soon', label: 'COMING SOON'},
];

/** `badges` → the board's chips, in a fixed order; unknown values are ignored. */
export function badgesOf(p) {
  const have = new Set(Array.isArray(p?.badges) ? p.badges : []);
  return BADGES.filter(b => have.has(b.key));
}

/** Global = the old listing's "International" tab; everything else is Domestic. */
export const regionOf = p => (p?.country === 'International' || p?.PropertyType === 'International-Villa' ? 'global' : 'dom');

export const fracsLeftOf = p => toInt(p?.AvailableFractions);

export const isSoldOut = p => fracsLeftOf(p) === 0;

/** The `.pcard` model for one listing row. */
export function toListingCard(p) {
  const left = fracsLeftOf(p);
  const n = p?.numbers || {};
  return {
    id: p?._id,
    name: titleCase(p?.name) || 'Property',
    city: titleCase(str(p?.city).split(',')[0]),
    image: p?.image?.Image1 || null,
    total: money(pickMoney(n.price, p?.Price)),
    frac: money(pickMoney(n.fcPrice, p?.FC_Price)),
    badges: badgesOf(p),
    avail: left == null ? '' : String(left),
    area: str(p?.area),
    type: titleCase(str(p?.P_Type)),
    soldOut: left === 0,
    brand: brandOf(p),
    raw: p,
  };
}

const norm = s =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '');

/** Case-insensitive match on name, city and address (the old search fields). */
export function matchesQuery(p, q) {
  const want = norm(q).trim();
  if (!want) {
    return true;
  }
  return [p?.name, p?.city, p?.Location].some(f => norm(f).includes(want));
}

/** Distinct values of a field for the filter chips: [{key, label, count}], most common first. */
export function facets(list, field) {
  const map = new Map();
  (list || []).forEach(p => {
    const label = titleCase(str(p?.[field]).split(',')[0]);
    if (!label) {
      return;
    }
    const key = label.toLowerCase();
    const cur = map.get(key) || {key, label, count: 0};
    cur.count += 1;
    map.set(key, cur);
  });
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

const keyOf = (p, field) => titleCase(str(p?.[field]).split(',')[0]).toLowerCase();

/**
 * The listing: one region, search, type / city filters. Properties with fracs
 * left come first, sold-out ones after (the old screen's two blocks), each in
 * the backend's `num` order.
 */
/** ListingV2B's brand chips: All, then Dreamscape / Fracspace when the region has both (one alone filters nothing). */
export function brandChips(list) {
  const n = {dreamscape: 0, fracspace: 0};
  (Array.isArray(list) ? list : []).forEach(p => {
    const b = brandOf(p);
    if (b) {
      n[b] += 1;
    }
  });
  if (!n.dreamscape || !n.fracspace) {
    return [];
  }
  return [{key: 'all', label: 'All'}, ...Object.keys(BRANDS).map(k => ({key: k, label: BRANDS[k], count: n[k]}))];
}

export function listingOf(list, {region = 'dom', query = '', types = [], cities = [], brand = null} = {}) {
  const t = new Set(types);
  const c = new Set(cities);
  const rows = (Array.isArray(list) ? list : []).filter(
    p =>
      p &&
      regionOf(p) === region &&
      (!brand || brandOf(p) === brand) &&
      matchesQuery(p, query) && (!t.size || t.has(keyOf(p, 'P_Type'))) && (!c.size || c.has(keyOf(p, 'city'))),
  );
  const order = p => (Number.isFinite(Number(p.num)) ? Number(p.num) : Infinity);
  const byNum = (a, b) => order(a) - order(b);
  return [...rows.filter(p => !isSoldOut(p)).sort(byNum), ...rows.filter(isSoldOut).sort(byNum)].map(toListingCard);
}

export const listTitle = (region, filtered, brand = null) =>
  filtered ? 'Filtered properties' : BRANDS[brand] ? `${BRANDS[brand]} properties` : region === 'global' ? 'Around the world' : 'Across India';

// ---- property detail

/** "Kochi Airport, 73Kms" → {name: "Kochi Airport", dist: "73 km"}. */
export function splitHighlight(text) {
  const s = str(text);
  const m = s.match(/^(.*\S)\s*,\s*([\d.]+)\s*(k\.?m\.?s?|kms?|m|mins?|minutes?|hrs?|hours?)\.?$/i);
  if (!m) {
    return {name: s, dist: ''};
  }
  const unit = m[3].toLowerCase().replace(/\./g, '');
  const u = /^k/.test(unit) ? 'km' : /^min/.test(unit) ? 'min' : /^h/.test(unit) ? 'hr' : 'm';
  return {name: m[1], dist: `${m[2]} ${u}`};
}

const KM = v => `${Math.round(v * 10) / 10} km`;

/**
 * locationHighlights[] → the route stops. `kind`, `distanceKm` and
 * `travelTime` are shown only when sent; without distanceKm the distance is
 * read from the name as before ("Kochi Airport, 73Kms").
 */
export function highlightsOf(list) {
  return (Array.isArray(list) ? list : [])
    .filter(h => str(h?.name))
    .map(h => {
      const parsed = splitHighlight(h.name);
      const km = num(h.distanceKm);
      return {
        name: parsed.name,
        dist: km != null && km >= 0 ? KM(km) : parsed.dist,
        kind: titleCase(str(h.kind).replace(/[_-]+/g, ' ').toUpperCase()),
        time: str(h.travelTime),
        image: h.image || null,
      };
    });
}

const httpsUrl = v => (typeof v === 'string' && /^https?:\/\//.test(v.trim()) ? v.trim() : null);

/** DistinctiveAmenities[] → tiles; the monochrome `icon` wins over the old tinted `image`. */
export function amenitiesOf(list) {
  return (Array.isArray(list) ? list : [])
    .filter(a => str(a?.name))
    .map(a => {
      const icon = httpsUrl(a.icon) || httpsUrl(a.image);
      return {name: str(a.name), icon, svg: !!icon && /\.svg(\?|#|$)/i.test(icon)};
    });
}

/** propertyUpdates → status steps; `current` is the first step not yet done. */
export function statusSteps(updates) {
  const list = (Array.isArray(updates) ? updates : []).filter(u => str(u?.data));
  const firstOpen = list.findIndex(u => !u.completed);
  return list.map((u, i) => ({label: str(u.data), done: !!u.completed, current: i === firstOpen}));
}

/** Width (0–1) of the status line: up to the current step, or full when all are done. */
export function stepsProgress(steps) {
  if (!steps.length) {
    return 0;
  }
  const i = steps.findIndex(s => s.current);
  const at = i < 0 ? steps.length - 1 : i;
  return steps.length === 1 ? 1 : at / (steps.length - 1);
}

const ALTAIRA_CIRCLES = /^the 10 circles of altaira$/i;
const ALTAIRA_VILLA = /^altaira\s*[–-]\s*villa$/i;

export function imagesOf(p) {
  const img = p?.image;
  const list = Array.isArray(img) ? img : Object.values(img || {});
  return [...new Set(list.filter(u => typeof u === 'string' && /^https?:\/\//.test(u)))];
}

/** The detail screen's model. Missing figures are '' / null so their blocks hide. */
export function toDetail(p) {
  const left = fracsLeftOf(p);
  const total = toInt(p?.TotalFractions);
  const sold = total > 0 && left != null ? Math.min(100, Math.max(0, Math.round(((total - left) / total) * 100))) : null;
  const name = str(p?.name);
  const circles = ALTAIRA_CIRCLES.test(name);
  const inv = p?.investmentDetails?.show ? p.investmentDetails : null;
  const pct = toInt(inv?.broi?.percentage);
  const status = toInt(p?.PropertyStatus);
  const steps = statusSteps(p?.propertyUpdates);
  const n = p?.numbers || {};
  return {
    id: p?._id,
    name: titleCase(name) || 'Property',
    city: titleCase(str(p?.city).split(',')[0]),
    location: str(p?.Location),
    mapLink: str(p?.GoogleMapLink),
    mapImage: str(p?.LocationImage) || null,
    images: imagesOf(p),
    shareImage: str(p?.shareImage) || null,
    video: typeof p?.video?.Video1 === 'string' && p.video.Video1 ? p.video.Video1 : null,
    description: str(p?.Description),
    area: str(p?.area),
    type: titleCase(str(p?.P_Type)),
    layout: str(p?.Type),
    totalFracs: total,
    left,
    // The old screen hid availability for The 10 Circles and says "Villas" for Altaira – Villa.
    unit: ALTAIRA_VILLA.test(name) ? 'villas' : 'fracs',
    showAvailability: !circles && left != null && total > 0,
    soldPct: sold,
    status: status == null ? null : Math.min(100, Math.max(0, status)),
    steps,
    currency: str(p?.currencyType).toUpperCase() || 'INR',
    badges: badgesOf(p),
    // `numbers` when the backend could read the figure, else the old strings.
    money: {
      total: circles ? '' : pickMoney(n.price, str(p?.Price)),
      frac: pickMoney(n.fcPrice, str(p?.FC_Price)),
      spv: pickMoney(n.spv, str(p?.SPV)),
      booking: pickMoney(n.bookingAmount, str(p?.BookingAmt ?? p?.BookingAmount)),
    },
    yield: yieldOf(inv, pct, p?.yieldPct),
    plan: inv ? planOf(inv) : [],
    benefits: (p?.Benefits || []).filter(b => str(b?.name)).map(b => ({title: str(b.name), desc: str(b.description), icon: b.image || null})),
    amenities: amenitiesOf(p?.DistinctiveAmenities),
    highlights: highlightsOf(p?.locationHighlights),
    reviews: (p?.userReviews || []).filter(r => str(r?.review)).map(r => ({name: str(r.userName), text: str(r.review), rating: toInt(r.rating), image: r.userImage || null})),
    soldOut: left === 0,
    raw: p,
  };
}

/**
 * The yield card: investmentDetails.broi when shown (it has its own label and
 * note), else the spec's `yieldPct` (set by ops, often empty). Neither → null.
 */
function yieldOf(inv, broiPct, yieldPct) {
  if (inv && broiPct != null) {
    return {pct: broiPct, label: str(inv.broi.label) || 'Yield', tenure: str(inv.broi.tenure), note: str(inv.broi.description)};
  }
  const n = typeof yieldPct === 'number' ? yieldPct : toInt(yieldPct);
  return n != null && n > 0 ? {pct: n, label: 'yield', tenure: 'Annual', note: ''} : null;
}

/** investmentDetails rows the old screen showed (Altaira – Villa): label / value / note. */
function planOf(inv) {
  const rows = [];
  const add = (label, value, note) => str(value) && rows.push({label, value: str(value), note: str(note)});
  add('Product', inv.product, [inv.type, inv.positioning].map(str).filter(Boolean).join(' · '));
  add(str(inv.appreciation?.label) || 'Capital appreciation', inv.appreciation?.expectedUpside, [inv.appreciation?.entry, inv.appreciation?.duration].map(str).filter(Boolean).join(' · '));
  (Array.isArray(inv.paymentPlan) ? inv.paymentPlan : []).forEach(s => add(titleCase(str(s?.timeline)) || 'Payment', s?.amount, s?.description));
  add(titleCase(str(inv.exitType?.label)) || 'Exit type', inv.exitType?.type, inv.exitType?.duration);
  add(titleCase(str(inv.possession?.label)) || 'Possession', inv.possession?.estd, inv.possession?.description);
  return rows;
}

const SYMBOL = {INR: '₹', USD: '$', AED: 'د.إ', EUR: '€', LKR: 'Rs '};

/** 1234567.8 → "1,234,567.8" (Western grouping; Hermes toLocaleString is unreliable). */
function groupWest(n) {
  const fixed = Math.round(Math.abs(n) * 100) / 100;
  const [i, f] = String(fixed).split('.');
  return `${i.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${f ? `.${f.padEnd(2, '0')}` : ''}`;
}

/** GET /app/fx?base=INR → {rates, stale}; null when there is no USD rate to use. */
export function fxOf(data) {
  const rates = data?.rates;
  if (data?.base !== 'INR' || !rates || !(Number(rates.USD) > 0)) {
    return null;
  }
  return {rates, stale: data.stale === true};
}

/**
 * A backend amount in `from` currency, shown in `to` (rates: per 1 INR, from
 * GET /app/fx, the same table the old screen used). '' when the amount isn't a number
 * or the rate is missing.
 */
export function convertMoney(v, from = 'INR', to = 'INR', rates = {}) {
  const n = toInt(v);
  if (n == null || !isNumeric(str(v).replace(/[₹$\s]/g, ''))) {
    return '';
  }
  let inrValue = n;
  if (from !== 'INR') {
    const r = Number(rates?.[from]);
    if (!(r > 0)) {
      return '';
    }
    inrValue = n / r;
  }
  if (to === 'INR') {
    return `₹${groupIN(Math.round(inrValue))}`;
  }
  const r = Number(rates?.[to]);
  if (!(r > 0)) {
    return '';
  }
  return `${SYMBOL[to] || `${to} `}${groupWest(inrValue * r)}`;
}

/** The investment breakdown in the chosen currency; empty strings hide a tile. */
export function breakdown(d, to, rates) {
  const m = d?.money || {};
  return {
    total: convertMoney(m.total, 'INR', to, rates),
    frac: convertMoney(m.frac, 'INR', to, rates),
    spv: convertMoney(m.spv, 'INR', to, rates),
    booking: convertMoney(m.booking, d?.currency || 'INR', to, rates),
  };
}

/** "Read more" cut: whole words up to `max` characters. */
export function shortText(text, max = 150) {
  const s = str(text);
  if (s.length <= max) {
    return {text: s, cut: false};
  }
  const cut = s.slice(0, max).replace(/\s+\S*$/, '');
  return {text: `${cut}…`, cut: true};
}

// ---- site visit

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Slots the visit sheet offers, with the time sent to the API (user's choice, 3 Dec 2026). */
export const VISIT_SLOTS = [
  {key: 'morning', label: 'Morning', hour: 10},
  {key: 'afternoon', label: 'Afternoon', hour: 14},
  {key: 'evening', label: 'Evening', hour: 17},
];

const SLOT_KEYS = VISIT_SLOTS.map(s => s.key);

/**
 * Body for POST /users/me/site-visits: the old users/site-visit payload minus
 * email and phone (the server takes the account from the token). `date` /
 * `time` stay the locale string old builds and ops read; visitAt is ISO; slot
 * is sent only when it is morning, afternoon or evening.
 */
export function siteVisitBody({user, property, when, slot}) {
  const at = when.toLocaleString();
  const key = String(slot || '').toLowerCase();
  return {
    userName: user?.name,
    propertyId: property?._id,
    propertyName: property?.name,
    price: property?.Price,
    FC_Price: property?.FC_Price,
    date: at,
    time: at,
    visitAt: when.toISOString(),
    ...(SLOT_KEYS.includes(key) ? {slot: key} : {}),
  };
}

/** The next `n` days after `now`: [{key, dow, day, month, label, date}]. */
export function visitDays(now = new Date(), n = 7) {
  const out = [];
  for (let k = 1; k <= n; k++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k);
    out.push({
      key: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`,
      dow: DAY[d.getDay()],
      day: d.getDate(),
      month: MONTH[d.getMonth()],
      label: `${DAY[d.getDay()]}, ${d.getDate()} ${MONTH[d.getMonth()]}`,
      date: d,
    });
  }
  return out;
}

/** The chosen day at the slot's hour (local time). */
export function visitDate(day, slot) {
  const d = new Date(day.date);
  d.setHours(slot.hour, 0, 0, 0);
  return d;
}

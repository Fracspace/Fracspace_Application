// Pure portfolio helpers (no React, no network).

const num = v => {
  const s = String(v ?? '').replace(/[^\d.-]/g, '');
  const n = s === '' ? NaN : Number(s);
  return Number.isFinite(n) ? n : 0;
};

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/**
 * Parse a payout label into an Indian FY quarter when we can.
 * Handles "Q3 FY26", "Q3 FY 2025-26", "Q3 2025-26", "Oct-Dec 2025", "Oct – Dec 25".
 * → {fy: 2026 (FY ending year), q: 1-4} or null.
 */
export function parseQuarter(label) {
  const s = String(label || '').trim();
  let m = s.match(/Q([1-4])\s*(?:FY)?\s*'?(\d{2,4})(?:\s*[-–/]\s*(\d{2,4}))?/i);
  if (m) {
    const q = Number(m[1]);
    const end = m[3] ? Number(m[3]) : Number(m[2]);
    return {q, fy: end < 100 ? 2000 + end : end};
  }
  m = s.toLowerCase().match(/([a-z]{3})[a-z]*\s*[-–]\s*([a-z]{3})[a-z]*\s*'?(\d{2,4})/);
  if (m && MONTHS.includes(m[1])) {
    const startMonth = MONTHS.indexOf(m[1]); // 0 = Jan
    const yr = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
    const q = startMonth >= 3 ? Math.floor((startMonth - 3) / 3) + 1 : 4; // Apr–Jun = Q1 … Jan–Mar = Q4
    const fy = startMonth >= 3 ? yr + 1 : yr;
    return {q, fy};
  }
  // A single month: "Nov'24", "Nov 2024", "November 2024". Fracspace payout
  // quarters don't follow Apr–Mar, so this only places the payout in a
  // financial year; the label itself is shown as sent (monthOnly).
  m = s.toLowerCase().match(/^([a-z]{3})[a-z]*\s*['’]?\s*(\d{2}|\d{4})$/);
  if (m && MONTHS.includes(m[1])) {
    const month = MONTHS.indexOf(m[1]);
    const yr = Number(m[2]) < 100 ? 2000 + Number(m[2]) : Number(m[2]);
    return {q: month >= 3 ? Math.floor((month - 3) / 3) + 1 : 4, fy: month >= 3 ? yr + 1 : yr, month, monthOnly: true};
  }
  return null;
}

const FY_SHORT = fy => `FY${String(fy).slice(-2)}`;
const RANGES = ['Apr–Jun', 'Jul–Sep', 'Oct–Dec', 'Jan–Mar'];

/**
 * userDetails.QPaymentInfo [{lable|label, value}] → periods, oldest first.
 * Each: {label, short, range, amount}. Unparseable labels are shown as-is.
 */
export function quarterlySeries(qPaymentInfo = []) {
  return (qPaymentInfo || [])
    .map(x => {
      const raw = x?.label ?? x?.lable ?? '';
      const p = parseQuarter(raw);
      return {
        label: String(raw),
        short: p && !p.monthOnly ? `Q${p.q} ${FY_SHORT(p.fy)}` : String(raw),
        range: p && !p.monthOnly ? `${RANGES[p.q - 1]} ${String(p.q === 4 ? p.fy : p.fy - 1).slice(-2)}` : String(raw),
        month: p?.month ?? null,
        fy: p?.fy ?? null,
        q: p?.q ?? null,
        amount: num(x?.value),
      };
    })
    .sort((a, b) => (a.fy && b.fy ? a.fy - b.fy || a.q - b.q || (a.month ?? 0) - (b.month ?? 0) : 0));
}

/** Sum quarters into financial years (only if every label parsed). */
export function yearlySeries(quarters) {
  if (!quarters.length || quarters.some(q => !q.fy)) {
    return null;
  }
  const by = new Map();
  quarters.forEach(q => by.set(q.fy, (by.get(q.fy) || 0) + q.amount));
  return [...by.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([fy, amount]) => ({label: `FY ${fy - 1}–${String(fy).slice(-2)}`, short: `FY ${fy - 1}–${String(fy).slice(-2)}`, range: `FY ${String(fy - 1).slice(-2)}–${String(fy).slice(-2)}`, fy, amount}));
}

/** Pages of `size`, newest page first; each page oldest → newest. */
export function pages(series, size) {
  const out = [];
  for (let end = series.length; end > 0; end -= size) {
    out.push(series.slice(Math.max(0, end - size), end));
  }
  return out;
}

/** Donut arcs for a page: [{start, len}] in circumference units, 6pt gaps. */
export function arcs(page, C, gap = 6) {
  const total = page.reduce((s, p) => s + p.amount, 0);
  if (total <= 0) {
    return page.map(() => ({start: 0, len: 0}));
  }
  let acc = 0;
  return page.map(p => {
    const share = p.amount / total;
    const a = {start: acc * C, len: Math.max(0, share * C - gap)};
    acc += share;
    return a;
  });
}

/** "₹1.25 L" / "₹48.2K" (the board's compact earnings format). */
export function ek(v) {
  const n = num(v);
  if (n >= 1e5) {
    return `₹${(n / 1e5).toFixed(2)} L`;
  }
  return `₹${(n / 1e3).toFixed(1)}K`;
}

/** Active owned properties (legacy Owned.js filter) normalised for cards. */
export function holdingsOf(ownedProperties = []) {
  return (ownedProperties || [])
    .filter(o => o?.status === 'active')
    .map(o => {
      const d = o.propertyDetails || {};
      return {
        id: d._id || o.propertyId || o._id,
        name: d.name || 'Property',
        city: d.location || '',
        image: d.image?.Image1 || null,
        fracs: Array.isArray(o.totalSharesOwned) ? o.totalSharesOwned.length : 0,
        invested: num(o.totalInvestment),
        status: num(d.PropertyStatus),
        exit: o.exitStatus === 'requested' ? 'Exit request in process' : o.exitStatus === 'inProgress' ? 'Request in process' : null,
        raw: o,
      };
    });
}

/** Parse "dd-mm-yyyy", "dd/mm/yyyy" or ISO. */
export function parseDate(v) {
  if (!v) {
    return null;
  }
  const m = String(v).match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  const d = m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Years since the first frac was acquired (for the anniversary card). */
export function ownershipSince(owned) {
  const dates = (owned?.totalSharesOwned || []).map(s => parseDate(s?.installmentDateAndAmount?.[0]?.date)).filter(Boolean);
  if (!dates.length) {
    return null;
  }
  const since = new Date(Math.min(...dates.map(d => d.getTime())));
  const now = new Date();
  let years = now.getFullYear() - since.getFullYear();
  if (now.getMonth() < since.getMonth() || (now.getMonth() === since.getMonth() && now.getDate() < since.getDate())) {
    years -= 1;
  }
  return {since, years: Math.max(0, years)};
}

export const ordinal = n => (n % 100 >= 11 && n % 100 <= 13 ? 'TH' : ['TH', 'ST', 'ND', 'RD'][n % 10] || 'TH');
const WORDS = ['', 'one year', 'two years', 'three years', 'four years', 'five years'];
export const yearsWord = n => WORDS[n] || `${n} years`;

export const STAGES = [
  ['Approvals', 10],
  ['Structure', 40],
  ['Interiors', 75],
  ['Handover', 100],
];

/** Guest bookings from RentalData, with nights computed. */
export function bookingsOf(data = []) {
  return (data || []).map((b, i) => {
    const ci = parseDate(b.checkInDate);
    const co = parseDate(b.checkOutDate);
    const nights = ci && co ? Math.max(1, Math.round((co - ci) / 864e5)) : null;
    const words = String(b.guestName || 'Guest').trim().split(/\s+/);
    return {
      id: b._id || String(i),
      name: b.guestName || 'Guest',
      initials: words
        .slice(0, 2)
        .map(w => w[0] || '')
        .join('')
        .toUpperCase(),
      checkIn: ci,
      checkOut: co,
      nights,
      via: String(b.via || '').toUpperCase(),
      amount: num(b.rentalAmount),
    };
  });
}

/**
 * The backend's `location` is often a full address
 * ("265P+HX7, Panniyar P.O, …, Munnar, Kerala 685619"); cards show the town.
 */
export function shortCity(location) {
  const parts = String(location || '')
    .split(',')
    .map(p => p.replace(/\d{5,6}/g, '').trim())
    .filter(p => /^[A-Za-z][A-Za-z .'-]*$/.test(p));
  if (parts.length >= 2) {
    return parts[parts.length - 2];
  }
  return parts[0] || String(location || '').split(',')[0].trim();
}

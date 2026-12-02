// Rupee formatting (Indian digit grouping, lakh / crore short forms).

const toNumber = v => {
  if (typeof v === 'number') {
    return v;
  }
  const s = String(v ?? '').replace(/[^\d.-]/g, '');
  const n = s === '' ? NaN : Number(s); // Number('') is 0, not "no number"
  return Number.isFinite(n) ? n : NaN;
};

/** True when `v` is a plain number or a numeric string like "1,20,000". */
export const isNumeric = v => typeof v === 'number' || /^\s*-?[\d,.]+\s*$/.test(String(v ?? ''));

/**
 * 1234567 → "12,34,567" (Indian grouping). Done by hand: toLocaleString on
 * Android's Hermes doesn't reliably honour 'en-IN' and printed "62.657".
 */
export function groupIN(int) {
  const s = String(Math.trunc(Math.abs(int)));
  if (s.length <= 3) {
    return s;
  }
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

/** ₹1,20,000 (whole rupees unless `paise` is set). */
export function inr(v, {paise = false} = {}) {
  const n = toNumber(v);
  if (!Number.isFinite(n)) {
    return '';
  }
  const a = Math.abs(n);
  const whole = paise ? Math.floor(a) : Math.round(a);
  const frac = paise ? `.${String(Math.round((a - Math.floor(a)) * 100)).padStart(2, '0')}` : '';
  return `${n < 0 ? '−' : ''}₹${groupIN(whole)}${frac}`;
}

/** ₹10 L, ₹1.25 Cr, ₹48,000 — for cards and chips. */
export function inrShort(v) {
  const n = toNumber(v);
  if (!Number.isFinite(n)) {
    return '';
  }
  const a = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (a >= 1e7) {
    return `${sign}₹${+(a / 1e7).toFixed(2)} Cr`;
  }
  if (a >= 1e5) {
    return `${sign}₹${+(a / 1e5).toFixed(2)} L`;
  }
  return `${sign}₹${groupIN(Math.round(a))}`;
}

/** Formats a price the backend may send as a number or as display text. */
export const priceLabel = v => (v == null || v === '' ? '' : isNumeric(v) ? inrShort(v) : String(v));

/** Full rupee amount for numbers or "₹12,345"-style strings; other text passes through. */
export function inrOrText(v) {
  if (v == null || v === '') {
    return '';
  }
  const bare = String(v).replace(/[₹,\s]|Rs\.?/gi, '');
  return /^-?\d+(\.\d+)?$/.test(bare) ? inr(bare) : String(v);
}

// Pure Co-own Passport helpers (no React, no network).
//
// Product decisions: one stamp per active holding (the Portfolio card's
// rule), no tier, no rewards, no share (3 Dec 2026). The stamp's month is the
// day the holding was paid in full (portfolio fullyPaidAt, 29 Dec 2026), or
// its first payment while money is still due.
import {bookableUnowned, holdingsOf, ownershipSince, pctLabel, shortCity} from '@features/portfolio';

/**
 * The PassportV2B board's sixteen stamps (shape, ink, tilt), in board order.
 * Stamps without a backend recipe cycle through them by stamp order.
 */
export const STAMP_STYLES = [
  {shape: 'ring', ink: '#7F95FF', glow: '#9FB1FF', tilt: -8},
  {shape: 'ticket', ink: '#6FD1B5', glow: '#6FD1B5', tilt: 6},
  {shape: 'octagon', ink: '#F08A7A', glow: '#F08A7A', tilt: -4},
  {shape: 'sunburst', ink: '#F59EC0', glow: '#F59EC0', tilt: 5},
  {shape: 'hexagon', ink: '#C49BFF', glow: '#C49BFF', tilt: -6},
  {shape: 'notched-ticket', ink: '#7CC8F2', glow: '#7CC8F2', tilt: 3},
  {shape: 'shield', ink: '#E9C46A', glow: '#E9C46A', tilt: -7},
  {shape: 'dotted-frame', ink: '#FFC9A3', glow: '#FFC9A3', tilt: -5},
  {shape: 'oval', ink: '#B5E36B', glow: '#B5E36B', tilt: 6},
  {shape: 'arch', ink: '#FF9F43', glow: '#FF9F43', tilt: -3},
  {shape: 'scallop', ink: '#2DD4BF', glow: '#2DD4BF', tilt: 7},
  {shape: 'diamond', ink: '#CBD5E1', glow: '#CBD5E1', tilt: -6},
  {shape: 'ribbon', ink: '#F87171', glow: '#F87171', tilt: 4},
  {shape: 'rounded-square', ink: '#67E8F9', glow: '#67E8F9', tilt: -6},
  {shape: 'triangle', ink: '#E879F9', glow: '#E879F9', tilt: 5},
  {shape: 'dome', ink: '#FDE047', glow: '#FDE047', tilt: -4},
];

const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** A Date → {month: 'MAR · 2025' (on the stamp), monthLabel: 'Mar 2025' (under it)}; nulls without one. */
export function stampMonth(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return {month: null, monthLabel: null};
  }
  const m = MON[date.getMonth()];
  return {month: `${m} · ${date.getFullYear()}`, monthLabel: `${m.charAt(0)}${m.slice(1).toLowerCase()} ${date.getFullYear()}`};
}

const ROMAN = /^(i|ii|iii|iv|v|vi|vii|viii|ix|x)$/i;
const pad2 = n => String(n).padStart(2, '0');

/** "HILLTOP BY FRACSPACE" → "HILLTOP"; "FRACSPACE ABODE-I" → "ABODE-I"; "Altaira By Fracspace" → "Altaira". */
export function shortName(name) {
  const s = String(name || '')
    .replace(/\s*\bby\s+fracspace\b/gi, '')
    .replace(/^\s*fracspace\b[\s:–-]*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return s || String(name || '').trim();
}

/** Title-case an all-caps name, keeping roman numerals: "ABODE-I" → "Abode-I". Mixed case is kept. */
export function displayName(name) {
  const s = shortName(name);
  if (s !== s.toUpperCase()) {
    return s;
  }
  return s
    .split(/([\s–-]+)/)
    .map(w => (ROMAN.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join('');
}

/** The word printed on the stamp: "ABODE-I" → "ABODE I". */
export const stampWord = name =>
  shortName(name)
    .toUpperCase()
    .replace(/[–-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Font size that fits `text` into `width` SVG units. A glyph is taken as
 * 0.62em wide; `spacingEm` is the letter spacing in em (scale it with the size).
 */
export function fitFont(text, max, width, spacingEm = 0) {
  const n = String(text || '').length;
  if (!n) {
    return max;
  }
  const size = width / (n * 0.62 + (n - 1) * spacingEm);
  return Math.max(4, Math.min(max, Math.round(size * 10) / 10));
}

/** "Arjun Reddy" → "ARJUN R."; one word stays whole. */
export function holderName(name) {
  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) {
    return '';
  }
  const out = words.length > 1 ? `${words[0]} ${words[words.length - 1][0]}.` : words[0];
  return out.toUpperCase();
}

const MRZ_LEN = 44;
const mrzFill = s => (s.length >= MRZ_LEN ? s.slice(0, MRZ_LEN) : s + '<'.repeat(MRZ_LEN - s.length));

/** The decorative machine-readable strip: holder and stamp count only. */
export function mrzLines(name, count) {
  const who = String(name || '')
    .toUpperCase()
    .replace(/[^A-Z\s]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .join('<');
  return [mrzFill(`P<FRACSPACE<<${who}`), mrzFill(`FS<${pad2(count)}STAMPS<CO<OWNER`)];
}

/** "1 frac" / "3 fracs"; null when unknown. */
export const fracsLabel = n => (n > 0 ? `${n} frac${n === 1 ? '' : 's'}` : null);

/** The stamp's "Your share": "1 frac · 3.33%", either part alone, or null. */
export const shareLabel = (fracs, pct) => [fracsLabel(fracs), pctLabel(pct)].filter(Boolean).join(' · ') || null;

/**
 * How many "Invest to unlock" slots follow the stamps: finish the stamps' row
 * of three, then one more row.
 */
export const lockedSlots = stampCount => ((3 - (stampCount % 3)) % 3) + 3;

/** fullyPaidAt (ISO, 12:00 UTC) → Date, or null. */
export function paidInFull(v) {
  const d = typeof v === 'string' && v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
}

const earliest = (a, b) => (a && b ? (b < a ? b : a) : a || b);

/**
 * Passport contents from the session and the property list.
 * `verified` false → no stamps (legacy Portfolio rule: unverified users see
 * no holdings). One stamp per property: two holdings of the same property
 * add their fracs to one stamp. `recipes` (from cleanStamps) restyle the
 * stamps they name; the rest keep the default look.
 */
export function passportOf({ownedProperties, verified, properties, portfolio, recipes} = {}) {
  const holdings = verified ? holdingsOf(ownedProperties, portfolio) : [];
  const byId = new Map();
  holdings.forEach(h => {
    const key = String(h.propertyId);
    const prev = byId.get(key);
    const since = ownershipSince(h.raw)?.since || null;
    const paidOff = paidInFull(h.fullyPaidAt);
    if (prev) {
      // The earliest date of the property's holdings wins, for each kind.
      prev.since = earliest(prev.since, since);
      prev.paidOff = earliest(prev.paidOff, paidOff);
      prev.fracs += h.fracs;
      // Both percentages are needed for a sum; one missing hides it.
      prev.ownershipPct = prev.ownershipPct != null && h.ownershipPct != null ? prev.ownershipPct + h.ownershipPct : null;
    } else {
      byId.set(key, {...h, since, paidOff});
    }
  });
  const owned = [...byId.values()];
  const total = owned.length;
  const stamps = owned.map((h, i) =>
    withRecipe(
      {
        id: String(h.propertyId),
        name: h.name,
        label: displayName(h.name),
        word: stampWord(h.name),
        city: shortCity(h.city),
        fracs: h.fracs,
        ownershipPct: h.ownershipPct,
        // Paid in full (backend, 29 Dec); the first payment while money is still due.
        ...stampMonth(h.paidOff || h.since),
        page: pad2(i + 1),
        no: `${pad2(i + 1)} / ${pad2(total)}`,
        style: STAMP_STYLES[i % STAMP_STYLES.length],
        raw: h.raw,
      },
      recipeFor(recipes, h),
    ),
  );

  const ownedIds = new Set(stamps.map(s => s.id));
  // Only properties the user can buy into now (not sold out / coming soon / kiosk / Altaira).
  const locked = bookableUnowned(properties, ownedIds)
    .slice(0, lockedSlots(total))
    .map(p => ({
      id: String(p._id),
      label: displayName(p.name),
      image: p.image?.Image1 || null,
      property: p,
    }));

  return {stamps, locked};
}

// ---- stamp recipes: GET /app/stamps (backend doc 21 Dec 2026, section 5) ----

/** Shapes the backend may send (the board's sixteen); StampArt draws each. */
export const STAMP_SHAPES = STAMP_STYLES.map(st => st.shape);
export const LOGO_KINDS = ['mark', 'wordmark'];
export const TITLE_MAX = 16;
export const SUBTITLE_MAX = 24;
export const ARC_MAX = 48;

const HEX = /^#[0-9a-f]{6}$/i;
// PNG or WebP over https only (the backend refuses SVG; RN Image can't draw it).
const IMAGE_URL = /^https:\/\/[^\s]+$/i;

const cleanText = (v, max) => {
  const t = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
  return t ? t.slice(0, max).trim() : null;
};
const cleanUrl = v => (typeof v === 'string' && IMAGE_URL.test(v.trim()) && !/\.svg(\?|#|$)/i.test(v.trim()) ? v.trim() : null);

/**
 * One recipe → a safe recipe, or null when it can't be used (no propertyId,
 * switched off). Bad parts fall back one by one: an unknown shape, a bad
 * hex or a non-number tilt → the stamp's default for that part; a tilt
 * outside ±10 is clamped; long text is cut to 16 / 24 characters.
 */
export function cleanRecipe(r) {
  const propertyId = r?.propertyId != null && String(r.propertyId).trim() ? String(r.propertyId).trim() : null;
  if (!propertyId || r.active === false) {
    return null;
  }
  const tilt = typeof r.tilt === 'number' && Number.isFinite(r.tilt) ? Math.max(-10, Math.min(10, r.tilt)) : null;
  return {
    propertyId,
    order: typeof r.order === 'number' && Number.isFinite(r.order) ? r.order : 0,
    shape: STAMP_SHAPES.includes(r.shape) ? r.shape : null,
    ink: typeof r.ink === 'string' && HEX.test(r.ink.trim()) ? r.ink.trim().toUpperCase() : null,
    tilt,
    title: cleanText(r.title, TITLE_MAX),
    subtitle: cleanText(r.subtitle, SUBTITLE_MAX),
    arcText: cleanText(r.arcText, ARC_MAX),
    logoUrl: cleanUrl(r.logoUrl),
    // A one-colour logo is tinted to the ink; false keeps a multi-colour logo's own colours.
    logoTint: r.logoTint !== false,
    logoKind: LOGO_KINDS.includes(r.logoKind) ? r.logoKind : 'mark',
    imageUrl: cleanUrl(r.imageUrl),
  };
}

/**
 * GET /app/stamps data ({updatedAt, stamps: []}) → {updatedAt, recipes: {[propertyId]: recipe}}
 * for the content store, or null when the answer isn't usable (the store
 * then keeps what it has). The first recipe for a property wins.
 */
export function cleanStamps(data) {
  const list = Array.isArray(data) ? data : Array.isArray(data?.stamps) ? data.stamps : null;
  if (!list) {
    return null;
  }
  const recipes = {};
  list
    .map(cleanRecipe)
    .filter(Boolean)
    .sort((a, b) => a.order - b.order)
    .forEach(r => {
      if (!recipes[r.propertyId]) {
        recipes[r.propertyId] = r;
      }
    });
  return {updatedAt: typeof data?.updatedAt === 'string' ? data.updatedAt : null, recipes};
}

/** Nothing published yet: every stamp is the default. */
export const NO_RECIPES = {updatedAt: null, recipes: {}};

/** The recipe for a holding, matched on propertyId (never the name). */
export function recipeFor(recipes, holding) {
  const map = recipes?.recipes || recipes;
  if (!map || typeof map !== 'object') {
    return null;
  }
  const ids = [holding?.raw?.propertyId, holding?.propertyId, holding?.id].filter(v => v != null).map(String);
  for (const id of ids) {
    if (map[id]) {
      return map[id];
    }
  }
  return null;
}

/**
 * A default stamp restyled by its recipe. The default is kept as `base`, so
 * the drawing can fall back to it when the logo or the stamp image fails.
 */
export function withRecipe(stamp, recipe) {
  if (!recipe) {
    return stamp;
  }
  const ink = recipe.ink || stamp.style.ink;
  const glow = recipe.ink || stamp.style.glow;
  return {
    ...stamp,
    base: stamp,
    style: {shape: recipe.shape || stamp.style.shape, ink, glow, tilt: recipe.tilt ?? stamp.style.tilt},
    title: recipe.title,
    subtitle: recipe.subtitle,
    arcText: recipe.arcText,
    logoUrl: recipe.logoUrl,
    logoTint: recipe.logoTint,
    logoKind: recipe.logoKind,
    imageUrl: recipe.imageUrl,
  };
}

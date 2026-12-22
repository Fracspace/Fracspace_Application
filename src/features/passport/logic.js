// Pure Co-own Passport helpers (no React, no network).
//
// No backend sends stamps, dates, tiers or rewards (spec "Fields the Passport
// needs (Phase 4C)"). Product decision, 3 Dec 2026: one stamp per active
// holding (the Portfolio card's rule), no "stamped on" date, no tier, no
// rewards, no share.
import {holdingsOf, pctLabel, shortCity} from '@features/portfolio';

/** Board stamp looks, cycled by stamp order: Abode's ring, Hilltop's ticket, Altaira's octagon. */
export const STAMP_STYLES = [
  {shape: 'ring', ink: '#7F95FF', glow: '#9FB1FF', tilt: -8},
  {shape: 'ticket', ink: '#6FD1B5', glow: '#6FD1B5', tilt: 6},
  {shape: 'octagon', ink: '#F08A7A', glow: '#F08A7A', tilt: -4},
];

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
    const key = String(h.id);
    const prev = byId.get(key);
    if (prev) {
      prev.fracs += h.fracs;
      // Both percentages are needed for a sum; one missing hides it.
      prev.ownershipPct = prev.ownershipPct != null && h.ownershipPct != null ? prev.ownershipPct + h.ownershipPct : null;
    } else {
      byId.set(key, {...h});
    }
  });
  const owned = [...byId.values()];
  const total = owned.length;
  const stamps = owned.map((h, i) =>
    withRecipe(
      {
        id: String(h.id),
        name: h.name,
        label: displayName(h.name),
        word: stampWord(h.name),
        city: shortCity(h.city),
        fracs: h.fracs,
        ownershipPct: h.ownershipPct,
        page: pad2(i + 1),
        no: `${pad2(i + 1)} / ${pad2(total)}`,
        style: STAMP_STYLES[i % STAMP_STYLES.length],
        raw: h.raw,
      },
      recipeFor(recipes, h),
    ),
  );

  const ownedIds = new Set(stamps.map(s => s.id));
  const locked = (Array.isArray(properties) ? properties : [])
    .filter(p => p && p._id && !ownedIds.has(String(p._id)))
    .filter(p => Number(p.AvailableFractions) !== 0) // sold out can't be unlocked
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

/** Shapes the backend may send; StampArt draws each. */
export const STAMP_SHAPES = ['ring', 'ticket', 'octagon', 'scallop', 'hexagon', 'notched-ticket', 'shield', 'dotted-frame', 'oval'];
export const TITLE_MAX = 16;
export const SUBTITLE_MAX = 24;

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
    logoUrl: cleanUrl(r.logoUrl),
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
  const ids = [holding?.raw?.propertyId, holding?.id].filter(v => v != null).map(String);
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
    logoUrl: recipe.logoUrl,
    imageUrl: recipe.imageUrl,
  };
}

// ---- pressed-ink wear (owner's pick, 21 Dec 2026: "B · Pressed ink") ----

/* eslint-disable no-bitwise -- hashing and a seeded PRNG */
/** A small seeded random (mulberry32), so a stamp wears the same way every time. */
function seeded(seedText) {
  let h = 2166136261;
  const s = String(seedText || 'stamp');
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* eslint-enable no-bitwise */

const r1 = n => Math.round(n * 10) / 10;

/**
 * Where the ink didn't take, for a 100×100 stamp: fine pinholes, a few
 * larger pale patches (uneven pressure) and short scratches. Drawn as a mask
 * (black = no ink, grey = thin ink). Same seed → same wear.
 *   → {holes: [{x, y, r}], patches: [{x, y, rx, ry, a}], scratches: [{d, w}]}
 */
export function inkWear(seedText, {holes = 70, patches = 5, scratches = 4} = {}) {
  const rnd = seeded(seedText);
  return {
    holes: Array.from({length: holes}, () => ({x: r1(4 + rnd() * 92), y: r1(4 + rnd() * 92), r: r1(0.25 + rnd() * rnd() * 1.1)})),
    patches: Array.from({length: patches}, () => ({
      x: r1(10 + rnd() * 80),
      y: r1(10 + rnd() * 80),
      rx: r1(6 + rnd() * 10),
      ry: r1(3 + rnd() * 6),
      a: r1(0.18 + rnd() * 0.22), // how much ink is missing there
    })),
    scratches: Array.from({length: scratches}, () => {
      const x = 8 + rnd() * 84;
      const y = 8 + rnd() * 84;
      const len = 6 + rnd() * 14;
      const ang = rnd() * Math.PI;
      return {d: `M${r1(x)} ${r1(y)}L${r1(x + Math.cos(ang) * len)} ${r1(y + Math.sin(ang) * len)}`, w: r1(0.3 + rnd() * 0.5)};
    }),
  };
}

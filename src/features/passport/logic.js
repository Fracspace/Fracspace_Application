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
 * add their fracs to one stamp.
 */
export function passportOf({ownedProperties, verified, properties, portfolio} = {}) {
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
  const stamps = owned.map((h, i) => ({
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
  }));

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

// Pure link building for src/services/share (no native modules, so pure
// logic files and their tests can import it).

export const ONELINK_ID = 'OVdL';
export const ONELINK_HOST = 'fracspace.onelink.me';
export const ONELINK_BASE = `https://${ONELINK_HOST}/${ONELINK_ID}`;
export const SHORT_LINK_TIMEOUT_MS = 3000;
const TITLE_MAX = 60;
const DESC_MAX = 150;

export const str = v => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim());

/** Trim to `max` characters on a word boundary, with an ellipsis. */
export function clip(v, max) {
  const s = str(v);
  if (s.length <= max) {
    return s;
  }
  const cut = s.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–-]+$/, '')}…`;
}

/** A URL crawlers can fetch (public https), from a string or an `{uri}` image source. */
export function publicImage(v) {
  const s = str(typeof v === 'object' && v ? v.uri : v).replace(/ /g, '%20');
  return /^https:\/\/[^\s]+$/i.test(s) ? s : null;
}

// Our photos are phone originals (0.5–1.6 MB, 4032×3024); WhatsApp drops
// pictures that big and shows a text-only card. wsrv.nl (free, open-source
// image proxy) fetches the photo, crops it to 1200×630 and compresses it
// (~100 KB) when the preview is first fetched. If it's ever down, the card
// just has no picture. Swap this host for our own resizer if we add one.
export const RESIZER = 'https://wsrv.nl/';

/** The preview image: `v` resized to 1200×630 JPG through RESIZER, or null. */
export function previewImage(v) {
  const s = publicImage(v);
  if (!s || s.startsWith(RESIZER)) {
    return s;
  }
  return `${RESIZER}?url=${encodeURIComponent(s)}&w=1200&h=630&fit=cover&output=jpg&q=75`;
}

/**
 * Link params: routing first, then the preview. Empty values are left out, so
 * a missing title or image falls back to the template's default preview.
 */
export function linkParams({route, id, params, title, description, image} = {}) {
  const out = {};
  const put = (k, v) => {
    const s = str(v);
    if (s) {
      out[k] = s;
    }
  };
  put('deep_link_value', route);
  put('deep_link_sub1', id);
  Object.entries(params || {}).forEach(([k, v]) => put(k, v));
  put('af_og_title', clip(title, TITLE_MAX));
  put('af_og_description', clip(description, DESC_MAX));
  put('af_og_image', previewImage(image));
  return out;
}

const query = params =>
  Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

/** The long OneLink: works everywhere, just longer than the short one. */
export function longLink(params) {
  const q = query(params);
  return q ? `${ONELINK_BASE}?${q}` : ONELINK_BASE;
}

/**
 * Adds the preview params to a link we didn't build (e.g. the referral link
 * from GET /referral/me). Only OneLinks read them; any other URL is returned
 * as is.
 */
export function withPreview(url, {title, description, image} = {}) {
  const s = str(url);
  const host = s.match(/^https:\/\/([^/?#]+)/i)?.[1]?.toLowerCase() || '';
  if (host !== ONELINK_HOST) {
    return s;
  }
  const preview = linkParams({title, description, image});
  const extra = Object.fromEntries(Object.entries(preview).filter(([k]) => !new RegExp(`[?&]${k}=`).test(s)));
  const q = query(extra);
  if (!q) {
    return s;
  }
  const [head, hash] = s.split('#');
  return `${head}${head.includes('?') ? '&' : '?'}${q}${hash != null ? `#${hash}` : ''}`;
}

/** Message text, a blank line, then the link (last, alone, so previews pick it up). */
export const shareMessage = (text, url) => [str(text) ? String(text).trim() : '', url].filter(Boolean).join('\n\n');

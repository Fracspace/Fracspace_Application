// Profile layout (GET /app/layout?screen=profile, backend doc 21 Dec 2026 §4).
// Pure: the layout store has already cleaned the response (sorted by order,
// hidden and malformed sections dropped); this checks each Profile section's
// props. No React here.
//
// Section types: compStays, referral, listProperty, account, connect, about,
// announcement. The header, Help & support and Log out / Delete account are
// fixed in the app.
//
// Once a layout is published (version > 0) it is the whole body: a section it
// doesn't list is not shown. The bundled order (sdui/defaults/profile.json,
// version 0) is only used before that: 404 not_published, or a failed fetch
// with nothing saved.

export const PROFILE_TYPES = ['compStays', 'referral', 'listProperty', 'account', 'connect', 'about', 'announcement'];

const str = v => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

/** A title override: a non-empty string within `max` characters, else null (use the built-in one). */
export function titleOf(props, max = 32) {
  const t = str(props?.title);
  return t && t.length <= max ? t : null;
}

const HOSTS = [/(^|\.)fracspace\.com$/i, /(^|\.)instagram\.com$/i, /(^|\.)whatsapp\.com$/i, /^wa\.me$/i, /^play\.google\.com$/i, /^apps\.apple\.com$/i];

/** An https link on an allowed host, else null. */
export function allowedUrl(v) {
  const u = str(v);
  const m = u.match(/^https:\/\/([^/?#:@\s]+)(?:[/?#]|$)/i);
  return m && HOSTS.some(h => h.test(m[1])) ? u : null;
}

const https = v => {
  const u = str(v);
  return /^https:\/\/\S+$/i.test(u) ? u : null;
};

// Row kinds per section, in the built-in order. `items` rows are drawn from these only.
export const ROW_KINDS = {
  account: ['documents', 'myPurchase', 'purchases', 'siteVisits', 'saved', 'notifications'],
  connect: ['chat', 'instagram', 'whatsapp', 'rate'],
  about: ['policies', 'privacyData', 'aboutFracspace'],
};

export const ROW_LABEL_MAX = 40;

/**
 * A section's `props.items` → [{kind, label, url}] (label/url null = built-in).
 *   - no `items` (missing / not an array) → null: the built-in rows;
 *   - otherwise exactly the listed rows, in order: unknown kinds skipped, each
 *     kind once; an empty result ([]) hides the section.
 * Labels: trimmed, 1–40 characters, else the built-in label. Only `connect`
 * rows other than `chat` take a url, and only on the allowlist.
 */
export function rowsOf(type, props) {
  const kinds = ROW_KINDS[type];
  if (!kinds || !Array.isArray(props?.items)) {
    return null;
  }
  const seen = new Set();
  return props.items
    .filter(it => it && typeof it === 'object' && kinds.includes(it.kind) && !seen.has(it.kind) && seen.add(it.kind))
    .map(it => {
      const label = str(it.label);
      return {
        kind: it.kind,
        label: label && label.length <= ROW_LABEL_MAX ? label : null,
        url: type === 'connect' && it.kind !== 'chat' ? allowedUrl(it.url) : null,
      };
    });
}

/** Rows to draw: the `items` rows, or every built-in kind when `items` is absent. */
export const rowsFor = (type, props) => rowsOf(type, props) ?? ROW_KINDS[type].map(kind => ({kind, label: null, url: null}));

/** `announcement` props → {image, title, text, cta} or null when image or title is missing/invalid. */
export function announcementOf(props) {
  const image = https(props?.image);
  const title = titleOf(props, 40);
  if (!image || !title) {
    return null;
  }
  const text = str(props?.text);
  const label = str(props?.cta?.label);
  const action = str(props?.cta?.action);
  return {image, title, text: text && text.length <= 140 ? text : null, cta: label && action ? {label, action} : null};
}

/** A layout the backend published (the bundled default is version 0). */
export const isPublished = layout => Number(layout?.version) > 0;

/**
 * The Profile body: sections of known types, each once (by type, except
 * announcements). An announcement needs usable props; a row section whose
 * `items` leave no rows is hidden. A published layout is used as it is, even
 * when nothing in it is usable; otherwise (not published yet, or a failed
 * fetch with nothing saved) the bundled order in `fallback`.
 */
export function profileSections(layout, fallback) {
  const pick = list => {
    const seen = new Set();
    return (Array.isArray(list) ? list : []).filter(s => {
      if (!s || !PROFILE_TYPES.includes(s.type) || s.state === 'hidden') {
        return false;
      }
      if (s.type === 'announcement') {
        return !!announcementOf(s.props);
      }
      if (s.state !== 'coming_soon' && rowsOf(s.type, s.props)?.length === 0) {
        return false;
      }
      return seen.has(s.type) ? false : seen.add(s.type);
    });
  };
  return isPublished(layout) ? pick(layout.sections) : pick(fallback?.sections);
}

const CARDS = new Set(['compStays', 'referral', 'listProperty', 'announcement']);
const isCard = s => CARDS.has(s.type) && s.state !== 'coming_soon';

/**
 * What the body draws, in order: [{key, section, gap}].
 * `visible[type] === false` leaves a section out (compStays without stays,
 * referral without a code, account with no row to draw). gap: 'first' for the
 * first entry, 'tight' between two cards, 'gap' otherwise.
 */
export function bodyPlan(sections, visible = {}) {
  const out = (sections || []).filter(s => visible[s.type] !== false).map(s => ({key: s.id, section: s}));
  return out.map((e, i) => ({...e, gap: i === 0 ? 'first' : isCard(e.section) && isCard(out[i - 1].section) ? 'tight' : 'gap'}));
}

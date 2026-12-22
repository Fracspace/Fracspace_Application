// Profile layout (GET /app/layout?screen=profile, backend doc 21 Dec 2026 §4).
// Pure: the layout store has already cleaned the response (sorted by order,
// hidden and malformed sections dropped); this checks each Profile section's
// props. No React here.
//
// Section types: compStays, referral, account, connect, about, announcement.
// The header and Log out / Delete account are fixed in the app.

export const PROFILE_TYPES = ['compStays', 'referral', 'account', 'connect', 'about', 'announcement'];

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

const KINDS = ['chat', 'instagram', 'whatsapp', 'rate'];

/**
 * `connect.items` → [{kind, label, url}] (label/url null = built-in).
 * Each kind once, in the order given; unknown kinds skipped; `chat` never
 * takes a url; a url off the allowlist is ignored. Missing, empty or unusable
 * `items` → null (the built-in rows).
 */
export function connectRows(props) {
  if (!Array.isArray(props?.items)) {
    return null;
  }
  const seen = new Set();
  const rows = props.items
    .filter(it => it && typeof it === 'object' && KINDS.includes(it.kind) && !seen.has(it.kind) && seen.add(it.kind))
    .map(it => ({kind: it.kind, label: str(it.label) || null, url: it.kind === 'chat' ? null : allowedUrl(it.url)}));
  return rows.length ? rows : null;
}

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

/**
 * The Profile body: the layout's sections of known types, each once (by
 * type, except announcements), with an announcement kept only if its props
 * are usable. Nothing usable (not published, fetch failed, empty or broken
 * layout) → the bundled order in `fallback`.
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
      return seen.has(s.type) ? false : seen.add(s.type);
    });
  };
  const own = pick(layout?.sections);
  return own.length ? own : pick(fallback?.sections);
}

const CARDS = new Set(['compStays', 'referral', 'announcement']);
const isCard = e => (e.section ? CARDS.has(e.section.type) && e.section.state !== 'coming_soon' : true);

/**
 * What the body draws, in order: [{key, section, gap}] (section null = the
 * List a Property card). `visible[type] === false` leaves a section out
 * (compStays without stays, referral without a code). List a Property is not
 * a layout type: it follows the referral slot, as in the bundled order, or
 * ends the body when the layout has no referral. gap: 'first' for the first
 * entry, 'tight' between two cards, 'gap' otherwise.
 */
export function bodyPlan(sections, visible = {}) {
  const out = [];
  let placed = false;
  (sections || []).forEach(s => {
    if (visible[s.type] !== false) {
      out.push({key: s.id, section: s});
    }
    if (s.type === 'referral' && !placed) {
      out.push({key: 'listProperty', section: null});
      placed = true;
    }
  });
  if (!placed) {
    out.push({key: 'listProperty', section: null});
  }
  return out.map((e, i) => ({...e, gap: i === 0 ? 'first' : isCard(e) && isCard(out[i - 1]) ? 'tight' : 'gap'}));
}

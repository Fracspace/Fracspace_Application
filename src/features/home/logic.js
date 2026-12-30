// Pure logic for the Home sections (tested in __tests__/homeLogic.test.js).
import {inr, priceLabel} from '@utils/money';

/** Section prop → integer within [min, max], else the default. */
export function clampInt(v, min, max, dflt) {
  const n = Math.round(Number(v));
  return v == null || v === '' || !Number.isFinite(n) ? dflt : Math.min(max, Math.max(min, n));
}

export const slugify = s =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const KEEP_UPPER = /^(I|II|III|IV|V|VI|VII|VIII|IX|X|BKK|OU|MRC|\(MRC\)|UAE|USA)$/;

/** "ALLEPPEY BACKWATER COTTAGES" → "Alleppey Backwater Cottages" (keeps I/II/IV, OU …). */
export function titleCase(s) {
  const text = String(s ?? '').replace(/\s+/g, ' ').trim();
  if (!text || text !== text.toUpperCase()) {
    return text; // already mixed case: the backend's own casing wins
  }
  return text
    .split(' ')
    .map(w => w.split('-').map(p => (KEEP_UPPER.test(p) ? p : p.charAt(0) + p.slice(1).toLowerCase())).join('-'))
    .join(' ')
    .replace(/\bBy\b/g, 'by');
}

const BY_FRACSPACE = /\s+by\s+fracspace$/i;

/**
 * Property for a slug from the layout (e.g. flagship propertySlug "altaira").
 * The backend's `slug` wins; while it is null (not yet backfilled on apitest,
 * 4 Dec 2026) this falls back to, in order: the slugified name, the name
 * without "by Fracspace", then the first name that starts with the slug.
 */
export function findProperty(list, slug) {
  const want = slugify(slug);
  if (!want || !Array.isArray(list)) {
    return null;
  }
  const names = list.map(p => slugify(p?.name));
  const bare = list.map(p => slugify(String(p?.name ?? '').replace(BY_FRACSPACE, '')));
  const i = [
    list.findIndex(p => p?.slug && slugify(p.slug) === want),
    names.indexOf(want),
    bare.indexOf(want),
    names.findIndex(n => n.startsWith(`${want}-`)),
  ].find(k => k >= 0);
  return i === undefined ? null : list[i];
}

const left = p => {
  const n = Number(p?.AvailableFractions);
  return Number.isFinite(n) ? n : null;
};

export function fracsLeftLabel(n) {
  if (n == null) {
    return '';
  }
  return n === 1 ? 'Only 1 frac left!' : `Only ${n} fracs left!`;
}

/** Which portfolio a property belongs to, from getPropertyDetails `group.segment` (backend, 30 Dec). */
export const BRANDS = {dreamscape: 'Dreamscape', fracspace: 'Fracspace'};
export const brandOf = p => {
  const k = String(p?.group?.segment ?? '').toLowerCase();
  return BRANDS[k] ? k : null;
};

/** getPropertyDetails item → the Recommended card. Money is hidden when the backend has no figure. */
export function toPropertyCard(p) {
  const price = priceLabel(p?.FC_Price);
  const n = left(p);
  return {
    id: p?._id,
    name: titleCase(p?.name) || 'Property',
    city: titleCase(String(p?.city ?? '').split(',')[0]),
    image: p?.image?.Image1 || null,
    meta: price ? `${price} / frac` : '',
    leftLabel: fracsLeftLabel(n),
    brand: brandOf(p),
    raw: p,
  };
}

/** Properties still on sale (the old Home's rule), first `limit` of them (3–10, default 6). */
export function recommendedOf(list, limit) {
  const max = clampInt(limit, 3, 10, 6);
  return (Array.isArray(list) ? list : [])
    .filter(p => p && (left(p) ?? 0) > 0)
    .slice(0, max)
    .map(toPropertyCard);
}

/** "Hilltop by Fracspace" → "Hilltop" (the vertical label on a folded stay tile). */
export const stayShortName = name => titleCase(String(name ?? '').replace(BY_FRACSPACE, '').trim());

/** GET /stays/home retreat → a "Stay with us" tile. */
export function toStayCard(r) {
  const price = r?.fromPrice != null && r.fromPrice !== '' ? inr(r.fromPrice) : '';
  return {
    id: r?.slug || r?.id,
    name: titleCase(r?.name),
    short: r?.shortName || stayShortName(r?.name),
    loc: r?.location || r?.city || '',
    price,
    image: typeof r?.image === 'string' ? r.image : r?.image?.url || null,
  };
}

export function staysOf(home, limit) {
  const max = clampInt(limit, 1, 5, 3);
  return (Array.isArray(home?.retreats) ? home.retreats : [])
    .map(toStayCard)
    .filter(s => s.id && s.name && s.image)
    .slice(0, max);
}

/** POSTCARDS (features/postcard) → the Postcards list rows. */
export function postcardItems(postcards, limit) {
  const max = clampInt(limit, 1, 5, 3);
  return (Array.isArray(postcards) ? postcards : []).slice(0, max).map((p, i) => ({
    id: p.id,
    no: String(i + 1).padStart(2, '0'),
    name: p.place || p.title,
    sub: p.tagline || p.titleAccent || '',
    by: p.author?.name ? `By ${p.author.name}${p.author.role ? `, ${p.author.role}` : ''}` : '',
    image: p.cover?.uri || null,
  }));
}

// ---- deep links (spec: "CTA deep link allowlist")

const HOSTS = /(^|\.)fracspace\.com$/i;
// initial: false keeps the tab's own root (e.g. Hub) under the opened screen.
const tab = (name, screen, params) => ({kind: 'route', name, params: screen ? {screen, params, initial: false} : undefined});
const route = (name, params) => ({kind: 'route', name, params});

/** Legacy route for one property (session B replaces Property later). */
export function propertyTarget(p, properties) {
  if (!p) {
    return route('Home', {details: properties || []});
  }
  // Altaira has its own flagship screen (backend slug "altaira"; the name until slugs are backfilled).
  if (slugify(p.slug) === 'altaira' || slugify(String(p.name ?? '').replace(BY_FRACSPACE, '')) === 'altaira') {
    return route('LableProperty');
  }
  return route('Property', {details: p, Id: p._id, nav: 'HomePage'});
}

/**
 * A slide's or section's action → where to go. Unknown links open Home
 * (kind 'home'), never an error. `properties` resolves {slug}s.
 */
export function resolveAction(action, {properties = [], postcardIds = []} = {}) {
  const a = String(action ?? '').trim();
  if (/^https:\/\//i.test(a)) {
    const host = a.replace(/^https:\/\//i, '').split(/[/?#]/)[0];
    return HOSTS.test(host) ? {kind: 'url', url: a} : {kind: 'home'};
  }
  const m = a.match(/^fracspace:\/\/([a-z]+)(?:\/([^/?#]+))?\/?$/i);
  if (!m) {
    return {kind: 'home'};
  }
  const [, what, arg] = m;
  const id = arg ? decodeURIComponent(arg) : '';
  switch (what.toLowerCase()) {
    case 'property':
    case 'book': // Book frac is session C; the property page has the Book button
      if (slugify(id) === 'altaira') {
        return route('LableProperty');
      }
      return id ? propertyTarget(findProperty(properties, id), properties) : {kind: 'home'};
    case 'listing':
      return route('Home', {details: properties});
    case 'stays':
      return id ? tab('SpecialSectionStack', 'StayDetail', {stayId: id}) : tab('SpecialSectionStack', 'Stays');
    case 'passport':
      return route('Passport');
    case 'wallet':
      return tab('VerificationOrWallet');
    case 'postcard':
      return postcardIds.includes(id) ? route('Postcard', {id}) : {kind: 'home'};
    case 'shop':
      return tab('SpecialSectionStack', 'IvaShop');
    case 'concerts':
      return route('ConcertDetails');
    default:
      return {kind: 'home'};
  }
}

// ---- GET /app/stories and GET /app/press (spec: "Content the sections need a source for")

const httpsUrl = v => (typeof v === 'string' && /^https:\/\//.test(v.trim()) ? v.trim() : null);
const text = v => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

/**
 * The list in a content response: the spec's bare array, the same array
 * under the endpoint's own name ({stories: […]} / {press: […]}), or under
 * `items`, which is what the backend publishes (21 Dec 2026). Anything else
 * is unusable (null), so the store keeps what it has.
 */
export function listIn(data, name) {
  if (Array.isArray(data)) {
    return data;
  }
  if (Array.isArray(data?.[name])) {
    return data[name];
  }
  return Array.isArray(data?.items) ? data.items : null;
}

/** 135 → "2:15"; missing or not positive → ''. */
export function durationLabel(sec) {
  const n = Math.round(Number(sec));
  if (sec == null || sec === '' || !Number.isFinite(n) || n <= 0) {
    return '';
  }
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
}

/**
 * GET /app/stories → the stories the section draws:
 * [{id, name, short, video, image, quote, place, duration}]. A story needs a
 * name, an https video and an https poster; quote / place / length are ''
 * when not sent (the section hides them). null = unusable response.
 */
export function cleanStories(data) {
  const list = listIn(data, 'stories');
  if (!list) {
    return null;
  }
  const seen = new Set();
  return list
    .map((s, i) => {
      const name = text(s?.name);
      return {
        id: text(s?.id) || `story-${i}`,
        name,
        short: text(s?.short) || name,
        video: httpsUrl(s?.videoUrl),
        image: httpsUrl(s?.poster),
        quote: text(s?.quote),
        place: text(s?.place),
        duration: durationLabel(s?.durationSec),
      };
    })
    .filter(s => s.name && s.video && s.image && (seen.has(s.id) ? false : seen.add(s.id)));
}

/** GET /app/press → [{name, logo}] (logo null when not sent). null = unusable response. */
export function cleanPress(data) {
  const list = listIn(data, 'press');
  if (!list) {
    return null;
  }
  const seen = new Set();
  return list
    .map(p => ({name: text(typeof p === 'string' ? p : p?.name), logo: httpsUrl(p?.logoUrl)}))
    .filter(p => p.name && (seen.has(p.name) ? false : seen.add(p.name)));
}

/** The unread-count response → a count (0 when missing or not a number). */
export function unreadOf(data) {
  const n = Number(data?.count);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** Saved ids from GET /users/me/saved-properties ({pIds, properties}, as the old interestedProperties). */
export function likedIdsOf(data) {
  const ids = data && typeof data === 'object' ? data.pIds : null;
  return Array.isArray(ids) ? ids.filter(Boolean) : [];
}

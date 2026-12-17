// What each kind of thing shares: route + id for App.js `tryNavigate`, the
// message, and the link preview. Pure (tested); pass the result to shareLink.
// Takes the shapes both the new screens and the old Screen/ files have, so
// both share the same link.

const str = v => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim());
// `shareImage` (backend, ~1200×630, under 300 KB) wins: the gallery photos
// are phone originals (0.5–1.6 MB) and WhatsApp drops images that big.
const first = list => (Array.isArray(list) ? list : Object.values(list || {})).find(u => typeof u === 'string' && /^https:\/\//i.test(u)) || null;
// Names are often stored in capitals ("FRACSPACE ESTATE", "4-SUITE LUXURY
// MANSION"): those read better as "Fracspace Estate" in a preview. Short
// all-caps words (BHK, AC) stay; text with any lowercase is left as typed.
const words = v => {
  const s = str(v);
  if (/[a-z]/.test(s)) {
    return s.replace(/(^|[\s/(-])([a-z])/g, (m, a, c) => a + c.toUpperCase());
  }
  return s.replace(/[A-Z]{4,}/g, w => w[0] + w.slice(1).toLowerCase());
};

/**
 * A property: a getPropertyById item (name, Location, city, image{Image1…} or
 * image[], Type, P_Type) or the new toDetail model (name, location, city,
 * images[], layout, type). With a referral code it's the referral link
 * (af_sub1 = code, af_sub2 = id, as before; deep_link_sub1/sub2 too, which
 * survive an install), else the plain property link.
 */
export function propertyShare(p, referralCode) {
  const id = str(p?._id || p?.id);
  const name = words(p?.name);
  const place = words(p?.location || p?.Location) || words(str(p?.city).split(',')[0]);
  const facts = [words(p?.layout ?? p?.Type), words(p?.P_Type || p?.type), place].filter(Boolean).join(' · ');
  const code = str(referralCode);
  return {
    id,
    title: name || 'A property on Fracspace',
    description: facts ? `${facts}. Co-own it on Fracspace.` : 'Co-own a holiday home on Fracspace.',
    image: first([p?.shareImage]) || first(p?.images) || first(p?.image),
    ...(code
      ? {
          route: 'property',
          params: {af_sub1: code, af_sub2: id, deep_link_sub2: code},
          message: 'Invest smarter with Fracspace 🚀\nJoin using my link:',
          campaign: 'property_referral',
        }
      : {
          route: 'property_share',
          message: '🏠 A property was shared with you on Fracspace.\n\nTap below to view:',
          campaign: 'property_share',
        }),
  };
}

/** A stay (Stay Detail model, api/stays toStay: slug/id, name, address, about, gallery[{img:{uri}}]). */
export function stayShare(stay) {
  const where = str(stay?.address);
  const photo = (stay?.gallery || []).map(g => g?.img?.uri || g?.url).find(u => /^https:\/\//i.test(str(u)));
  const about = str(stay?.about || stay?.description);
  return {
    route: 'stay_detail',
    id: str(stay?.slug || stay?.id),
    title: words(stay?.name) || 'A stay on Fracspace',
    description: [where, about].filter(Boolean).join(' · ') || 'Book a stay on Fracspace.',
    image: first([stay?.shareImage]) || photo || null,
    message: `Check out ${str(stay?.name) || 'this stay'}${where ? ` in ${where}` : ''} on Fracspace.`,
    campaign: 'stay_share',
  };
}

/** A concert / event (concertAdapter normalizeSection: deepLinkSub1/id, title, artist, subtitle, heroImage/posterImage). */
export function concertShare(c) {
  const title = [str(c?.title), str(c?.artist)].filter(Boolean).join(' — ');
  return {
    route: 'concert_section',
    id: str(c?.deepLinkSub1 || c?.id),
    title: title || 'An event on Fracspace',
    description: str(c?.subtitle) || str(c?.venue) || 'Live on Fracspace.',
    image: first([c?.shareImage, c?.heroImage, c?.posterImage]),
    message: title,
    campaign: 'concert_share',
  };
}

/** Preview for the invite link from GET /referral/me (added only if it's a OneLink). */
export const INVITE_PREVIEW = {
  title: 'Join me on Fracspace',
  description: 'Co-own luxury holiday homes, a fraction at a time.',
};

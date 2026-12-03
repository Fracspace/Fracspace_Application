// Pure: turns a GET /app/announcements response into the slides the Home
// header carousel can draw. Spec: "App Layout & Announcements API", Endpoint 2.
// Anything this app version doesn't know falls back to a default (motion,
// tone, accent) or to the slide's fallbackImage (media); a slide that still
// has nothing to draw is skipped.

export const MOTIONS = ['none', 'fade-up', 'ken-burns', 'parallax', 'zoom-out'];
export const TONES = ['dark', 'light'];
export const ACCENTS = ['periwinkle', 'gold', 'coral', 'green'];
export const SCENES = ['mansion', 'passport', 'city-night'];
const MEDIA = ['image', 'video', 'lottie', 'scene'];

const LIMITS = {kicker: 36, title: 40, subtitle: 90, cta: 20};
const DEFAULT_SEC = 6;

const str = v => (typeof v === 'string' && v.trim() ? v.trim() : '');
const cut = (v, n) => {
  const s = str(v);
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
};
const url = v => (/^https?:\/\//.test(str(v)) ? str(v) : null);
const oneOf = (v, list, dflt) => (list.includes(v) ? v : dflt);

export function clampInt(v, min, max, dflt) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && v !== null && v !== '' ? Math.min(max, Math.max(min, n)) : dflt;
}

function focal(f) {
  const x = Number(f?.x);
  const y = Number(f?.y);
  return Number.isFinite(x) && Number.isFinite(y) ? {x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y))} : null;
}

/** media object → what the app can draw, or null if nothing. */
export function cleanMedia(m) {
  const fallbackImage = url(m?.fallbackImage);
  const type = m?.type;
  if (!MEDIA.includes(type)) {
    return fallbackImage ? {type: 'image', url: fallbackImage, fallbackImage: null, focalPoint: null} : null;
  }
  if (type === 'scene') {
    if (SCENES.includes(m.name)) {
      return {type, name: m.name, fallbackImage};
    }
    return fallbackImage ? {type: 'image', url: fallbackImage, fallbackImage: null, focalPoint: null} : null;
  }
  const src = url(m.url);
  if (!src) {
    return fallbackImage ? {type: 'image', url: fallbackImage, fallbackImage: null, focalPoint: null} : null;
  }
  if (type === 'image') {
    return {type, url: src, fallbackImage, focalPoint: focal(m.focalPoint)};
  }
  if (type === 'video') {
    // The poster is required by the portal; without one, fall back like Lottie.
    return {type, url: src, poster: url(m.poster) || fallbackImage, loop: m.loop !== false, fallbackImage: url(m.poster) || fallbackImage};
  }
  return {type, url: src, loop: m.loop !== false, fallbackImage};
}

/** One optional seal drawn over the media (e.g. "25% OFF"). Not in spec v1; see its missing-fields part. */
function cleanBadge(b) {
  const value = cut(b?.value, 6);
  return value ? {value, label: cut(b.label, 8), ring: cut(b.ring, 40)} : null;
}

export function cleanSlide(s) {
  if (!s || typeof s.id !== 'string' || !str(s.title)) {
    return null;
  }
  const media = cleanMedia(s.media);
  if (!media) {
    return null;
  }
  const ctaLabel = cut(s.cta?.label, LIMITS.cta);
  const ctaAction = str(s.cta?.action);
  const maxSec = media.type === 'video' ? 15 : 12;
  return {
    id: s.id,
    order: Number.isFinite(s.order) ? s.order : 9999,
    media,
    motion: oneOf(s.motion, MOTIONS, 'fade-up'),
    tone: oneOf(s.tone, TONES, 'dark'),
    accent: oneOf(s.accent, ACCENTS, 'periwinkle'),
    kicker: cut(s.kicker, LIMITS.kicker),
    title: cut(s.title, LIMITS.title),
    subtitle: cut(s.subtitle, LIMITS.subtitle),
    cta: ctaLabel && ctaAction ? {label: ctaLabel, action: ctaAction} : null,
    // null = use the section's autoAdvanceSec (see slideSeconds).
    durationSec: s.durationSec == null ? null : clampInt(s.durationSec, 4, maxSec, null),
    badge: cleanBadge(s.badge),
  };
}

/** How long a slide stays up: its own durationSec, else the section's autoAdvanceSec (4–10, default 6). */
export const slideSeconds = (slide, autoAdvanceSec) => slide?.durationSec ?? clampInt(autoAdvanceSec, 4, 10, DEFAULT_SEC);

/** The response → {version, slides} sorted by order, duplicates dropped. */
export function cleanAnnouncements(raw) {
  const seen = new Set();
  const slides = (Array.isArray(raw?.slides) ? raw.slides : [])
    .map(cleanSlide)
    .filter(s => s && (seen.has(s.id) ? false : seen.add(s.id)))
    .sort((a, b) => a.order - b.order);
  return {version: raw?.version ?? 0, slides};
}

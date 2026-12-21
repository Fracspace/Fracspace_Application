// Pure logic for the Home popup (GET /app/popups?screen=home, backend doc of
// 21 Dec 2026, section 2). Tested in __tests__/homePopup.test.js.
//
// The server already filters by audience, platform, app version and schedule.
// The app still re-checks startAt / endAt against the server clock, decides
// whether this user may see a popup again (frequency, maxShows, keyed by
// id + version), and shows at most one per launch.

export const FREQUENCIES = ['once', 'daily', 'everyLaunch'];
export const ASPECTS = {'4:5': 4 / 5, '1:1': 1, '16:9': 16 / 9};
const LIMITS = {kicker: 20, title: 40, body: 140, cta: 24};

const str = v => (typeof v === 'string' && v.trim() ? v.replace(/\s+/g, ' ').trim() : '');
const cut = (v, n) => {
  const s = str(v);
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
};
const https = v => (/^https:\/\/\S+$/i.test(str(v)) ? str(v) : null);

const HOSTS = /(^|\.)fracspace\.com$/i;
const DEEP = [
  /^fracspace:\/\/(property|book|postcard)\/[^/?#\s]+\/?$/i,
  /^fracspace:\/\/stays(\/[^/?#\s]+)?\/?$/i,
  /^fracspace:\/\/(listing|passport|wallet|shop|concerts)\/?$/i,
];

/**
 * The announcement-slide allowlist: fracspace://property/{slug}, book/{slug},
 * postcard/{id}, stays, stays/{id}, listing, passport, wallet, shop, concerts,
 * or an https link on fracspace.com. Anything else is ignored.
 */
export function isAllowedAction(action) {
  const a = str(action);
  if (/^https:\/\//i.test(a)) {
    const host = a.replace(/^https:\/\//i, '').split(/[/?#:]/)[0];
    return HOSTS.test(host);
  }
  return DEEP.some(re => re.test(a));
}

function cleanMedia(m) {
  const type = m?.type;
  const url = https(m?.url);
  if (!url || (type !== 'image' && type !== 'video')) {
    return null;
  }
  const poster = https(m?.poster);
  if (type === 'video' && !poster) {
    return null; // the contract always sends a poster with a video
  }
  const aspect = ASPECTS[m?.aspect] ? m.aspect : '4:5';
  return {type, url, poster, aspect, ratio: ASPECTS[aspect]};
}

function cleanButton(b, needAction) {
  const label = cut(b?.label, LIMITS.cta);
  const action = isAllowedAction(b?.action) ? str(b.action) : null;
  if (!label || (needAction && !action)) {
    return null;
  }
  return {label, action};
}

const clampInt = (v, min, max) => {
  const n = Math.round(Number(v));
  return v == null || v === '' || !Number.isFinite(n) ? null : Math.min(max, Math.max(min, n));
};

/** One popup → what the app can draw, or null when it can't be shown. */
export function cleanPopup(p) {
  const id = str(p?.id);
  if (!id) {
    return null;
  }
  const media = cleanMedia(p.media);
  const imageOnly = p.imageOnly === true;
  const text = imageOnly
    ? {kicker: '', title: '', body: ''}
    : {kicker: cut(p.kicker, LIMITS.kicker), title: cut(p.title, LIMITS.title), body: cut(p.body, LIMITS.body)};
  if (imageOnly && !media) {
    return null; // the text is in the image, and there is no image
  }
  if (!media && !text.title && !text.body) {
    return null; // nothing to draw
  }
  const cta = cleanButton(p.cta, true);
  const secondaryCta = cleanButton(p.secondaryCta, false);
  // dismissible: false always comes with a button; without one, keep the X.
  const dismissible = p.dismissible !== false || (!cta && !secondaryCta);
  const version = clampInt(p.version, 0, Number.MAX_SAFE_INTEGER) ?? 0;
  return {
    id,
    version,
    key: `${id}@${version}`,
    frequency: FREQUENCIES.includes(p.frequency) ? p.frequency : 'once',
    maxShows: clampInt(p.maxShows, 1, 100),
    startAt: str(p.startAt) || null,
    endAt: str(p.endAt) || null,
    ...text,
    media,
    imageOnly,
    cta,
    secondaryCta,
    dismissible,
  };
}

/**
 * GET /app/popups response (`data`) → {version, popups, nextChangeAt,
 * serverTime, refreshAfterSec}, popups in the server's priority order. null
 * when the response is unusable.
 */
export function cleanPopups(data) {
  if (!data || !Array.isArray(data.popups)) {
    return null;
  }
  const seen = new Set();
  const popups = data.popups
    .map(cleanPopup)
    .filter(p => p && (seen.has(p.key) ? false : seen.add(p.key)));
  return {
    version: Number.isFinite(Number(data.version)) ? Number(data.version) : 0,
    popups,
    nextChangeAt: str(data.nextChangeAt) || null,
    serverTime: str(data.serverTime) || null,
    refreshAfterSec: Number(data.refreshAfterSec) > 0 ? Number(data.refreshAfterSec) : 300,
  };
}

/** Inside startAt (inclusive) and endAt (exclusive) on the server clock. */
export function datesOk(p, serverNow) {
  const start = Date.parse(p?.startAt);
  const end = Date.parse(p?.endAt);
  if (Number.isFinite(start) && serverNow < start) {
    return false;
  }
  return !(Number.isFinite(end) && serverNow >= end);
}

const sameLocalDay = (a, b) => {
  const x = new Date(a);
  const y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
};

/**
 * May this user see `p` now? `record` is {shows, lastShownAt} for p.key on
 * this device (none yet → null). once: never shown. daily: not yet today
 * (device day). everyLaunch: every launch. maxShows caps daily and everyLaunch.
 */
export function canShow(p, record, deviceNow) {
  const shows = Number(record?.shows) || 0;
  if (p.frequency !== 'once' && p.maxShows != null && shows >= p.maxShows) {
    return false;
  }
  switch (p.frequency) {
    case 'daily':
      return !record?.lastShownAt || !sameLocalDay(record.lastShownAt, deviceNow);
    case 'everyLaunch':
      return true;
    default:
      return shows === 0;
  }
}

/**
 * The popup to show now: the first one, in the server's priority order, that
 * is inside its dates and that this user may see again. null = none.
 */
export function pickPopup(popups, {seen = {}, serverNow, deviceNow}) {
  return (popups || []).find(p => datesOk(p, serverNow) && canShow(p, seen[p.key], deviceNow)) || null;
}

/** The seen map after `p` was shown (the oldest entries beyond `keep` are dropped). */
export function recordShow(seen, p, deviceNow, keep = 50) {
  const prev = seen?.[p.key];
  const next = {...(seen || {}), [p.key]: {shows: (Number(prev?.shows) || 0) + 1, lastShownAt: deviceNow}};
  const keys = Object.keys(next);
  if (keys.length > keep) {
    keys
      .sort((a, b) => (next[a].lastShownAt || 0) - (next[b].lastShownAt || 0))
      .slice(0, keys.length - keep)
      .forEach(k => delete next[k]);
  }
  return next;
}

/** Device storage key for one user's seen map (signed-out users share 'guest'). */
export const seenKeyFor = user => `homePopupsSeen:v1:${str(user) ? str(user).toLowerCase() : 'guest'}`;

/** When to fetch again for a popup that starts later this session (ms), or null. */
export function refetchDelay(cleaned, maxMs = 6 * 60 * 60 * 1000) {
  const due = Date.parse(cleaned?.nextChangeAt) - Date.parse(cleaned?.serverTime);
  return Number.isFinite(due) && due > 0 && due <= maxMs ? due + 1000 : null;
}

/** Card width so the media stays within `maxMediaH` (points). */
export function cardWidth({screenW, screenH, ratio}, {max = 340, gutter = 24, mediaShare = 0.55} = {}) {
  const byWidth = Math.min(max, screenW - gutter * 2);
  const byHeight = ratio ? screenH * mediaShare * ratio : byWidth;
  return Math.max(200, Math.floor(Math.min(byWidth, byHeight)));
}

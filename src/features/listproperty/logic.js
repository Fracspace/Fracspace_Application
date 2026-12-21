// List a Property (board "B · 07a · List a property · v2"): the form's
// choices, validation, input formatting, the request body and the success
// summary. No React here, so it is all covered by __tests__/listPropertyLogic.

export const TYPES = [
  {key: 'villa', label: 'Villa'},
  {key: 'apartment', label: 'Apartment'},
  {key: 'farmhouse', label: 'Farmhouse'},
  {key: 'resort', label: 'Resort'},
  {key: 'plot', label: 'Plot'},
  {key: 'other', label: 'Other'},
];

// Icons are the board's own paths (24×24).
export const ARRANGEMENTS = [
  {key: 'lease', label: 'Lease', summary: 'Lease property', icon: 'M8 7h8M8 11h8M8 15h5M6 3h12v18H6z'},
  {key: 'sell', label: 'Sell', summary: 'Sell property', icon: 'M20 12 12 20l-8-8V4h8z M8 8h.01'},
  {key: 'both', label: 'Both', summary: 'Lease or sell', icon: 'M7 7h11l-3-3M17 17H6l3 3'},
];

export const MAX_MEDIA = 10;
export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const NAME_MAX = 100;
export const MESSAGE_MAX = 1000;
const PRICE_DIGITS = 13; // up to ₹ 99,99,99,99,99,999

export const EMPTY = {name: '', type: '', map: '', price: '', arrangement: '', owner: '', phone: '', message: ''};

/** Order the board checks fields in; the toast names the first one that fails. */
export const FIELDS = ['name', 'type', 'map', 'price', 'arrangement', 'owner', 'phone'];

/** Keeps the digits of a typed phone number, at most 10. */
export const phoneInput = v => String(v || '').replace(/\D/g, '').slice(0, 10);

/** Indian digit grouping as you type: "25000000" → "2,50,00,000". */
export function priceInput(v) {
  const d = String(v || '')
    .replace(/\D/g, '')
    .replace(/^0+/, '')
    .slice(0, PRICE_DIGITS);
  if (!d) {
    return '';
  }
  const last3 = d.slice(-3);
  const rest = d.slice(0, -3);
  return (rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' : '') + last3;
}

/** "2,50,00,000" → 25000000 (0 when empty). */
export const priceValue = v => Number(String(v || '').replace(/\D/g, '')) || 0;

/**
 * The first https:// link in what was pasted. Google Maps' Share often copies
 * "Place name\nhttps://maps.app.goo.gl/…", so the link is pulled out of the
 * text. Any https site is accepted (product decision 18 Dec 2026).
 */
export function linkOf(v) {
  const m = String(v || '').match(/https:\/\/[^\s<>"']+/i);
  if (!m) {
    return '';
  }
  const url = m[0].replace(/[),.;!?]+$/, '');
  return /^https:\/\/[^/?#\s]+\.[^/?#\s]+/i.test(url) ? url : '';
}

/** The profile's phone as the 10-digit local number ("+91 91548 67608" → "9154867608"). */
export function localPhone(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) {
    return d.slice(2);
  }
  if (d.length === 11 && d.startsWith('0')) {
    return d.slice(1);
  }
  return d.length === 10 ? d : '';
}

/** Name and phone from the signed-in profile, to fill the Contact group. */
export function contactOf(user, globalState) {
  return {
    owner: String(globalState?.userName || user?.userName || user?.name || '').trim(),
    phone: localPhone(user?.phoneNumber || globalState?.userPhone),
  };
}

/** Why a field fails, or null. Keys are FIELDS. */
export function fieldError(key, f) {
  switch (key) {
    case 'name':
      return f.name.trim() ? null : 'Please add the property name';
    case 'type':
      return f.type ? null : 'Please pick the property type';
    case 'map':
      if (!f.map.trim()) {
        return 'Please add the map link';
      }
      return linkOf(f.map) ? null : 'Paste a link that starts with https://';
    case 'price':
      return priceValue(f.price) > 0 ? null : 'Please add the expected price';
    case 'arrangement':
      return f.arrangement ? null : 'Please pick an arrangement';
    case 'owner':
      return f.owner.trim() ? null : 'Please add the contact name';
    case 'phone':
      if (f.phone.length !== 10) {
        return 'Please add a 10-digit mobile number';
      }
      return /^[6-9]/.test(f.phone) ? null : 'Enter a valid mobile number';
    default:
      return null;
  }
}

/** The fields that fail, in board order. */
export const missing = f => FIELDS.filter(k => fieldError(k, f));

/** POST /users/me/property-listings body. */
export function listingPayload(f) {
  const body = {
    propertyName: f.name.trim(),
    propertyType: f.type,
    mapLink: linkOf(f.map),
    expectedPrice: priceValue(f.price),
    arrangement: f.arrangement,
    contactName: f.owner.trim(),
    contactPhone: f.phone,
  };
  const message = f.message.trim();
  if (message) {
    body.message = message;
  }
  return body;
}

// What the server takes (it checks the file's first bytes): JPEG/PNG photos,
// MP4/MOV videos. iOS photos come out as JPEG (the picker asks Photos for the
// "compatible" version and re-encodes at quality 0.8); Android turns HEIC
// into JPEG by default. Anything else (HEIC, GIF, WebP, 3GP …) is left out
// here rather than refused by the server after the listing is sent.
const MIME = {
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg', // iOS picker says "image/jpg"
  'image/png': 'image/png',
  'video/mp4': 'video/mp4',
  'video/quicktime': 'video/quicktime',
};
const EXT = {'image/jpeg': 'jpg', 'image/png': 'png', 'video/mp4': 'mp4', 'video/quicktime': 'mov'};
export const MEDIA_TYPES_NOTE = 'Only JPEG or PNG photos and MP4 or MOV videos';

/** A picked image-picker asset → the row the form shows and uploads (mime null = not accepted). */
export function mediaOf(asset) {
  const raw = String(asset?.type || '').toLowerCase();
  const video = raw.startsWith('video') || asset?.duration > 0;
  const mime = raw ? MIME[raw] || null : video ? 'video/mp4' : 'image/jpeg';
  const base = String(asset?.fileName || (video ? 'video' : 'photo')).replace(/\.[a-z0-9]+$/i, '');
  return {
    key: asset.uri,
    uri: asset.uri,
    kind: video ? 'video' : 'image',
    mime,
    name: mime ? `${base}.${EXT[mime]}` : String(asset?.fileName || base),
    size: asset.fileSize || 0,
    duration: video ? Math.round(asset.duration || 0) : 0,
  };
}

/**
 * Adds picked assets to the list: skips ones already there, types the server
 * refuses, files over the size limit and anything past MAX_MEDIA.
 * → {list, badType, tooBig, overLimit}
 */
export function addMedia(list, assets) {
  const next = list.slice();
  let badType = 0;
  let tooBig = 0;
  let overLimit = 0;
  for (const a of assets || []) {
    if (!a?.uri || next.some(m => m.key === a.uri)) {
      continue;
    }
    const m = mediaOf(a);
    if (!m.mime) {
      badType += 1;
    } else if (m.size > (m.kind === 'video' ? MAX_VIDEO_BYTES : MAX_PHOTO_BYTES)) {
      tooBig += 1;
    } else if (next.length >= MAX_MEDIA) {
      overLimit += 1;
    } else {
      next.push(m);
    }
  }
  return {list: next, badType, tooBig, overLimit};
}

/** The toast after a pick that dropped files, or null. */
export function addMediaNote({badType, tooBig, overLimit}) {
  if (badType) {
    return MEDIA_TYPES_NOTE;
  }
  if (tooBig) {
    return `${tooBig === 1 ? 'A file is' : `${tooBig} files are`} too large (photos up to 15 MB, videos up to 100 MB)`;
  }
  if (overLimit) {
    return `Up to ${MAX_MEDIA} photos and videos per property`;
  }
  return null;
}

/**
 * The row's name: "Photo 2" / "Video 1", counted per kind. The picker's own
 * file names are random on iOS ("45C9AB30-91C0-….jpg"), so they aren't shown.
 */
export function mediaLabel(list, i) {
  const kind = list[i].kind;
  const n = list.slice(0, i + 1).filter(m => m.kind === kind).length;
  return `${kind === 'video' ? 'Video' : 'Photo'} ${n}`;
}

/** "2.4 MB" / "640 KB" / "" when unknown. */
export function fileSize(bytes) {
  if (!bytes) {
    return '';
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** "0:42" for a video row. */
export const clock = s => (s > 0 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '');

const files = n => `${n} ${n === 1 ? 'file' : 'files'}`;

/** Success summary's Media line. */
export function mediaSummary(total, failed = 0) {
  if (!total) {
    return 'Not added';
  }
  return failed ? `${total - failed} of ${files(total)} uploaded` : files(total);
}

/** Rows of the success summary, as the board lists them. */
export function summaryRows(f, media = {total: 0, failed: 0}) {
  const type = TYPES.find(t => t.key === f.type);
  const arr = ARRANGEMENTS.find(a => a.key === f.arrangement);
  const rows = [
    ['Property', f.name.trim()],
    ['Type', type ? type.label : ''],
    ['Arrangement', arr ? arr.summary : ''],
    ['Price', `₹ ${priceInput(f.price)}`],
    ['Media', mediaSummary(media.total, media.failed)],
    ['Contact', `${f.owner.trim()} · +91 ${f.phone}`],
  ];
  const message = f.message.trim();
  if (message) {
    rows.push(['Message', message]);
  }
  return rows;
}

/** The submit button's label while it works. */
export function busyLabel(step) {
  if (!step) {
    return null;
  }
  if (step.phase === 'upload') {
    return `Uploading ${step.done + 1} of ${step.total}…`;
  }
  return 'Sending…';
}

// The server's `errors` keys → the form's.
const SERVER_FIELDS = {
  propertyName: 'name',
  propertyType: 'type',
  mapLink: 'map',
  expectedPrice: 'price',
  arrangement: 'arrangement',
  contactName: 'owner',
  contactPhone: 'phone',
  message: 'message',
};

/** A 400's `errors` ({propertyName: "…"}) → {name: "…"} for the fields we show. */
export function serverFieldErrors(errors) {
  const out = {};
  for (const [k, v] of Object.entries(errors || {})) {
    const key = SERVER_FIELDS[k];
    if (key && typeof v === 'string' && v) {
      out[key] = v;
    }
  }
  return out;
}

/** Upload timeout: the server gives each request up to 5 minutes. */
export const uploadTimeout = m => (m.kind === 'video' ? 300000 : 90000);

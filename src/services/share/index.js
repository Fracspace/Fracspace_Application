// One way to share anything from the app (property, stay, concert, referral…).
//
// The link is a OneLink on the OVdL template with:
// - the routing params App.js `tryNavigate` reads (deep_link_value, then
//   deep_link_sub1 for the id; af_sub1/af_sub2 kept for the old referral
//   links), and
// - the social preview params (af_og_title / af_og_description /
//   af_og_image), so WhatsApp, iMessage and Telegram show the item's own card
//   instead of the template default (the App Store card).
//
// AppsFlyer's user invite API turns it into a short link. If that fails or is
// slow, the long link is shared instead: it routes and previews the same way.
//
// Always the bare template, never a dashboard short link like oh6t4r97: a
// dashboard link carries its own deep_link_value and preview, which win over
// ours.
//
// Images for the preview: public https JPG/PNG, about 1200×630, under about
// 300 KB (WhatsApp drops bigger ones and shows no picture).
import {Share} from 'react-native';
import appsFlyer from 'react-native-appsflyer';
import {ONELINK_ID, SHORT_LINK_TIMEOUT_MS, linkParams, longLink, shareMessage, str, withPreview} from './links';

let oneLinkIdSet = false;
/** The template the invite API builds on. Safe to call more than once. */
export function setUpShareLinks() {
  if (oneLinkIdSet) {
    return;
  }
  oneLinkIdSet = true;
  try {
    appsFlyer.setAppInviteOneLinkID(ONELINK_ID, () => {});
  } catch (e) {
    oneLinkIdSet = false;
  }
}

// Short links already made this session, by long link: sharing the same thing
// twice doesn't wait for AppsFlyer again.
const made = new Map();

/**
 * Short OneLink for `params`, or null if AppsFlyer fails or takes longer than
 * `timeoutMs` (the iOS SDK never reports a failure, so the timeout is the only
 * way out there).
 */
export function shortLink(params, {campaign, channel = 'app_share', timeoutMs = SHORT_LINK_TIMEOUT_MS} = {}) {
  const key = longLink(params);
  if (made.has(key)) {
    return Promise.resolve(made.get(key));
  }
  setUpShareLinks();
  return new Promise(resolve => {
    let done = false;
    const finish = url => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        resolve(url);
      }
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    try {
      appsFlyer.generateInviteLink(
        {channel, campaign: campaign || params.deep_link_value || 'share', userParams: params},
        url => {
          const ok = /^https:\/\//i.test(str(url)) ? str(url) : null;
          if (ok) {
            made.set(key, ok);
          }
          finish(ok);
        },
        () => finish(null),
      );
    } catch (e) {
      finish(null);
    }
  });
}

let busy = false;

/**
 * Open the share sheet for one thing.
 *
 * @param {object} o
 * @param {string} o.route    deep_link_value App.js routes on (property, property_share, stay_detail, concert_section…)
 * @param {string} [o.id]     deep_link_sub1: the thing's id / slug
 * @param {object} [o.params] more link params (af_sub1, deep_link_sub2…)
 * @param {string} [o.title]  preview title (≤60 chars)
 * @param {string} [o.description] preview text (≤150 chars)
 * @param {string|{uri:string}} [o.image] preview image (public https)
 * @param {string} [o.message] text shown above the link
 * @param {string} [o.campaign] AppsFlyer campaign name (defaults to the route)
 * @returns {Promise<{shared: boolean, url: string|null}>} shared = the user picked an app (iOS; Android always says yes)
 */
export async function shareLink({route, id, params, title, description, image, message, campaign} = {}) {
  if (busy) {
    return {shared: false, url: null};
  }
  busy = true;
  try {
    const p = linkParams({route, id, params, title, description, image});
    const url = (await shortLink(p, {campaign})) || longLink(p);
    const res = await Share.share({message: shareMessage(message, url)});
    return {shared: res?.action !== Share.dismissedAction, url};
  } finally {
    busy = false;
  }
}

/** Share a ready-made link (with the preview params added if it's a OneLink). */
export async function shareUrl(url, {message, ...preview} = {}) {
  const link = withPreview(url, preview);
  const res = await Share.share({message: shareMessage(message, link)});
  return {shared: res?.action !== Share.dismissedAction, url: link};
}

/** For tests. */
export function _reset() {
  made.clear();
  busy = false;
  oneLinkIdSet = false;
}

export {ONELINK_BASE, ONELINK_HOST, ONELINK_ID, SHORT_LINK_TIMEOUT_MS, clip, linkParams, longLink, previewImage, publicImage, RESIZER, shareMessage, withPreview} from './links';
export {propertyShare, stayShare, concertShare, INVITE_PREVIEW} from './kinds';

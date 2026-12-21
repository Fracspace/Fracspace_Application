// When the Home popup shows. At most one popup per launch, and only:
//   - after the launch splash, with Home focused and drawn for a moment;
//   - online, never on a launch that followed a deep link or a push, never
//     over the update popup (services/launch);
//   - once its media has downloaded (if that fails, nothing shows);
//   - if this user may see it again (frequency, maxShows; seen state per user
//     on this device, keyed by id + version).
// Because it only shows while Home is focused, it can't cover the KYC tab or
// the profile screens; it closes if Home loses focus.
import {useCallback, useEffect, useRef, useState} from 'react';
import {Image} from 'react-native';
import {trackEvent} from '@services/analytics';
import {useLaunchState, getLaunchState} from '@services/launch';
import {useOnline} from '@services/net';
import {readJSON, writeJSON} from '@services/storage';
import {useSession} from '@hooks/useSession';
import {fetchPopups} from './api';
import {cleanPopups, pickPopup, recordShow, refetchDelay, seenKeyFor} from './popupLogic';

const SETTLE_MS = 1200; // let Home draw before the popup comes up
const MEDIA_TIMEOUT_MS = 10000;

let handled = false; // a popup was shown (or its media failed) this launch
let refetchTimer = null;

/** Download the image (or the video's poster) first; false when it fails. */
function preload(media) {
  if (!media) {
    return Promise.resolve(true);
  }
  const url = media.type === 'video' ? media.poster : media.url;
  let t;
  return Promise.race([
    Image.prefetch(url).then(Boolean),
    new Promise(resolve => {
      t = setTimeout(() => resolve(false), MEDIA_TIMEOUT_MS);
    }),
  ])
    .catch(() => false)
    .finally(() => clearTimeout(t));
}

const allowed = launch => !launch.linked && !launch.blocks.length;

/** → {popup, close(how)}; `popup` is the one to draw, or null. */
export function useHomePopup(focused) {
  const {email} = useSession();
  const online = useOnline();
  const launch = useLaunchState();
  const [popup, setPopup] = useState(null);
  const [tick, setTick] = useState(0); // bumped to look again at nextChangeAt
  const live = useRef({focused, online});
  live.current = {focused, online};

  useEffect(() => {
    if (handled || popup || !focused || !online || !allowed(launch)) {
      return undefined;
    }
    let alive = true;
    const timer = setTimeout(async () => {
      try {
        const fetchedAt = Date.now();
        const data = cleanPopups(await fetchPopups());
        if (!alive || !data) {
          return;
        }
        // Dates are checked on the server's clock (serverTime + time since).
        const serverNow = (Date.parse(data.serverTime) || fetchedAt) + (Date.now() - fetchedAt);
        const seenKey = seenKeyFor(email);
        const seen = (await readJSON(seenKey)) || {};
        const p = pickPopup(data.popups, {seen, serverNow, deviceNow: Date.now()});
        if (!p) {
          const wait = refetchDelay(data);
          if (wait && !refetchTimer) {
            refetchTimer = setTimeout(() => {
              refetchTimer = null;
              setTick(n => n + 1);
            }, wait);
          }
          return;
        }
        if (!(await preload(p.media))) {
          handled = true;
          trackEvent('home_popup_media_fail', {popup_id: p.id, popup_version: p.version, media_type: p.media.type});
          return;
        }
        // Still fine to show? (A link may have opened, or Home lost focus, meanwhile.)
        if (!alive || handled || !live.current.focused || !live.current.online || !allowed(getLaunchState())) {
          return;
        }
        handled = true;
        setPopup(p);
        writeJSON(seenKey, recordShow(seen, p, Date.now()));
        trackEvent('home_popup_shown', {popup_id: p.id, popup_version: p.version, frequency: p.frequency});
      } catch (e) {
        // No popup this time; the next launch asks again.
      }
    }, SETTLE_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [focused, online, launch, email, popup, tick]);

  const close = useCallback(
    how => {
      setPopup(cur => {
        if (cur && how) {
          trackEvent('home_popup_dismiss', {popup_id: cur.id, popup_version: cur.version, how});
        }
        return null;
      });
    },
    [],
  );

  // Home lost focus or a link opened: the popup goes.
  useEffect(() => {
    if (popup && (!focused || launch.linked)) {
      close('away');
    }
  }, [popup, focused, launch.linked, close]);

  return {popup, close};
}

/** Tests only: a fresh launch. */
export function _resetPopupLaunch() {
  handled = false;
  clearTimeout(refetchTimer);
  refetchTimer = null;
}

// Is the phone online? One answer for the whole app (the offline screen and
// the screens that reload when the connection comes back).
//
// - Offline means no network at all, or a network with no internet behind it
//   (Wi-Fi without internet, a hotel login page, mobile data that ran out):
//   NetInfo's `isInternetReachable === false`. `null` (not checked yet) counts
//   as online.
// - Offline is only reported after it has lasted OFFLINE_AFTER_MS, so the
//   short drop when the phone switches between Wi-Fi and mobile data (or
//   comes back from the PayU / UPI app) doesn't flash the offline screen.
//   Coming back online is reported at once.
import {useSyncExternalStore} from 'react';
import NetInfo from '@react-native-community/netinfo';

export const OFFLINE_AFTER_MS = 2000;

/** NetInfo state → offline? Pure, for tests. */
export const isOfflineState = s => !!s && (s.isConnected === false || s.isInternetReachable === false);

let online = true;
let timer = null;
const listeners = new Set();
const reconnects = new Set();

function set(next) {
  if (next === online) {
    return;
  }
  online = next;
  listeners.forEach(fn => fn());
  if (next) {
    reconnects.forEach(fn => {
      try {
        fn();
      } catch (e) {}
    });
  }
}

function apply(state) {
  if (isOfflineState(state)) {
    if (online && !timer) {
      timer = setTimeout(() => {
        timer = null;
        set(false);
      }, OFFLINE_AFTER_MS);
    }
  } else {
    clearTimeout(timer);
    timer = null;
    set(true);
  }
}

let started = false;
function start() {
  if (!started) {
    started = true;
    NetInfo.addEventListener(apply);
  }
}

const subscribe = fn => {
  start();
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const isOnline = () => online;

/** true while online (re-renders when that changes). */
export function useOnline() {
  return useSyncExternalStore(subscribe, isOnline);
}

/** Calls `fn` each time the phone comes back online. Returns the unsubscribe. */
export function onReconnect(fn) {
  start();
  reconnects.add(fn);
  return () => reconnects.delete(fn);
}

/** Checks again now (the offline screen's Try again). → true if online. */
export async function recheck() {
  try {
    const state = await NetInfo.refresh();
    const offline = isOfflineState(state);
    if (!offline) {
      apply(state);
    }
    return !offline;
  } catch (e) {
    return false;
  }
}

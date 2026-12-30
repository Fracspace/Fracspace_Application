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
// - iOS has no system "internet works" answer: NetInfo loads a Google test
//   page every 60s and one failed or slow load (15s) reads as no internet,
//   then it checks again 5s later. So with a network still connected, iOS
//   waits IOS_NO_INTERNET_AFTER_MS, long enough for that second check.
// - While offline, a network that has just connected but isn't checked yet
//   (isInternetReachable null, e.g. joining a Wi-Fi) keeps the app offline;
//   if no answer comes within UNKNOWN_ONLINE_AFTER_MS it counts as online.
import {useSyncExternalStore} from 'react';
import {Platform} from 'react-native';
import NetInfo from '@react-native-community/netinfo';

export const OFFLINE_AFTER_MS = 2000;
export const IOS_NO_INTERNET_AFTER_MS = 8000;
export const UNKNOWN_ONLINE_AFTER_MS = 10000;

/** NetInfo state → offline? Pure, for tests. */
export const isOfflineState = s => !!s && (s.isConnected === false || s.isInternetReachable === false);

/** How long `state` must last before it counts as offline. */
export const offlineDelay = (s, os = Platform.OS) => (os === 'ios' && s?.isConnected !== false ? IOS_NO_INTERNET_AFTER_MS : OFFLINE_AFTER_MS);

/** Connected, internet not checked yet. */
const isUnknown = s => !!s && s.isConnected !== false && s.isInternetReachable == null;

let online = true;
let timer = null;
let timerDue = 0; // when `timer` fires (ms since epoch)
let unknownTimer = null;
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

function clearTimers() {
  clearTimeout(timer);
  clearTimeout(unknownTimer);
  timer = null;
  unknownTimer = null;
}

function apply(state) {
  if (isOfflineState(state)) {
    clearTimeout(unknownTimer);
    unknownTimer = null;
    if (!online) {
      return;
    }
    // A later, surer "offline" (network gone) may shorten the wait, never lengthen it.
    const delay = offlineDelay(state);
    const due = Date.now() + delay;
    if (!timer || due < timerDue) {
      clearTimeout(timer);
      timerDue = due;
      timer = setTimeout(() => {
        timer = null;
        set(false);
      }, delay);
    }
  } else if (!online && isUnknown(state)) {
    // Offline and a network just connected: wait for its check.
    if (!unknownTimer) {
      unknownTimer = setTimeout(() => {
        unknownTimer = null;
        set(true);
      }, UNKNOWN_ONLINE_AFTER_MS);
    }
  } else {
    clearTimers();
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

/** Calls `fn` whenever online / offline changes. Returns the unsubscribe. */
export const onChange = subscribe;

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
    if (isOfflineState(state)) {
      return false;
    }
    apply(state);
    return online;
  } catch (e) {
    return false;
  }
}

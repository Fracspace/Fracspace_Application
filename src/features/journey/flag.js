// The journey's switch: `account.purchase` from GET /app/flags (guide, Stage 0).
// Read when first used, on every return to the foreground, every
// refreshAfterSec while the app is open, and when nextChangeAt is due.
// Any failure reads as `hidden` (the server's default), so an offline phone
// looks like one before launch.
//
// The last answer is kept on the phone and used at launch until the server
// answers again, so Home doesn't show the announcements first and then swap
// to the journey. `known` is false only on a first launch before any answer.
//
// Separate from the Hub's flag store (Screen/flags), which keeps its saved
// copy when a call fails; this switch must fall back to hidden instead.
import {useEffect, useSyncExternalStore} from 'react';
import {AppState} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {getFlags} from './api';
import {nextFlagsDelay, purchaseFlagOf} from './logic';

const DEFAULT_REFRESH_MS = 300 * 1000;
const KEY = 'journey:purchaseFlag:v1';

let snap = {flag: 'hidden', known: false};
let fetched = false;
let started = false;
let timer = null;
let inflight = null;
let nextDelay = DEFAULT_REFRESH_MS;
const listeners = new Set();

function set(flag, known = true) {
  if (flag !== snap.flag || known !== snap.known) {
    snap = {flag, known};
    listeners.forEach(fn => fn());
  }
}

function schedule() {
  clearTimeout(timer);
  timer = AppState.currentState === 'active' ? setTimeout(refreshPurchaseFlag, nextDelay) : null;
}

/** Reads /app/flags now (one call at a time). */
export function refreshPurchaseFlag() {
  if (!inflight) {
    inflight = getFlags()
      .then(d => {
        fetched = true;
        const f = purchaseFlagOf(d);
        set(f);
        nextDelay = nextFlagsDelay(d);
        AsyncStorage.setItem(KEY, f).catch(() => {});
      })
      .catch(() => {
        fetched = true;
        set('hidden'); // not saved: one failed call shouldn't hide it next launch
        nextDelay = DEFAULT_REFRESH_MS;
      })
      .finally(() => {
        inflight = null;
        schedule();
      });
  }
  return inflight;
}

/** Starts the reads once (the first screen that asks). */
export function startPurchaseFlag() {
  if (started) {
    return;
  }
  started = true;
  refreshPurchaseFlag();
  AppState.addEventListener('change', state => {
    if (state === 'active') {
      refreshPurchaseFlag();
    } else {
      clearTimeout(timer);
      timer = null;
    }
  });
}

// The saved answer, as soon as storage gives it (a few ms after launch);
// ignored if the server already answered.
AsyncStorage.getItem(KEY)
  .then(v => {
    if (!fetched && (v === 'live' || v === 'hidden')) {
      set(v);
    }
  })
  .catch(() => {});

export const getPurchaseFlag = () => snap.flag;

const subscribe = fn => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const read = () => snap;

/** {flag: 'live' | 'hidden', known}; re-renders when either changes. */
export function usePurchaseFlagState() {
  useEffect(startPurchaseFlag, []);
  return useSyncExternalStore(subscribe, read);
}

/** 'live' | 'hidden'; re-renders when it flips. */
export function usePurchaseFlag() {
  return usePurchaseFlagState().flag;
}

/** Tests only. */
export function __resetPurchaseFlag() {
  clearTimeout(timer);
  snap = {flag: 'hidden', known: false};
  fetched = false;
  started = false;
  timer = null;
  inflight = null;
  nextDelay = DEFAULT_REFRESH_MS;
}

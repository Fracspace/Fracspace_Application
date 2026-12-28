// The journey's switch: `account.purchase` from GET /app/flags (guide, Stage 0).
// Read when first used, on every return to the foreground, every
// refreshAfterSec while the app is open, and when nextChangeAt is due.
// A failure keeps the last real answer; before any answer it reads as
// `hidden` (the server's default), so a first launch offline looks like one
// before launch. A real 'hidden' answer (a rollback) still hides at once.
//
// The last answer is kept on the phone and used at launch until the server
// answers again, so Home doesn't show the announcements first and then swap
// to the journey. `known` is false only on a first launch before any answer.
//
// `served` is the last answer the server actually gave (or the saved one),
// never a failed call's 'hidden': the purchase screens close only when the
// switch was really turned off (a rollback), not on a network blip mid-payment.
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

let snap = {flag: 'hidden', known: false, served: null};
let fetched = false;
let started = false;
let timer = null;
let inflight = null;
let nextDelay = DEFAULT_REFRESH_MS;
const listeners = new Set();

function set(flag, known = true, served = snap.served) {
  if (flag !== snap.flag || known !== snap.known || served !== snap.served) {
    snap = {flag, known, served};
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
        set(f, true, f);
        nextDelay = nextFlagsDelay(d);
        AsyncStorage.setItem(KEY, f).catch(() => {});
      })
      .catch(() => {
        fetched = true;
        // A failed call keeps the last real answer (saved or served), so a
        // slow network doesn't swap Home's purchase header for the
        // announcements; with no answer yet it reads as hidden.
        set(snap.served || 'hidden');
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
      set(v, true, v);
    }
  })
  .catch(() => {});

export const getPurchaseFlag = () => snap.flag;

/** The server's last real answer ('live' | 'hidden'), or null before any. */
export const getServedPurchaseFlag = () => snap.served;

const subscribe = fn => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const read = () => snap;

/** {flag: 'live' | 'hidden', known, served}; re-renders when either changes. */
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
  snap = {flag: 'hidden', known: false, served: null};
  fetched = false;
  started = false;
  timer = null;
  inflight = null;
  nextDelay = DEFAULT_REFRESH_MS;
}

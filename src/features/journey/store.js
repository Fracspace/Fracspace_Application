// One shared copy of GET /onboarding/me for the journey screens (and, later,
// the Home card and Profile row). Re-read on focus, pull-to-refresh, app
// foreground, reconnect, return from PayU and after every write: nothing is
// pushed to the app (guide, "How each change reaches the app").
import {useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore} from 'react';
import {AppState} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useFocusEffect} from '@react-navigation/native';
import {AppContext} from '@legacy/index';
import {useReconnect} from '@hooks/useReconnect';
import {acknowledgeDocuments, getOnboarding} from './api';
import {cleanOnboarding, heroCase, journeySummary} from './logic';
import {getPurchaseFlag, refreshPurchaseFlag, usePurchaseFlagState} from './flag';
import {__resetSignings, refreshSignings} from './signing';

// `owner` is the account the data belongs to, so after logout / login as
// someone else no screen shows the previous customer's purchase.
// `confirming`: caseId → {at, paid} for cases whose PayU page the customer
// just left; the screen says "we'll confirm" until paid moves or time passes.
let state = {raw: null, owner: null, loading: false, error: null, confirming: {}};
let currentOwner = null;
const subs = new Set();
const emit = next => {
  state = {...state, ...next};
  subs.forEach(fn => fn());
};

export const CONFIRM_WINDOW_MS = 15 * 60 * 1000;

// The last /onboarding/me answer and whose it was, kept on the phone so Home
// can draw the right header on the first frame after launch (guide: "keep
// the last known purchase data if you cache it"). Only shown to the same
// account, and replaced by the server's answer as soon as it comes.
const ME_KEY = 'journey:me:v1';
let saved = null; // {owner, raw}
AsyncStorage.getItem(ME_KEY)
  .then(v => {
    const s = v && JSON.parse(v);
    if (s?.owner && s.raw && !state.raw) {
      saved = s;
      emit({});
    }
  })
  .catch(() => {});

// Short hash of the login token: tells accounts apart without keeping the
// token itself next to the saved purchase.
const hash = str => {
  let h = 7;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) % 2147483647;
  }
  return h.toString(36);
};

/**
 * Whose purchase this is: email, else phone, else the login token (some
 * logins and a failed profile fetch leave the email empty). null = no
 * account known: nothing is shown or read.
 */
export function accountKey(g) {
  const email = g?.userEmail || g?.userDetails?.email;
  if (email) {
    return `e:${String(email).trim().toLowerCase()}`;
  }
  if (g?.userPhone) {
    return `p:${String(g.userPhone).replace(/\s/g, '')}`;
  }
  return g?.token ? `t:${hash(String(g.token))}` : null;
}

function setOwner(owner) {
  if (owner !== currentOwner) {
    currentOwner = owner;
    // Called while rendering: change the copy quietly (no emit); the raw data
    // is already hidden by the owner check in useJourney.
    if (Object.keys(state.confirming).length) {
      state = {...state, confirming: {}};
    }
  }
}

let inflight = null;
let inflightOwner;
/**
 * Reads /onboarding/me (one call at a time per account). `fresh`: the caller
 * just changed something (a transfer report), so a read that started before
 * it doesn't count: wait for it, then read again.
 */
export function refreshJourney({fresh = false} = {}) {
  if (!currentOwner) {
    return Promise.resolve(); // no account yet: the call could only fail
  }
  if (fresh && inflight && inflightOwner === currentOwner) {
    return inflight.then(() => refreshJourney());
  }
  // The agreements to sign go with every purchase read (memory only, see signing.js).
  refreshSignings(currentOwner);
  if (!inflight || inflightOwner !== currentOwner) {
    const owner = currentOwner;
    inflightOwner = owner;
    emit({loading: true});
    const p = getOnboarding()
      .then(raw => {
        if (owner === currentOwner) {
          emit({raw, owner, loading: false, error: null});
          if (owner) {
            saved = {owner, raw};
            AsyncStorage.setItem(ME_KEY, JSON.stringify(saved)).catch(() => {});
          }
        }
      })
      .catch(error => {
        if (owner !== currentOwner) {
          return;
        }
        // 401: the login is gone; don't keep showing the money we had.
        const drop = state.owner !== owner || error?.status === 401;
        if (error?.status === 401) {
          saved = null;
          AsyncStorage.removeItem(ME_KEY).catch(() => {});
        }
        emit({loading: false, error, ...(drop && {raw: null, owner})});
      })
      .finally(() => {
        if (inflight === p) {
          inflight = null;
        }
      });
    inflight = p;
  }
  return inflight;
}

/**
 * "I have received my documents" for one case, then a fresh read so the
 * steps and Home follow. Throws the ApiError (see documentError).
 */
export async function confirmDocuments(caseId) {
  await acknowledgeDocuments(caseId);
  await refreshJourney({fresh: true});
}

/** Home's pull-to-refresh: the switch, then the purchase only if it is live. */
export const refreshJourneyIfLive = () => refreshPurchaseFlag().then(() => (getPurchaseFlag() === 'live' ? refreshJourney() : null));

/**
 * The customer came back from the PayU page of `caseId`. `seen` = ids of the
 * payments listed when the page opened, so only a payment that arrives
 * after it counts as this one.
 */
export function markPayUReturn(caseId, seen = []) {
  emit({confirming: {...state.confirming, [caseId]: {at: Date.now(), seen}}});
  return refreshJourney();
}

/**
 * After a PayU return, from the payments now listed:
 *   'confirmed'  a new online (payu_link) payment, verified
 *   null         a new online payment waiting for accounts (the "being
 *                verified" banner says so), or the window has passed
 *   'confirming' nothing new yet (PayU's check runs every 5 minutes)
 * Other money (a bank transfer verified meanwhile) is not this payment.
 */
export function confirmState(c, conf = state.confirming, now = Date.now()) {
  const x = c && conf[c.id];
  if (!x || now - x.at > CONFIRM_WINDOW_MS) {
    return null;
  }
  const seen = new Set(x.seen || []);
  const fresh = c.payments.filter(p => p.direction === 'in' && p.mode === 'payu_link' && p.status !== 'rejected' && !seen.has(p.id));
  if (fresh.some(p => p.status === 'verified')) {
    return 'confirmed';
  }
  return fresh.length ? null : 'confirming';
}

export function clearConfirm(caseId) {
  if (state.confirming[caseId]) {
    const next = {...state.confirming};
    delete next[caseId];
    emit({confirming: next});
  }
}

const subscribe = fn => {
  subs.add(fn);
  return () => subs.delete(fn);
};
const read = () => state;

/**
 * The shared purchase data: {flag, live, hasCase, cases, summary, loading,
 * error, confirming, refresh}. `live` is the switch; screens reached
 * directly (a test route, a notification later) still draw the cases.
 * `whenLive`: only read /onboarding/me while the switch is live (Home, so a
 * customer without the feature costs no call); it reads as soon as it flips.
 */
export function useJourney({refreshOnFocus = true, whenLive = false} = {}) {
  const snap = useSyncExternalStore(subscribe, read);
  const {flag, known: flagKnown} = usePurchaseFlagState();
  const {globalState} = useContext(AppContext) || {};
  const owner = accountKey(globalState);
  setOwner(owner);
  const focused = useRef(false);
  const reads = refreshOnFocus && (!whenLive || flag === 'live');

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      if (reads) {
        refreshJourney();
      }
      return () => {
        focused.current = false;
      };
    }, [reads]),
  );
  useReconnect(() => reads && refreshJourney());

  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active' && focused.current && reads) {
        refreshJourney();
      }
    });
    return () => sub.remove();
  }, [reads]);

  const mine = snap.owner === owner;
  const raw = !owner ? null : mine && snap.raw ? snap.raw : saved?.owner === owner ? saved.raw : null;
  const data = useMemo(() => (raw ? cleanOnboarding(raw) : null), [raw]);
  const error = owner && (mine || !snap.raw) ? snap.error : null;
  return {
    // false only while Home can't tell yet whether to show the journey:
    // switch never answered, or live with no purchase answer (saved or fresh).
    settled: flagKnown && (flag !== 'live' || !owner || !!data || !!error),
    flag,
    live: flag === 'live',
    loaded: !!data,
    hasCase: !!data?.hasCase,
    cases: data?.cases || [],
    summary: journeySummary(flag, data),
    // Home's hero: the case to show while the switch is live, else null.
    hero: flag === 'live' && data?.hasCase ? heroCase(data.cases, c => confirmState(c, snap.confirming) === 'confirming') : null,
    loading: snap.loading,
    error,
    confirming: snap.confirming,
    refresh: refreshJourney,
    owner,
  };
}

/** Tests only. */
export function __resetJourney() {
  state = {raw: null, owner: null, loading: false, error: null, confirming: {}};
  currentOwner = null;
  inflight = null;
  saved = null;
  __resetSignings();
}

// Agreements to sign online (GET /onboarding/me/signing, guide "One
// purchase", 4.4), read with every /onboarding/me read (store.js calls
// refreshSignings). Kept in memory only: each `url` is personal, so unlike
// the purchase it is never saved on the phone, logged or shared.
import {useSyncExternalStore} from 'react';
import {getSignings} from './api';
import {cleanSignings} from './logic';

// `list`: null until the first answer, or after a failed read (no card then;
// the rest of the screen stays). `slow`: ids still your_turn 30 s after
// their page closed, so the card keeps saying it can take a few minutes.
let state = {owner: null, list: null, slow: {}};
const subs = new Set();
const emit = next => {
  state = {...state, ...next};
  subs.forEach(fn => fn());
};

let inflight = null;
let inflightOwner;

/** Reads the signings for `owner` (one call at a time); resolves to the cleaned list or null. */
export function refreshSignings(owner) {
  if (!owner) {
    return Promise.resolve(null);
  }
  if (owner !== state.owner) {
    emit({owner, list: null, slow: {}}); // someone else's: drop it at once
  }
  if (!inflight || inflightOwner !== owner) {
    inflightOwner = owner;
    const p = getSignings()
      .then(d => cleanSignings(d))
      .catch(() => null)
      .then(list => {
        if (owner === state.owner) {
          emit({list});
        }
        return owner === state.owner ? list : null;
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

/** Remember (or forget) that this signing's page closed 30 s ago and it still reads your_turn. */
export function markSlow(id, on = true) {
  if (!!state.slow[id] !== on) {
    const slow = {...state.slow};
    if (on) {
      slow[id] = true;
    } else {
      delete slow[id];
    }
    emit({slow});
  }
}

const subscribe = fn => {
  subs.add(fn);
  return () => subs.delete(fn);
};
const read = () => state;

/** {list, slow} for this account (list null = no card). */
export function useSignings(owner) {
  const snap = useSyncExternalStore(subscribe, read);
  return snap.owner === owner && owner ? {list: snap.list, slow: snap.slow} : {list: null, slow: {}};
}

/** Tests only. */
export function __resetSignings() {
  state = {owner: null, list: null, slow: {}};
  inflight = null;
}

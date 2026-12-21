// What this launch is doing, for things that must not get in its way (the
// Home popup). App.js reports:
//   - noteLinkOpen(source): a deep link or a push opened (or is opening) a
//     screen. Stays set for the rest of the process: a launch that followed a
//     link never shows the popup.
//   - setLaunchBlock(key, on): something covers the app for now (the launch
//     splash, the update popup).
import {useSyncExternalStore} from 'react';

let state = {linked: null, blocks: ['splash']};
const listeners = new Set();

function set(next) {
  state = next;
  listeners.forEach(fn => fn());
}

export function noteLinkOpen(source = 'link') {
  if (!state.linked) {
    set({...state, linked: String(source)});
  }
}

export function setLaunchBlock(key, on) {
  const has = state.blocks.includes(key);
  if (on && !has) {
    set({...state, blocks: [...state.blocks, key]});
  } else if (!on && has) {
    set({...state, blocks: state.blocks.filter(k => k !== key)});
  }
}

export const getLaunchState = () => state;

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** {linked: source | null, blocks: [keys]}; re-renders when it changes. */
export const useLaunchState = () => useSyncExternalStore(subscribe, getLaunchState);

/** Tests only. */
export function _reset() {
  set({linked: null, blocks: ['splash']});
}

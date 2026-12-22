// Layout store for server-driven screens (GET /app/layout?screen=…).
// Same behaviour as Screen/flags/flagStore.js: shows the saved copy (or the
// bundled default) at once, refreshes in the background, never blocks and
// never throws. Refreshes on first use, on return to the foreground after
// 60 s, every refreshAfterSec while open, and when nextChangeAt is due.
import {AppState} from 'react-native';
import {request} from '@services/http/client';
import {onReconnect} from '@services/net';
import {readJSON, remove, writeJSON} from '@services/storage';
import {isNotPublished} from './notPublished';
import {DEFAULT_LAYOUTS} from './defaults';
import {clean, sectionList} from './cleanLayout';

export {clean};

const KEY = screen => `appLayout:v1:${screen}`;
const STALE_MS = 60 * 1000;
const DEFAULT_REFRESH_MS = 300 * 1000;

// screen → {layout, fetchedAt, timer, inflight, nextDelay, listeners, started}
const screens = {};

function entry(screen) {
  if (!screens[screen]) {
    screens[screen] = {
      layout: clean(DEFAULT_LAYOUTS[screen], screen),
      fetchedAt: 0,
      timer: null,
      inflight: null,
      nextDelay: DEFAULT_REFRESH_MS,
      listeners: new Set(),
      started: false,
    };
  }
  return screens[screen];
}

function apply(e, next) {
  if (next.version === e.layout.version && JSON.stringify(next.sections) === JSON.stringify(e.layout.sections)) {
    return;
  }
  e.layout = next;
  e.listeners.forEach(fn => fn());
}

function schedule(screen) {
  const e = entry(screen);
  clearTimeout(e.timer);
  e.timer = AppState.currentState === 'active' && e.listeners.size ? setTimeout(() => refresh(screen), e.nextDelay) : null;
}

/** Fetch one screen's layout now (one call at a time per screen). */
export function refresh(screen) {
  const e = entry(screen);
  if (!e.inflight) {
    e.inflight = request('GET', '/app/layout', {params: {screen}, timeout: 5000})
      .then(d => {
        // An empty or broken response keeps what we have.
        if (!sectionList(d)) {
          throw new Error('bad layout');
        }
        const next = clean(d, screen);
        e.fetchedAt = Date.now();
        apply(e, next);
        writeJSON(KEY(screen), {layout: d, fetchedAt: e.fetchedAt});
        e.nextDelay = d.refreshAfterSec > 0 ? d.refreshAfterSec * 1000 : DEFAULT_REFRESH_MS;
        // Time the scheduled change on the server's clock, not this phone's.
        const due = Date.parse(d.nextChangeAt) - Date.parse(d.serverTime);
        if (due > 0 && due < e.nextDelay) {
          e.nextDelay = due + 1000;
        }
      })
      .catch(err => {
        // Nothing published (or ops unpublished it): back to the bundled default.
        if (isNotPublished(err)) {
          e.fetchedAt = Date.now();
          apply(e, clean(DEFAULT_LAYOUTS[screen], screen));
          remove(KEY(screen));
        }
        e.nextDelay = DEFAULT_REFRESH_MS;
      })
      .finally(() => {
        e.inflight = null;
        schedule(screen);
      });
  }
  return e.inflight;
}

function start(screen) {
  const e = entry(screen);
  if (e.started) {
    return;
  }
  e.started = true;
  readJSON(KEY(screen))
    .then(saved => {
      if (saved?.layout && !e.fetchedAt) {
        e.fetchedAt = saved.fetchedAt || 0;
        apply(e, clean(saved.layout, screen));
      }
    })
    .finally(() => refresh(screen));
}

export const getLayout = screen => entry(screen).layout;

export function subscribe(screen, fn) {
  const e = entry(screen);
  e.listeners.add(fn);
  start(screen);
  schedule(screen);
  return () => {
    e.listeners.delete(fn);
    if (!e.listeners.size) {
      clearTimeout(e.timer);
      e.timer = null;
    }
  };
}

// Back online: refresh the layouts on screen (a failed fetch may have left the default).
onReconnect(() => Object.keys(screens).forEach(screen => screens[screen].listeners.size && refresh(screen)));

AppState.addEventListener('change', state => {
  Object.keys(screens).forEach(screen => {
    const e = screens[screen];
    if (state !== 'active') {
      clearTimeout(e.timer);
      e.timer = null;
    } else if (e.listeners.size && Date.now() - e.fetchedAt > STALE_MS) {
      refresh(screen);
    } else {
      schedule(screen);
    }
  });
});

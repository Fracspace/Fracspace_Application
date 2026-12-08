// Slides for the Home header carousel (GET /app/announcements). Same rules as
// layoutStore: show the saved copy (or the bundled default) at once, refresh
// in the background, never block and never throw. Refreshes on first use, on
// return to the foreground after 60 s, every refreshAfterSec while in use, and
// when nextChangeAt is due. An empty slides list from the server hides the
// carousel; a failed call keeps what we have.
import {AppState} from 'react-native';
import {useSyncExternalStore} from 'react';
import {request} from '@services/http/client';
import {onReconnect} from '@services/net';
import {readJSON, remove, writeJSON} from '@services/storage';
import {isNotPublished} from './notPublished';
import {DEFAULT_ANNOUNCEMENTS} from './defaults';
import {cleanAnnouncements} from './cleanAnnouncements';

const KEY = 'appAnnouncements:v1';
const STALE_MS = 60 * 1000;
const DEFAULT_REFRESH_MS = 300 * 1000;

const s = {
  data: cleanAnnouncements(DEFAULT_ANNOUNCEMENTS),
  source: 'bundled', // 'bundled' | 'cache' | 'live'
  fetchedAt: 0,
  timer: null,
  inflight: null,
  nextDelay: DEFAULT_REFRESH_MS,
  listeners: new Set(),
  started: false,
};

function apply(next, source) {
  s.source = source;
  if (next.version === s.data.version && JSON.stringify(next.slides) === JSON.stringify(s.data.slides)) {
    return;
  }
  s.data = next;
  s.listeners.forEach(fn => fn());
}

function schedule() {
  clearTimeout(s.timer);
  s.timer = AppState.currentState === 'active' && s.listeners.size ? setTimeout(refresh, s.nextDelay) : null;
}

/** Fetch the slides now (one call at a time). */
export function refresh() {
  if (!s.inflight) {
    s.inflight = request('GET', '/app/announcements', {timeout: 5000})
      .then(d => {
        if (!Array.isArray(d?.slides)) {
          throw new Error('bad announcements');
        }
        s.fetchedAt = Date.now();
        apply(cleanAnnouncements(d), 'live');
        writeJSON(KEY, {data: d, fetchedAt: s.fetchedAt});
        s.nextDelay = d.refreshAfterSec > 0 ? d.refreshAfterSec * 1000 : DEFAULT_REFRESH_MS;
        const due = Date.parse(d.nextChangeAt) - Date.parse(d.serverTime);
        if (due > 0 && due < s.nextDelay) {
          s.nextDelay = due + 1000;
        }
      })
      .catch(e => {
        // Nothing published (or ops unpublished it): back to the bundled slides.
        if (isNotPublished(e)) {
          s.fetchedAt = Date.now();
          apply(cleanAnnouncements(DEFAULT_ANNOUNCEMENTS), 'bundled');
          remove(KEY);
        }
        s.nextDelay = DEFAULT_REFRESH_MS;
      })
      .finally(() => {
        s.inflight = null;
        schedule();
      });
  }
  return s.inflight;
}

function start() {
  if (s.started) {
    return;
  }
  s.started = true;
  readJSON(KEY)
    .then(saved => {
      if (saved?.data && !s.fetchedAt) {
        s.fetchedAt = saved.fetchedAt || 0;
        apply(cleanAnnouncements(saved.data), 'cache');
      }
    })
    .finally(refresh);
}

function subscribe(fn) {
  s.listeners.add(fn);
  start();
  schedule();
  return () => {
    s.listeners.delete(fn);
    if (!s.listeners.size) {
      clearTimeout(s.timer);
      s.timer = null;
    }
  };
}

const get = () => s.data;

/** {version, slides}: the current carousel slides; re-renders when they change. */
export function useAnnouncements() {
  return useSyncExternalStore(subscribe, get);
}

onReconnect(() => s.listeners.size && refresh()); // back online

AppState.addEventListener('change', state => {
  if (state !== 'active') {
    clearTimeout(s.timer);
    s.timer = null;
  } else if (s.listeners.size && Date.now() - s.fetchedAt > STALE_MS) {
    refresh();
  } else {
    schedule();
  }
});

// A small store for one backend-published content list (GET /app/stories,
// GET /app/press …). Same rules as layoutStore and announcementsStore: show
// the saved copy (or the bundled default) at once, refresh in the background,
// never block and never throw. Refreshes on first use, on return to the
// foreground after 60 s, and every refreshAfterSec (default 5 min) while in
// use. `404 not_published` means "use the bundled default" (the saved copy is
// dropped); any other failure keeps what we have.
import {AppState} from 'react-native';
import {useSyncExternalStore} from 'react';
import {request} from '@services/http/client';
import {onReconnect} from '@services/net';
import {readJSON, remove, writeJSON} from '@services/storage';

const STALE_MS = 60 * 1000;
const DEFAULT_REFRESH_MS = 300 * 1000;

import {isNotPublished} from './notPublished';

export {isNotPublished};

/**
 * `clean(data)` turns the response's `data` into what the screen draws, or
 * returns null when the response is unusable (then the current copy stays).
 * `fallback` is the bundled default, already cleaned.
 */
export function createContentStore({path, key, clean, fallback}) {
  const s = {
    data: fallback,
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
    if (JSON.stringify(next) === JSON.stringify(s.data)) {
      return;
    }
    s.data = next;
    s.listeners.forEach(fn => fn());
  }

  function schedule() {
    clearTimeout(s.timer);
    s.timer = AppState.currentState === 'active' && s.listeners.size ? setTimeout(refresh, s.nextDelay) : null;
  }

  function refresh() {
    if (!s.inflight) {
      s.inflight = request('GET', path, {timeout: 5000})
        .then(d => {
          const next = clean(d);
          if (next == null) {
            throw new Error(`bad ${path}`);
          }
          s.fetchedAt = Date.now();
          apply(next, 'live');
          writeJSON(key, {data: d, fetchedAt: s.fetchedAt});
          s.nextDelay = d?.refreshAfterSec > 0 ? d.refreshAfterSec * 1000 : DEFAULT_REFRESH_MS;
        })
        .catch(e => {
          if (isNotPublished(e)) {
            s.fetchedAt = Date.now();
            apply(fallback, 'bundled');
            remove(key);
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
    readJSON(key)
      .then(saved => {
        const next = saved?.data ? clean(saved.data) : null;
        if (next != null && !s.fetchedAt) {
          s.fetchedAt = saved.fetchedAt || 0;
          apply(next, 'cache');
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

  return {
    refresh,
    get,
    /** The current content; re-renders when it changes. */
    useContent: () => useSyncExternalStore(subscribe, get),
  };
}

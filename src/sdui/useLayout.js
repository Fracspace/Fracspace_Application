import {useCallback, useSyncExternalStore} from 'react';
import {getLayout, subscribe} from './layoutStore';

/** The current layout for `screen`; re-renders when it changes. */
export function useLayout(screen) {
  const sub = useCallback(fn => subscribe(screen, fn), [screen]);
  const get = useCallback(() => getLayout(screen), [screen]);
  return useSyncExternalStore(sub, get);
}

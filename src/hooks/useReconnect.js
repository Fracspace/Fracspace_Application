import {useContext, useEffect, useRef} from 'react';
import {NavigationContext} from '@react-navigation/native';
import {onReconnect} from '@services/net';

/**
 * Calls `fn` when the phone comes back online while this screen is the one
 * showing, so a screen that failed offline reloads by itself. Screens in the
 * background reload on focus as usual.
 */
export function useReconnect(fn) {
  const nav = useContext(NavigationContext); // undefined outside a screen: always runs
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(
    () =>
      onReconnect(() => {
        if (nav?.isFocused?.() !== false) {
          ref.current?.();
        }
      }),
    [nav],
  );
}

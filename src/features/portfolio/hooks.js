import {useCallback, useEffect, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {useSession} from '@hooks/useSession';
import {fetchPortfolio} from './api';
import {useReconnect} from '@hooks/useReconnect';

// One copy for every screen (Co-own, Investment, Passport), so opening a
// property doesn't refetch or flash hidden figures in. Keyed by the user, so
// another sign-in on the same phone never sees the previous account's figures.
let cached = {key: null, data: null};
let inflight = null;
const listeners = new Set();

function load(key) {
  if (cached.key !== key) {
    cached = {key, data: null};
  }
  if (!inflight) {
    inflight = fetchPortfolio()
      .then(data => {
        if (cached.key === key) {
          cached = {key, data};
          listeners.forEach(fn => fn(cached));
        }
      })
      .catch(() => {}) // keep the last good copy; screens fall back to the profile
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

/**
 * Reads the portfolio again for the account already loaded (My purchase,
 * when fractions were just added). Nothing loaded yet: the next screen
 * that shows it reads it anyway.
 */
export function refreshPortfolio() {
  return cached.key ? load(cached.key) : Promise.resolve();
}

/**
 * The signed-in user's portfolio (portfolioOf shape), or null until it loads
 * or when it fails. Refetched each time the screen gains focus.
 */
export function usePortfolio() {
  const {email, user} = useSession();
  const key = user?._id || email || null;
  const [state, setState] = useState(cached);
  useEffect(() => {
    listeners.add(setState);
    return () => listeners.delete(setState);
  }, []);
  useFocusEffect(
    useCallback(() => {
      if (key) {
        load(key);
      }
    }, [key]),
  );
  useReconnect(() => key && load(key));
  return key && state.key === key ? state.data : null;
}

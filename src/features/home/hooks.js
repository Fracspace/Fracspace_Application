import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Linking} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useDispatch, useSelector} from 'react-redux';
import {fetchProperties} from '@legacy/index';
import {POSTCARDS} from '@features/postcard';
import {propertyTarget, resolveAction} from './logic';

const EMPTY = [];
const POSTCARD_IDS = POSTCARDS.map(p => p.id);

/**
 * The property lists the old Home used (Redux, GET getPropertyDetails):
 * `forSale` is the domestic + international list the old "Available
 * properties" rail and the listing screen show; `all` also has the Label
 * (flagship) properties such as Altaira. Fetched once if empty.
 */
export function useProperties() {
  const dispatch = useDispatch();
  const forSale = useSelector(s => s.home?.Properties) || EMPTY;
  const all = useSelector(s => s.home?.AllProperties) || EMPTY;
  const loading = useSelector(s => !!s.home?.loading);
  const asked = useRef(false);
  useEffect(() => {
    if (!all.length && !loading && !asked.current) {
      asked.current = true;
      dispatch(fetchProperties());
    }
  }, [all.length, loading, dispatch]);
  return {forSale, all, loading, refresh: () => dispatch(fetchProperties())};
}

/**
 * Navigation for Home: `go(action)` follows a deep link from the layout or
 * an announcement (unknown ones stay on Home), `openProperty(raw)` opens the
 * legacy property page. Listing and property detail are session B's screens.
 */
export function useHomeNav() {
  const nav = useNavigation();
  const {forSale, all} = useProperties();
  const go = useCallback(
    action => {
      const t = resolveAction(action, {properties: all.length ? all : forSale, postcardIds: POSTCARD_IDS});
      if (t.kind === 'route') {
        let params = t.name === 'Home' ? {details: forSale} : t.params;
        if (params?.screen) {
          // A screen inside another tab: `at` makes each tap a new navigation
          // (React Navigation 7 ignores one to the screen already shown there).
          params = {...params, params: {...params.params, at: Date.now()}};
        }
        nav.navigate(t.name, params);
      } else if (t.kind === 'url') {
        Linking.openURL(t.url).catch(() => {});
      }
      return t;
    },
    [nav, all, forSale],
  );
  const openProperty = useCallback(
    p => {
      const t = propertyTarget(p, forSale);
      nav.navigate(t.name, t.params);
    },
    [nav, forSale],
  );
  const openListing = useCallback(() => nav.navigate('Home', {details: forSale}), [nav, forSale]);
  return useMemo(() => ({go, openProperty, openListing, navigate: nav.navigate}), [go, openProperty, openListing, nav]);
}

/** Fetches once on mount; `data` stays null on failure so the section can hide. */
export function useOnce(load) {
  const [state, setState] = useState({data: null, failed: false});
  useEffect(() => {
    let alive = true;
    load()
      .then(data => alive && setState({data, failed: false}))
      .catch(() => alive && setState({data: null, failed: true}));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return state;
}

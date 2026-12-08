import {useCallback, useEffect, useRef, useState} from 'react';
import {Share} from 'react-native';
import {useDispatch, useSelector} from 'react-redux';
import {useToast} from '@ui';
import {refrerLink, trackEvent} from '@legacy/index';
import {fetchProperty, fetchRates} from './api';
import {useReconnect} from '@hooks/useReconnect';

/**
 * One property. Shows the list item passed in the route params straight away
 * and refreshes it from getPropertyById (as the old screen did).
 */
export function useProperty(id, initial) {
  const [raw, setRaw] = useState(initial && initial._id ? initial : null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    if (!id) {
      return Promise.resolve();
    }
    setFailed(false);
    return fetchProperty(id)
      .then(setRaw)
      .catch(() => setFailed(true));
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);
  useReconnect(() => failed && load());
  return {raw, failed, reload: load};
}

/** INR → other currency rates (GET /app/fx), fetched once the user asks for USD. `stale`: the backend's table is old. */
export function useRates(wanted) {
  const [fx, setFx] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!wanted || fx) {
      return;
    }
    let alive = true;
    fetchRates()
      .then(r => alive && setFx(r))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [wanted, fx]);
  return {rates: fx?.rates || null, stale: !!fx?.stale, failed};
}

/** The Breakdown's INR / USD switch; falls back to INR (with a toast) when the rates can't load. */
export function useCurrency() {
  const toast = useToast();
  const [currency, setCurrency] = useState('INR');
  const {rates, stale, failed} = useRates(currency === 'USD');
  useEffect(() => {
    if (failed && currency === 'USD') {
      setCurrency('INR');
      toast('Couldn’t load exchange rates. Showing INR.');
    }
  }, [failed, currency, toast]);
  return {currency, setCurrency, rates, ratesStale: stale};
}

/**
 * Share a property: the user's referral link when they have a code, else the
 * plain property link (same links and analytics as the old screen).
 */
export function useShareProperty() {
  const dispatch = useDispatch();
  const referral = useSelector(s => s.property?.referralData);
  const asked = useRef(false);
  useEffect(() => {
    if (!asked.current && !referral?.referralCode) {
      asked.current = true;
      dispatch(refrerLink());
    }
  }, [dispatch, referral?.referralCode]);
  return useCallback(
    async id => {
      trackEvent('share_property', {property_id: id});
      const message = referral?.referralCode
        ? `Invest smarter with Fracspace 🚀\nJoin using my link:\nhttps://fracspace.onelink.me/OVdL?deep_link_value=property&af_sub1=${referral.referralCode}&af_sub2=${id}`
        : `🏠 A property was shared with you on Fracspace.\n\nTap below to view:\nhttps://fracspace.onelink.me/OVdL/oh6t4r97?deep_link_value=property_share&deep_link_sub1=${id}`;
      try {
        await Share.share({message});
      } catch (e) {
        // dismissed
      }
    },
    [referral?.referralCode],
  );
}

// Applies a Stallion OTA update on the first open (see ./logic.js for the
// rules). Renders nothing unless an update is downloading right after launch;
// then it covers the app with the launch splash, a short line and a progress
// bar, and restarts into the new bundle when the download completes.
// Must render inside Stallion.withStallion (its events come from there).
import React, {useEffect, useReducer} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import * as Stallion from 'react-native-stallion';
import {LaunchBackdrop, LaunchLogo} from '@legacy/index';
import {getLaunchState, setLaunchBlock, useLaunchState} from '../launch';
import {INITIAL, MAX_DOWNLOAD_MS, START_WINDOW_MS, isUpdating, otaReducer} from './logic';

export function LaunchUpdate() {
  const [state, dispatch] = useReducer(otaReducer, INITIAL);
  const {linked} = useLaunchState();

  useEffect(() => {
    if (__DEV__) {
      dispatch({type: 'linked'}); // Metro serves the JS in development: nothing to apply.
      return undefined;
    }
    if (getLaunchState().linked) {
      dispatch({type: 'linked'});
    }
    const onEvent = data => dispatch({type: 'stallion', data});
    Stallion.addEventListener(onEvent);
    Stallion.sync();
    const start = setTimeout(() => dispatch({type: 'startTimeout'}), START_WINDOW_MS);
    const cap = setTimeout(() => dispatch({type: 'downloadTimeout'}), MAX_DOWNLOAD_MS);
    return () => {
      Stallion.removeEventListener(onEvent);
      clearTimeout(start);
      clearTimeout(cap);
    };
  }, []);

  useEffect(() => {
    if (linked) {
      dispatch({type: 'linked'});
    }
  }, [linked]);

  const updating = isUpdating(state);
  useEffect(() => setLaunchBlock('ota', updating), [updating]);

  useEffect(() => {
    if (state.phase === 'restarting') {
      Stallion.restart();
    }
  }, [state.phase]);

  if (!updating) {
    return null;
  }
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal accessibilityLiveRegion="polite">
      <LaunchBackdrop>
        <LaunchLogo />
        <View style={styles.status}>
          <Text style={styles.text}>Updating to the latest version…</Text>
          <View style={styles.track}>
            <View style={[styles.bar, {width: `${Math.round(Math.max(0.06, state.progress) * 100)}%`}]} />
          </View>
        </View>
      </LaunchBackdrop>
    </View>
  );
}

const styles = StyleSheet.create({
  status: {position: 'absolute', bottom: 96, left: 48, right: 48, alignItems: 'center', gap: 12},
  text: {color: 'rgba(255,255,255,0.8)', fontSize: 13, letterSpacing: 0.2},
  track: {width: '100%', height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden'},
  bar: {height: 3, borderRadius: 2, backgroundColor: '#FFFFFF'},
});

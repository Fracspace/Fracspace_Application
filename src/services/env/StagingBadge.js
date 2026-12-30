// "STAGING" on every screen of the staging app, so its screenshots can't be
// mistaken for the live app. Renders nothing in the store app.
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {IS_STAGING} from './index';

export function StagingBadge() {
  if (!IS_STAGING) {
    return null;
  }
  return (
    <View style={styles.wrap} pointerEvents="none">
      <Text style={styles.text} allowFontScaling={false}>
        STAGING
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    right: 0,
    top: '45%',
    backgroundColor: '#C2410C',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
    opacity: 0.85,
    zIndex: 2000,
    elevation: 2000,
  },
  text: {color: '#FFFFFF', fontSize: 9, fontWeight: '700', letterSpacing: 0.5},
});

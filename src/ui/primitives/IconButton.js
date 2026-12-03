import React from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import {BlurView} from '@react-native-community/blur';
import {PressScale} from '../motion';
import {colors} from '../theme';
import {GlassCard} from './GlassCard';

/**
 * `.gbtn`: 44pt round glass button (back, close, share).
 * `overPhoto` switches to `.gbtn.glass`: translucent + blur, for use on images.
 */
export function IconButton({onPress, size = 44, overPhoto = false, accessibilityLabel, style, children}) {
  const round = {width: size, height: size, borderRadius: size / 2};
  return (
    <PressScale to={0.88} duration={400} onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={style}>
      {overPhoto ? (
        <View style={[styles.photo, round, Platform.OS === 'android' && styles.photoAndroid]}>
          {/* Android: the blur view can veil the whole window grey, so it gets a solid tint instead. */}
          {Platform.OS === 'ios' ? <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={12} reducedTransparencyFallbackColor={colors.bg} /> : null}
          <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
        </View>
      ) : (
        <GlassCard radius={size / 2} inset style={[round, styles.center]}>
          {children}
        </GlassCard>
      )}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  center: {alignItems: 'center', justifyContent: 'center'},
  photo: {overflow: 'hidden', borderWidth: 1, borderColor: colors.whiteA(0.2), backgroundColor: colors.bgA(0.42)},
  photoAndroid: {backgroundColor: colors.bgA(0.62)},
});

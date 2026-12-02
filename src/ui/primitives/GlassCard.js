import React from 'react';
import {StyleSheet, View} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {colors, glassGradient, radii} from '../theme';

/**
 * `.card`: the Variant B glass surface (vertical #2B2B30 → #1E1E22 → #19191C
 * gradient, 1px white/11% border, 24 radius). Children sit on top.
 * `radius` and `padding` are the usual overrides; `inset` adds the 1px top
 * highlight used on buttons and tabs (.gbtn, .mtab).
 */
export function GlassCard({radius = radii.lg, padding, inset = false, style, children, ...rest}) {
  return (
    <View style={[styles.card, {borderRadius: radius}, padding != null && {padding}, style]} {...rest}>
      <LinearGradient {...glassGradient} style={[StyleSheet.absoluteFill, {borderRadius: radius}]} pointerEvents="none" />
      {inset && <View style={[styles.inset, {borderTopLeftRadius: radius, borderTopRightRadius: radius}]} pointerEvents="none" />}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.glassMid,
  },
  inset: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: colors.insetHighlight,
  },
});

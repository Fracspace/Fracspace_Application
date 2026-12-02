import React from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {PressScale} from '../motion';
import {colors, fonts, radii, shadows} from '../theme';
import {GlassCard} from './GlassCard';
import {Text} from './Text';

// Variants from the boards:
//   primary  .cta   light pill, dark text, soft white glow
//   block    .sbtn  full-width 54pt light button, 18 radius
//   ghost    .ghost outlined pill
//   glass    glass pill (secondary actions on dark)
const SIZES = {
  md: {height: 46, paddingHorizontal: 20, fontSize: 14},
  sm: {height: 36, paddingHorizontal: 14, fontSize: 12.5},
  lg: {height: 54, paddingHorizontal: 22, fontSize: 15},
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = variant === 'block' ? 'lg' : 'md',
  icon, // element shown after the title
  disabled = false,
  loading = false,
  style,
  accessibilityLabel,
}) {
  const s = SIZES[size] ?? SIZES.md;
  const block = variant === 'block';
  // A button given flex or alignSelf: 'stretch' (e.g. Cancel / Yes side by side) fills its space.
  const st = StyleSheet.flatten(style) || {};
  const fill = block || !!st.flex || st.alignSelf === 'stretch';
  const light = variant === 'primary' || block;
  const off = disabled || loading;
  const textColor = light ? colors.onInk : colors.text;

  const content = (
    <View style={styles.row}>
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <Text variant="button" style={{fontSize: s.fontSize, color: textColor, fontFamily: block ? fonts.extrabold : undefined}}>
          {title}
        </Text>
      )}
      {!loading && icon}
    </View>
  );

  const frame = [
    styles.base,
    {height: s.height, paddingHorizontal: s.paddingHorizontal, borderRadius: block ? radii.md : radii.pill},
    fill && styles.block,
  ];

  return (
    <PressScale
      to={block ? 0.97 : 0.94}
      onPress={off ? undefined : onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{disabled: off, busy: loading}}
      style={[off && styles.off, style]}>
      {variant === 'glass' ? (
        <GlassCard radius={radii.pill} inset style={frame}>
          {content}
        </GlassCard>
      ) : (
        <View
          style={[
            frame,
            light && styles.light,
            variant === 'primary' && shadows.cta,
            variant === 'ghost' && styles.ghost,
          ]}>
          {content}
        </View>
      )}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  base: {alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start'},
  row: {flexDirection: 'row', alignItems: 'center', gap: 8},
  block: {alignSelf: 'stretch'},
  light: {backgroundColor: colors.ink},
  ghost: {borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.whiteA(0.04)},
  off: {opacity: 0.4},
});

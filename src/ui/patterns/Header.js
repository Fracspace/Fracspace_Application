import React from 'react';
import {StyleSheet, View} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {useNavigation} from '@react-navigation/native';
import {colors, spacing} from '../theme';
import {IconButton} from '../primitives/IconButton';
import {Text} from '../primitives/Text';

/** Back chevron from the boards (stroke 2, 20pt). */
export function BackIcon({color = colors.white, size = 20}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M14.5 5.5 8 12l6.5 6.5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/**
 * `.hdr`: 44pt slot · centred title · 44pt slot.
 * `back` shows the glass back button (goes back unless `onBack` is given).
 */
export function Header({title, back = false, onBack, right, left, style}) {
  const nav = useNavigation();
  const leftNode =
    left ??
    (back ? (
      <IconButton accessibilityLabel="Back" onPress={onBack ?? (() => nav.goBack())}>
        <BackIcon />
      </IconButton>
    ) : null);
  return (
    <View style={[styles.hdr, style]}>
      <View style={styles.slot}>{leftNode}</View>
      <Text variant="title" numberOfLines={1} style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <View style={[styles.slot, styles.right]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  hdr: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.gutter, paddingTop: 16, paddingBottom: 10, zIndex: 5},
  slot: {width: 44, minHeight: 44, justifyContent: 'center'},
  right: {alignItems: 'flex-end'},
  title: {flex: 1, textAlign: 'center'},
});

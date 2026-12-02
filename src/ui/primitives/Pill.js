import React from 'react';
import {StyleSheet, View} from 'react-native';
import {PressScale} from '../motion';
import {colors, fonts, radii} from '../theme';
import {Text} from './Text';

/**
 * Small rounded labels.
 *   chip   `.chip` / `.chip.on`  filter chips (pass `selected` and `onPress`)
 *   tag    `.tpill`               dark outlined tag (amounts, counts)
 *   photo  `.pill`                translucent tag on top of images
 */
export function Pill({label, variant = 'chip', selected = false, onPress, left, style}) {
  const body = (
    <View style={[styles.base, styles[variant], variant === 'chip' && selected && styles.chipOn, style]}>
      {left}
      <Text
        variant="small"
        style={[
          styles.text,
          variant === 'tag' && styles.tagText,
          variant === 'photo' && styles.photoText,
          {color: variant === 'chip' ? (selected ? colors.onInk : colors.textMuted) : colors.white},
        ]}>
        {label}
      </Text>
    </View>
  );
  if (!onPress) {
    return body;
  }
  return (
    <PressScale to={0.94} onPress={onPress} accessibilityRole="button" accessibilityState={{selected}} accessibilityLabel={label}>
      {body}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  base: {flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radii.pill, borderWidth: 1, alignSelf: 'flex-start'},
  chip: {height: 36, paddingHorizontal: 14, borderColor: colors.whiteA(0.12), backgroundColor: colors.whiteA(0.03)},
  chipOn: {backgroundColor: colors.ink, borderColor: colors.white},
  tag: {height: 24, paddingHorizontal: 10, borderColor: colors.whiteA(0.25), backgroundColor: colors.bg},
  photo: {height: 28, paddingHorizontal: 11, borderColor: colors.whiteA(0.18), backgroundColor: colors.pillGlass},
  text: {fontFamily: fonts.semibold},
  tagText: {fontSize: 10.5, fontFamily: fonts.bold},
  photoText: {fontSize: 11},
});

import React from 'react';
import {StyleSheet, Text as RNText} from 'react-native';
import {colors, type} from '../theme';

/**
 * Themed text. `variant` is a key of `type` (h1, h2, body, label …).
 * `color` takes a key of `colors` or a raw colour string.
 */
export function Text({variant = 'body', color, center, style, children, ...rest}) {
  const c = color ? colors[color] ?? color : undefined;
  return (
    <RNText
      allowFontScaling
      maxFontSizeMultiplier={1.3}
      style={[type[variant] ?? type.body, c && {color: c}, center && styles.center, style]}
      {...rest}>
      {children}
    </RNText>
  );
}

const styles = StyleSheet.create({center: {textAlign: 'center'}});

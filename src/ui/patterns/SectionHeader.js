import React from 'react';
import {StyleSheet, View} from 'react-native';
import {PressScale} from '../motion';
import {fonts, spacing} from '../theme';
import {Text} from '../primitives/Text';

/** Section title row: optional kicker, `.h2` title, optional "See all" link. */
export function SectionHeader({kicker, title, actionLabel, onAction, style}) {
  return (
    <View style={[styles.row, style]}>
      <View style={styles.flex}>
        {kicker ? <Text variant="label">{kicker}</Text> : null}
        <Text variant="h2" style={kicker ? styles.gap : null}>
          {title}
        </Text>
      </View>
      {actionLabel && onAction ? (
        <PressScale to={0.94} onPress={onAction} accessibilityRole="button" hitSlop={10}>
          <Text variant="small" color="periwinkle" style={styles.link}>
            {actionLabel}
          </Text>
        </PressScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: spacing.gutter, marginBottom: 14},
  flex: {flex: 1},
  gap: {marginTop: 4},
  link: {fontFamily: fonts.semibold},
});

import React from 'react';
import {StyleSheet, View} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {Icon, PressScale, Reveal, Text, colors, fonts, spacing} from '@ui';

/**
 * `.shead`: `.h2` title with an optional muted line, and on the right either
 * the `.vall` pill ("View all →", `pill`) or a `.link` text button.
 */
export function SectionHead({title, accent, sub, action, onAction, pill = false, inset = true}) {
  return (
    <Reveal style={[styles.row, inset && styles.inset]}>
      <View style={styles.flex}>
        <Text variant="h2" numberOfLines={1}>
          {title}
          {accent ? <Text variant="h2" color="ink">{` ${accent}`}</Text> : null}
        </Text>
        {sub ? (
          <Text style={styles.sub} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      {action && onAction ? (
        pill ? (
          <PressScale to={0.95} onPress={onAction} accessibilityRole="button" style={styles.vall}>
            <LinearGradient colors={['#2B2B30', '#1E1E22']} style={StyleSheet.absoluteFill} />
            <Text style={styles.vallText}>{action}</Text>
            <Icon name="arrowRight" size={14} color={colors.ink} />
          </PressScale>
        ) : (
          <PressScale to={0.95} onPress={onAction} accessibilityRole="button" hitSlop={8} style={styles.link}>
            <Text style={styles.linkText}>{action}</Text>
          </PressScale>
        )
      ) : null}
    </Reveal>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 14},
  inset: {paddingHorizontal: spacing.gutter},
  flex: {flex: 1, gap: 4},
  sub: {fontFamily: fonts.regular, fontSize: 12.5, color: colors.label},
  vall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  vallText: {fontFamily: fonts.bold, fontSize: 13, color: colors.ink, includeFontPadding: false},
  link: {minHeight: 44, justifyContent: 'center'},
  linkText: {fontFamily: fonts.semibold, fontSize: 13, color: colors.periwinkle},
});

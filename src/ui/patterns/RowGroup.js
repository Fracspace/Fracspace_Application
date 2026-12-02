import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {colors, fonts, radii} from '../theme';
import {Icon} from '../icons';
import {GlassCard} from '../primitives/GlassCard';
import {Text} from '../primitives/Text';

/** `.card.pv`: a glass card of rows with hairlines between them. */
export function RowGroup({children, style}) {
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <GlassCard inset style={[styles.group, style]}>
      {rows.map((r, i) => (
        <View key={r.key ?? i} style={i > 0 && styles.divider}>
          {r}
        </View>
      ))}
    </GlassCard>
  );
}

/**
 * `.pvr`: icon tile · title + subtitle · right side (switch, badge, chevron).
 * `chevron` adds the grey arrow; `badge` shows the periwinkle status pill.
 */
export function Row({icon, title, subtitle, right, badge, chevron, onPress, accessibilityRole, accessibilityState}) {
  const body = (
    <View style={styles.row}>
      {icon ? (
        <View style={styles.tile}>
          <Icon name={icon} size={18} color={colors.textMuted} />
        </View>
      ) : null}
      <View style={styles.flex}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? (
          <Text variant="caption" style={styles.sub}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
      {right}
      {chevron ? <Icon name="chevronRight" size={16} color="#6B6B70" /> : null}
    </View>
  );
  if (!onPress) {
    return body;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={accessibilityRole ?? 'button'}
      accessibilityState={accessibilityState}
      style={({pressed}) => pressed && styles.pressed}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: {paddingVertical: 4},
  divider: {borderTopWidth: 1, borderTopColor: colors.hairline},
  row: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14},
  pressed: {backgroundColor: colors.whiteA(0.03)},
  tile: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.whiteA(0.06),
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  flex: {flex: 1, minWidth: 0},
  title: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  sub: {marginTop: 2},
  badge: {height: 22, paddingHorizontal: 8, borderRadius: radii.pill, justifyContent: 'center', backgroundColor: 'rgba(159,180,255,0.14)'},
  badgeText: {fontFamily: fonts.extrabold, fontSize: 10.5, color: colors.periwinkle},
});

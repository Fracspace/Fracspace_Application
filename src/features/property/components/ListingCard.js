// `.pcard`: one row of the listing (photo, city, heart, name + total value,
// frac value / available fracs, area and type).
import React, {memo} from 'react';
import {Image, StyleSheet, View} from 'react-native';
import Animated, {FadeInDown} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Path, Rect} from 'react-native-svg';
import {E, Icon, PressScale, Text, colors, fonts, ls, radii} from '@ui';

export const HEART_ON = '#FF5A6E';

/** Small line icons from the board's card footer and spec row. */
export function AreaIcon({size = 14, color = colors.textMuted}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={4} y={4} width={16} height={16} rx={2} stroke={color} strokeWidth={1.8} />
      <Path d="M4 9h5V4M20 15h-5v5" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function TypeIcon({size = 14, color = colors.textMuted}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 11 12 4l8 7v9H4Z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
      <Path d="M10 20v-5h4v5" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  );
}

export function HeartButton({on, onPress, name, size = 40, style}) {
  return (
    <PressScale
      to={0.8}
      duration={400}
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{selected: on}}
      accessibilityLabel={`${on ? 'Remove' : 'Save'} ${name}`}
      style={[styles.lk, {width: size, height: size, borderRadius: size / 2}, style]}>
      <Icon name={on ? 'heartFilled' : 'heart'} size={18} color={on ? HEART_ON : colors.white} />
    </PressScale>
  );
}

/** `.hot` on the board: red "HOT PROPERTY" with a dot, dark outlined "COMING SOON". */
export function Badge({badge, style}) {
  const hot = badge.key === 'hot';
  return (
    <View style={[styles.hot, !hot && styles.soon, style]}>
      {hot ? <View style={styles.hotDot} /> : null}
      <Text style={styles.hotText}>{badge.label}</Text>
    </View>
  );
}

function ListingCardBase({card, index, liked, canSave, onOpen, onLike}) {
  const entering = index < 6 ? FadeInDown.duration(500).delay(index * 60).easing(E.out) : undefined;
  return (
    <Animated.View entering={entering}>
      <PressScale to={0.98} onPress={() => onOpen(card)} accessibilityRole="button" accessibilityLabel={`Open ${card.name}`} style={styles.card}>
        <View style={styles.pci}>
          {card.image ? (
            <Image source={{uri: card.image}} style={[StyleSheet.absoluteFill, card.soldOut && styles.dim]} resizeMode="cover" resizeMethod="resize" />
          ) : null}
          <LinearGradient
            colors={['rgba(17,17,19,0.3)', 'rgba(17,17,19,0)', 'rgba(17,17,19,0)', 'rgba(17,17,19,0.7)']}
            locations={[0, 0.35, 0.6, 1]}
            style={StyleSheet.absoluteFill}
          />
          {card.city ? (
            <View style={styles.pill}>
              <Icon name="pin" size={11} color={colors.white} strokeWidth={2.2} />
              <Text style={styles.pillText} numberOfLines={1}>
                {card.city}
              </Text>
            </View>
          ) : null}
          {canSave ? <HeartButton on={liked} name={card.name} onPress={() => onLike(card.id)} style={styles.heart} /> : null}
          {card.badges?.length && !card.soldOut ? (
            <View style={styles.badges} pointerEvents="none">
              {card.badges.map(b => (
                <Badge key={b.key} badge={b} />
              ))}
            </View>
          ) : null}
          {card.soldOut ? (
            <View style={styles.sold}>
              <Text style={styles.soldText}>SOLD OUT</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.pcb}>
          <View style={styles.top}>
            <Text style={styles.name} numberOfLines={2}>
              {card.name}
            </Text>
            {card.total ? (
              <Text style={styles.total} numberOfLines={1}>
                {card.total}
              </Text>
            ) : null}
          </View>
          {card.frac || card.avail ? (
            <View style={styles.kv2}>
              {card.frac ? (
                <View style={styles.kv}>
                  <Text style={styles.kvLabel}>Frac value</Text>
                  <Text style={styles.kvValue}>{card.frac}</Text>
                </View>
              ) : null}
              {card.avail ? (
                <View style={styles.kv}>
                  <Text style={styles.kvLabel}>Available fracs</Text>
                  <Text style={styles.kvValue}>{card.avail}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
          <View style={styles.pcf}>
            {card.area ? (
              <View style={styles.pcfItem}>
                <AreaIcon />
                <Text style={styles.pcfText} numberOfLines={1}>
                  {card.area}
                </Text>
              </View>
            ) : null}
            {card.type ? (
              <View style={[styles.pcfItem, styles.shrink]}>
                <TypeIcon />
                <Text style={styles.pcfText} numberOfLines={1}>
                  {card.type}
                </Text>
              </View>
            ) : null}
            <Text style={styles.view}>View →</Text>
          </View>
        </View>
      </PressScale>
    </Animated.View>
  );
}

export const ListingCard = memo(ListingCardBase);

const styles = StyleSheet.create({
  badges: {position: 'absolute', right: 12, bottom: 12, flexDirection: 'row', gap: 6},
  hot: {height: 26, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 8, backgroundColor: '#E5484D'},
  soon: {backgroundColor: '#111113', borderWidth: 1, borderColor: 'rgba(245,245,247,0.4)'},
  hotDot: {width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff'},
  hotText: {fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: ls(0.08, 10), color: '#fff', includeFontPadding: false},
  card: {borderRadius: radii.lg, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', overflow: 'hidden'},
  pci: {height: 190, overflow: 'hidden', backgroundColor: colors.bgRaised},
  dim: {opacity: 0.55},
  pill: {
    position: 'absolute',
    top: 12,
    left: 12,
    height: 28,
    maxWidth: 220,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    borderRadius: radii.pill,
    backgroundColor: colors.pillGlass,
    borderWidth: 1,
    borderColor: colors.whiteA(0.18),
  },
  pillText: {fontFamily: fonts.semibold, fontSize: 11, color: colors.white, includeFontPadding: false},
  lk: {alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(17,17,19,0.5)', borderWidth: 1, borderColor: colors.whiteA(0.18)},
  heart: {position: 'absolute', top: 10, right: 10},
  sold: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    height: 26,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: 'rgba(245,245,247,0.4)',
  },
  soldText: {fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: ls(0.08, 10), color: colors.ink, includeFontPadding: false},
  pcb: {paddingTop: 14, paddingHorizontal: 16, paddingBottom: 16},
  top: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10},
  name: {flex: 1, fontFamily: fonts.bold, fontSize: 16, lineHeight: 20, color: colors.text},
  total: {fontFamily: fonts.extrabold, fontSize: 16, lineHeight: 20, letterSpacing: ls(-0.01, 16), color: colors.ink, includeFontPadding: false},
  kv2: {flexDirection: 'row', gap: 8, marginTop: 12},
  kv: {flex: 1, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, backgroundColor: colors.bgRaised},
  kvLabel: {fontFamily: fonts.regular, fontSize: 10.5, color: colors.label},
  kvValue: {fontFamily: fonts.extrabold, fontSize: 14, lineHeight: 18, marginTop: 2, color: colors.text, includeFontPadding: false},
  pcf: {flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.hairline},
  pcfItem: {flexDirection: 'row', alignItems: 'center', gap: 6},
  shrink: {flexShrink: 1},
  pcfText: {fontFamily: fonts.regular, fontSize: 12.5, color: colors.navText},
  view: {marginLeft: 'auto', fontFamily: fonts.bold, fontSize: 12.5, color: colors.ink},
});

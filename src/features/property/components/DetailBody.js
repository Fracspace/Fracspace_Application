// The property detail sheet's content (`.psheet` inside `.pd`): grab handle,
// kicker + name + heart, then every detail block. Shared by PropertyScreen and
// Home's PropertyPeek, so both follow the same field rules.
import React, {useEffect} from 'react';
import {StyleSheet, View} from 'react-native';
import {useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming} from 'react-native-reanimated';
import Svg, {Path} from 'react-native-svg';
import {E, Text, colors, fonts, ls} from '@ui';
import {Badge, HeartButton} from './ListingCard';
import {Amenities, Availability, Breakdown, Description, Highlights, LocationRow, PlanDetails, PropertyStatus, Reviews, SpecRow, WhyCoOwn} from './DetailSections';

const SHEET = E.soft; // cubic-bezier(.2,.9,.25,1) ≈ soft-out

export function ShareIcon({color = colors.white}) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Rises into place once on mount (`sheetRise`); `enabled` false starts it in place. */
export function useRise(delay, dy = 60, duration = 700, enabled = true) {
  const reduced = useReducedMotion();
  const still = reduced || !enabled;
  const p = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) {
      p.value = withDelay(delay, withTiming(1, {duration, easing: SHEET}));
    }
  }, [p, still, delay, duration]);
  return useAnimatedStyle(() => ({opacity: p.value, transform: [{translateY: (1 - p.value) * dy}]}));
}

/** "GOA · 4 FRACS LEFT" (COMING SOON / SOLD OUT instead of the count). */
export function kickerOf(d) {
  const soon = d.badges.some(b => b.key === 'coming_soon');
  return [d.city.toUpperCase(), d.soldOut ? 'SOLD OUT' : soon ? 'COMING SOON' : d.showAvailability ? `${d.left} ${d.unit.toUpperCase()} LEFT` : '']
    .filter(Boolean)
    .join(' · ');
}

/** Book now: non-INR properties enquire instead (same as the old screen). */
export function bookProperty(nav, d, id, enquire) {
  if (d.currency !== 'INR') {
    enquire.current?.open('book');
    return;
  }
  nav.navigate('Book', {property: d.raw, Id: id || d.id});
}

/** Grab handle + kicker, name and heart: the top of the sheet (also drawn on Home's swipe previews). */
export function SheetHead({d, saved}) {
  const kicker = kickerOf(d);
  const hot = d.badges.find(b => b.key === 'hot');
  return (
    <>
      <View style={styles.grab} />
      <View style={styles.titleRow}>
        <View style={styles.flex}>
          {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
          {hot && !d.soldOut ? <Badge badge={hot} style={styles.hotBadge} /> : null}
          <Text style={styles.name} accessibilityRole="header">
            {d.name}
          </Text>
        </View>
        {saved.canSave ? <HeartButton on={saved.liked.has(d.id)} name={d.name} size={44} onPress={() => saved.toggle(d.id)} style={styles.heart} /> : null}
      </View>
    </>
  );
}

export function DetailBody({d, saved, currency, onCurrency, rates, ratesStale}) {
  return (
    <>
      <SheetHead d={d} saved={saved} />
      <LocationRow d={d} />
      <Description text={d.description} />
      <PropertyStatus d={d} />
      <SpecRow d={d} />
      <Breakdown d={d} currency={currency} onCurrency={onCurrency} rates={rates} ratesStale={ratesStale} />
      <Availability d={d} />
      <WhyCoOwn d={d} />
      <Amenities d={d} />
      <PlanDetails d={d} />
      <Highlights d={d} />
      <Reviews d={d} />
    </>
  );
}

/** `.psheet` box (the sheet that slides over the photo). */
export const sheetStyle = {
  marginTop: -44,
  paddingTop: 12,
  paddingHorizontal: 20,
  borderTopLeftRadius: 28,
  borderTopRightRadius: 28,
  backgroundColor: colors.bgRaised,
  borderTopWidth: 1,
  borderColor: colors.borderSoft,
  zIndex: 3,
  elevation: 3,
};

/** `.pbar2` box (Enquire / Book bar). */
export const barStyle = {
  position: 'absolute',
  flexDirection: 'row',
  gap: 10,
  padding: 10,
  borderRadius: 24,
  backgroundColor: '#161519',
  borderWidth: 1,
  borderColor: colors.whiteA(0.09),
  zIndex: 8,
  elevation: 8,
};

const styles = StyleSheet.create({
  hotBadge: {alignSelf: 'flex-start', marginTop: 8},
  flex: {flex: 1, minWidth: 0},
  grab: {alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.whiteA(0.2), marginBottom: 16},
  titleRow: {flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12},
  kicker: {fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: ls(0.14, 10.5), color: colors.ink},
  name: {fontFamily: fonts.serif, fontSize: 32, lineHeight: 34, color: colors.white, marginTop: 6},
  heart: {backgroundColor: colors.glassMid, borderColor: colors.whiteA(0.1)},
});

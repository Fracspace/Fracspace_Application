// "Your stamps" page of PassportV2B: earned stamps (name and month under each) thump in (`stampIn`),
// then "Invest to unlock" slots for properties the user doesn't own yet, and
// the machine-readable strip. The board's "Coming soon" slot (Goa) has no
// data behind it and is left out.
import React, {useEffect} from 'react';
import {Image, Platform, StyleSheet, View} from 'react-native';
import Animated, {Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming} from 'react-native-reanimated';
import {Icon, PressScale, Text, fonts, kf, ls} from '@ui';
import {mrzLines} from '../logic';
import {StampArt} from './StampArt';

// .stamp{animation:stampIn .55s cubic-bezier(.2,.9,.3,1.2)}
const STAMP_IN = Easing.bezier(0.2, 0.9, 0.3, 1.2);
const MONO = Platform.select({ios: 'Menlo', default: 'monospace'});

function EarnedStamp({stamp, index, onPress}) {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) {
      p.value = withDelay(Math.min(index, 8) * 120, withTiming(1, {duration: 550, easing: STAMP_IN}));
    }
  }, [index, p, reduced]);
  const tilt = stamp.style.tilt;
  // @keyframes stampIn{0%{opacity:0;scale(1.5)}60%{opacity:1;scale(.94)}100%{scale(1)}} — always tilted.
  const a = useAnimatedStyle(() => ({
    opacity: kf(p.value, [[0, 0], [0.6, 1], [1, 1]]),
    transform: [{scale: kf(p.value, [[0, 1.5], [0.6, 0.94], [1, 1]])}, {rotate: `${tilt}deg`}],
  }));
  return (
    <PressScale to={0.94} onPress={() => onPress(stamp)} accessibilityRole="button" accessibilityLabel={`${stamp.label} stamp`} style={styles.cell}>
      <Animated.View style={a}>
        <StampArt stamp={stamp} uid="grid" />
      </Animated.View>
      <Text style={styles.name} numberOfLines={1}>
        {stamp.label}
      </Text>
      {stamp.monthLabel || stamp.city ? (
        <Text style={styles.sub} numberOfLines={1}>
          {stamp.monthLabel || stamp.city}
        </Text>
      ) : null}
    </PressScale>
  );
}

function LockedSlot({slot, onPress}) {
  return (
    <PressScale to={0.94} onPress={() => onPress(slot)} accessibilityRole="button" accessibilityLabel={`${slot.label}, invest to unlock`} style={styles.cell}>
      <View style={styles.slot}>
        {slot.image ? <Image source={{uri: slot.image}} style={[StyleSheet.absoluteFill, styles.slotImg]} resizeMode="cover" /> : null}
        <View style={styles.lock}>
          <Icon name="lock" size={14} color="#18181B" strokeWidth={2.2} />
        </View>
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {slot.label}
      </Text>
      <Text style={styles.sub}>Invest to unlock</Text>
    </PressScale>
  );
}

export function StampGrid({stamps, locked, holder, onStamp, onLocked}) {
  const [l1, l2] = mrzLines(holder, stamps.length);
  return (
    <View style={styles.page}>
      <View style={styles.grid}>
        {stamps.map((s, i) => (
          <EarnedStamp key={s.id} stamp={s} index={i} onPress={onStamp} />
        ))}
        {locked.map(l => (
          <LockedSlot key={l.id} slot={l} onPress={onLocked} />
        ))}
      </View>
      <View style={styles.mrz} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={styles.mrzText} numberOfLines={1} ellipsizeMode="clip">
          {l1}
        </Text>
        <Text style={styles.mrzText} numberOfLines={1} ellipsizeMode="clip">
          {l2}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {paddingTop: 18, paddingHorizontal: 14, paddingBottom: 20, borderRadius: 24, backgroundColor: '#10131F', borderWidth: 1, borderColor: '#1E2442'},
  grid: {flexDirection: 'row', flexWrap: 'wrap', rowGap: 14},
  cell: {width: '33.333%', alignItems: 'center', gap: 6, paddingHorizontal: 3},
  name: {fontFamily: fonts.semibold, fontSize: 11, color: '#F4F4F5'},
  sub: {fontFamily: fonts.regular, fontSize: 10, color: '#C6C6C6', marginTop: -4},
  slot: {width: 92, height: 92, borderRadius: 46, borderWidth: 2, borderStyle: 'dashed', borderColor: '#4A5272', overflow: 'hidden', alignItems: 'center', justifyContent: 'center'},
  slotImg: {opacity: 0.35},
  lock: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F4F4F5',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 3,
    shadowOffset: {width: 0, height: 2},
    elevation: 3,
  },
  mrz: {marginTop: 18, paddingTop: 12, borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#1E2442', overflow: 'hidden'},
  mrzText: {fontFamily: MONO, fontSize: 9.5, lineHeight: 14, letterSpacing: ls(0.08, 9.5), color: '#8F7F55'},
});

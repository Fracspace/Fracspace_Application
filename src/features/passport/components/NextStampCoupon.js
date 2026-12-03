// `.coupon.slate` from PassportV2B: "Earn more stamps" ticket with a
// floating globe, perforation and notches. The board's "STAMPS 3 / 5" has no
// target from the backend, so the chip shows the count only.
import React from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Defs, Ellipse, G, Circle, Path, RadialGradient, Rect, Stop} from 'react-native-svg';
import {E, Nudge, PressScale, Text, colors, cssAngle, fonts, kf, ls, useLoop} from '@ui';

const HEIGHT = 206;
const SLATE = cssAngle(150);

function FloatingGlobe() {
  const p = useLoop(3400, {alternate: true});
  // @keyframes hov{0%,100%{translateY(0) rotate(-3deg)}50%{translateY(-7px) rotate(3deg)}}
  const a = useAnimatedStyle(() => ({
    transform: [{translateY: kf(p.value, [[0, 0], [1, -7]], E.easeInOut)}, {rotate: `${kf(p.value, [[0, -3], [1, 3]], E.easeInOut)}deg`}],
  }));
  return (
    <Animated.View style={[styles.globe, a]}>
      <Svg width={86} height={86} viewBox="0 0 40 40">
        <G fill="none" stroke="#A9B6E6" strokeWidth={1.1}>
          <Circle cx={20} cy={20} r={17} />
          <Ellipse cx={20} cy={20} rx={7.5} ry={17} />
          <Path d="M3 20h34M6 11.5h28M6 28.5h28" />
        </G>
      </Svg>
    </Animated.View>
  );
}

export function NextStampCoupon({count, onExplore}) {
  return (
    <View style={styles.coupon}>
      <LinearGradient colors={['#1E2335', '#141625', '#111219']} locations={[0, 0.6, 1]} start={SLATE.start} end={SLATE.end} style={StyleSheet.absoluteFill} />
      <Svg width="100%" height={HEIGHT} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="cslate" cx="82%" cy="30%" r="48%">
            <Stop offset="0" stopColor="rgb(140,165,230)" stopOpacity={0.26} />
            <Stop offset="1" stopColor="rgb(140,165,230)" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height={HEIGHT} fill="url(#cslate)" />
      </Svg>
      <View style={styles.copy}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>NEXT STAMP</Text>
        </View>
        <Text style={styles.title}>Earn more stamps</Text>
        <Text style={styles.sub}>Every new destination you co-own adds a stamp.</Text>
      </View>
      <FloatingGlobe />
      <View style={styles.perf} />
      <View style={[styles.notch, styles.notchL]} />
      <View style={[styles.notch, styles.notchR]} />
      <View style={styles.foot}>
        <View style={styles.code}>
          <Text style={styles.codeText}>
            STAMPS <Text style={styles.codeStrong}>{count}</Text>
          </Text>
        </View>
        <PressScale to={0.9} onPress={onExplore} accessibilityRole="button" accessibilityLabel="Explore properties" style={styles.claim}>
          <Text style={styles.claimText}>Explore properties</Text>
          <Nudge style={styles.claimText} />
        </PressScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  coupon: {height: HEIGHT, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(245,245,247,0.22)'},
  copy: {position: 'absolute', left: 18, top: 18, right: 110, gap: 8},
  badge: {
    alignSelf: 'flex-start',
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 999,
    justifyContent: 'center',
    backgroundColor: 'rgba(245,245,247,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245,245,247,0.4)',
  },
  badgeText: {fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: ls(0.08, 10.5), color: colors.ink},
  title: {fontFamily: fonts.extrabold, fontSize: 21, lineHeight: 26, color: colors.white},
  sub: {fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: '#D4D4D8'},
  globe: {position: 'absolute', right: 18, top: 24},
  perf: {position: 'absolute', left: 18, right: 18, top: 142, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(245,245,247,0.28)'},
  notch: {position: 'absolute', top: 132, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.bg, borderWidth: 1, borderColor: 'rgba(245,245,247,0.22)'},
  notchL: {left: -11},
  notchR: {right: -11},
  foot: {position: 'absolute', left: 18, right: 16, bottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  code: {height: 34, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(245,245,247,0.4)', justifyContent: 'center'},
  codeText: {fontFamily: fonts.bold, fontSize: 11.5, letterSpacing: ls(0.06, 11.5), color: colors.textSoft},
  codeStrong: {fontFamily: fonts.extrabold, color: colors.white},
  claim: {flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 16, borderRadius: 999, backgroundColor: colors.ink},
  claimText: {fontFamily: fonts.extrabold, fontSize: 13, color: colors.onInk},
});

// `.sx` from PassportV2B: tapping a stamp presses it onto the page (shake,
// rings, ink splatter), then the details rise in. "Your share" adds the
// ownership % from GET /users/me/portfolio when it has one. "Stamped on" is
// the month of the first payment (23 Dec 2026). Left out: the Share button
// (product decision, 3 Dec 2026).
import React, {useEffect} from 'react';
import {BackHandler, Pressable, StyleSheet, View} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg, {Circle, Defs, RadialGradient, Stop} from 'react-native-svg';
import {Icon, PressScale, Text, colors, fonts, kf, ls} from '@ui';
import {shareLabel} from '../logic';
import {StampArt} from './StampArt';

const PRESS = Easing.bezier(0.5, 0, 0.75, 0);
const SPLAT = [
  [0, 90],
  [40, 110],
  [80, 96],
  [120, 118],
  [160, 92],
  [200, 112],
  [240, 100],
  [280, 120],
  [320, 104],
];

/** Runs 0 → 1 once after `delay` ms (or sits at 1 with reduced motion). */
function useOnce(duration, delay, easing = Easing.linear) {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) {
      p.value = withDelay(delay, withTiming(1, {duration, easing}));
    }
  }, [delay, duration, easing, p, reduced]);
  return p;
}

function Ring({ink, delay, width}) {
  const p = useOnce(900, delay, Easing.out(Easing.quad));
  const a = useAnimatedStyle(() => ({opacity: kf(p.value, [[0, 0.8], [1, 0]]), transform: [{scale: kf(p.value, [[0, 0.8], [1, 1.6]])}]}));
  return <Animated.View pointerEvents="none" style={[styles.ring, {borderColor: ink, borderWidth: width}, a]} />;
}

function Dot({ink, angle, dist}) {
  const p = useOnce(700, 420, Easing.bezier(0.2, 0.8, 0.3, 1));
  const rad = (angle * Math.PI) / 180;
  const a = useAnimatedStyle(() => {
    const d = kf(p.value, [[0, 30], [1, dist]]);
    return {
      opacity: kf(p.value, [[0, 0], [0.2, 1], [1, 0]]),
      transform: [{translateX: Math.cos(rad) * d}, {translateY: Math.sin(rad) * d}, {scale: kf(p.value, [[0, 0.4], [1, 1]])}],
    };
  });
  return <Animated.View pointerEvents="none" style={[styles.dot, {backgroundColor: ink}, a]} />;
}

function PressedStamp({stamp}) {
  const reduced = useReducedMotion();
  const press = useOnce(550, 0, PRESS);
  const shake = useOnce(350, 380);
  const float = useSharedValue(0);
  useEffect(() => {
    if (!reduced) {
      float.value = withDelay(1000, withRepeat(withTiming(1, {duration: 4500, easing: Easing.inOut(Easing.ease)}), -1, true));
    }
  }, [float, reduced]);
  // @keyframes sxshake: ±3px jolts as the stamp lands.
  const stage = useAnimatedStyle(() => ({
    transform: [
      {translateX: kf(shake.value, [[0, 0], [0.25, -3], [0.5, 3], [0.75, -2], [1, 0]])},
      {translateY: kf(shake.value, [[0, 0], [0.25, 2], [0.5, -2], [0.75, 1], [1, 0]])},
    ],
  }));
  // @keyframes sxpress: scale 2.6 rot -28° → .92 rot -4° → 1 rot -6°.
  const stampStyle = useAnimatedStyle(() => ({
    opacity: kf(press.value, [[0, 0], [0.7, 1], [1, 1]]),
    transform: [
      {translateY: -6 * float.value},
      {scale: kf(press.value, [[0, 2.6], [0.7, 0.92], [1, 1]])},
      {rotate: `${kf(press.value, [[0, -28], [0.7, -4], [1, -6]]) + 2 * float.value}deg`},
    ],
  }));
  const ink = stamp.style.glow;
  return (
    <Animated.View style={[styles.stage, stage]} pointerEvents="none">
      <Ring ink={ink} delay={400} width={2} />
      <Ring ink={ink} delay={550} width={1} />
      <View style={styles.splat}>
        {SPLAT.map(([angle, dist]) => (
          <Dot key={angle} ink={ink} angle={angle} dist={dist} />
        ))}
      </View>
      <Animated.View style={stampStyle}>
        <StampArt stamp={stamp} size={210} uid="detail" opacity={1} />
      </Animated.View>
    </Animated.View>
  );
}

const up = i => FadeInDown.delay(600 + i * 85).duration(600);

export function StampDetail({stamp, onClose, onViewInvestment}) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);
  const ink = stamp.style.glow;
  const share = shareLabel(stamp.fracs, stamp.ownershipPct);
  return (
    <View style={styles.root} accessibilityViewIsModal>
      <Animated.View entering={FadeIn.duration(350)} exiting={FadeOut.duration(200)} style={StyleSheet.absoluteFill}>
        <Pressable style={styles.scrim} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close stamp details" />
      </Animated.View>
      <Animated.View entering={FadeIn.delay(300).duration(900)} style={styles.glow} pointerEvents="none">
        <Svg width={420} height={420}>
          <Defs>
            <RadialGradient id="sxglow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={ink} stopOpacity={0.22} />
              <Stop offset="0.62" stopColor={ink} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={210} cy={210} r={210} fill="url(#sxglow)" />
        </Svg>
      </Animated.View>

      <View style={[styles.top, {paddingTop: insets.top + 16}]}>
        <Text style={styles.kicker}>{`Co-own Passport · Page ${stamp.page}`}</Text>
        <PressScale to={0.88} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
          <Icon name="close" size={18} color={colors.white} strokeWidth={2.2} />
        </PressScale>
      </View>

      <PressedStamp stamp={stamp} />

      <View style={styles.info}>
        <Animated.View entering={up(0)} style={styles.tag}>
          <View style={[styles.tagDot, {backgroundColor: ink, shadowColor: ink}]} />
          <Text style={styles.tagText}>STAMP UNLOCKED</Text>
        </Animated.View>
        <Animated.Text entering={up(1)} style={styles.name} accessibilityRole="header">
          {stamp.label}
        </Animated.Text>
        {stamp.city ? (
          <Animated.View entering={up(2)} style={styles.place}>
            <Icon name="pin" size={13} color={colors.textMuted} strokeWidth={2} />
            <Text style={styles.placeText}>{stamp.city}</Text>
          </Animated.View>
        ) : null}
        <Animated.View entering={up(3)} style={styles.grid}>
          {stamp.monthLabel ? (
            <View style={styles.cell}>
              <Text style={styles.cellLabel}>Stamped on</Text>
              <Text style={styles.cellValue}>{stamp.monthLabel}</Text>
            </View>
          ) : null}
          {share ? (
            <View style={[styles.cell, stamp.monthLabel && styles.cellSep]}>
              <Text style={styles.cellLabel}>Your share</Text>
              <Text style={styles.cellValue}>{share}</Text>
            </View>
          ) : null}
          <View style={[styles.cell, (share || stamp.monthLabel) && styles.cellSep]}>
            <Text style={styles.cellLabel}>Stamp no.</Text>
            <Text style={styles.cellValue}>{stamp.no}</Text>
          </View>
        </Animated.View>
        <Animated.View entering={up(4)} style={styles.acts}>
          <PressScale to={0.96} onPress={onViewInvestment} accessibilityRole="button" style={styles.cta}>
            <Text style={styles.ctaText}>View investment</Text>
          </PressScale>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {...StyleSheet.absoluteFillObject, zIndex: 60, elevation: 60, alignItems: 'center', overflow: 'hidden'},
  // No blur on Android (it greys the window): a deeper tint instead.
  scrim: {flex: 1, backgroundColor: 'rgba(6,8,22,0.92)'},
  glow: {position: 'absolute', left: '50%', top: 250, marginLeft: -210, marginTop: -210},
  top: {width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20},
  kicker: {fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: ls(0.16, 10.5), color: colors.periwinkleSoft, textTransform: 'uppercase'},
  close: {width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: 'rgba(255,255,255,0.08)'},
  stage: {width: 260, height: 260, marginTop: 22, alignItems: 'center', justifyContent: 'center'},
  ring: {position: 'absolute', width: 200, height: 200, borderRadius: 100},
  splat: {position: 'absolute', left: 130, top: 130, width: 0, height: 0},
  dot: {position: 'absolute', left: -3, top: -3, width: 6, height: 6, borderRadius: 3},
  info: {width: '100%', paddingTop: 18, paddingHorizontal: 22, alignItems: 'center'},
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 26,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  tagDot: {width: 7, height: 7, borderRadius: 3.5, shadowOpacity: 1, shadowRadius: 5, shadowOffset: {width: 0, height: 0}},
  tagText: {fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: ls(0.12, 10.5), color: colors.white},
  name: {marginTop: 12, fontFamily: fonts.serif, fontSize: 32, lineHeight: 36, color: colors.white, textAlign: 'center'},
  place: {marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 5},
  placeText: {fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted},
  grid: {width: '100%', marginTop: 18, flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.1)'},
  cell: {flex: 1, gap: 4, paddingVertical: 12, paddingHorizontal: 4, alignItems: 'center'},
  cellSep: {borderLeftWidth: 1, borderColor: 'rgba(255,255,255,0.1)'},
  cellLabel: {fontFamily: fonts.regular, fontSize: 10, color: '#A1A1AA'},
  cellValue: {fontFamily: fonts.bold, fontSize: 13.5, color: colors.white},
  acts: {width: '100%', flexDirection: 'row', gap: 10, marginTop: 20},
  cta: {flex: 1, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4F4F5'},
  ctaText: {fontFamily: fonts.bold, fontSize: 14, color: '#18181B'},
});

import React, {useEffect} from 'react';
import {StyleSheet, View} from 'react-native';
import Svg, {Circle, Path, Rect} from 'react-native-svg';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming} from 'react-native-reanimated';
import {colors} from '@ui';

// The offline illustration: a plug and its socket, pulled apart, on soft
// cloud bands. Drawn in code (no image download), so it shows with no
// internet. The background is static; only the two halves move, as views.

const W = 320;
const H = 170;
const LINE = colors.ink;
const ACCENT = colors.periwinkle;
const BODY = colors.bgRaised;
const DIST = 7; // how far each half drifts in

function Background() {
  const band = colors.whiteA(0.05);
  const spark = colors.whiteA(0.45);
  const plus = (x, y, s = 4) => `M${x - s} ${y}h${s * 2}M${x} ${y - s}v${s * 2}`;
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={StyleSheet.absoluteFill}>
      <Rect x={48} y={52} width={200} height={22} rx={11} fill={band} />
      <Rect x={90} y={84} width={210} height={22} rx={11} fill={band} />
      <Rect x={24} y={116} width={180} height={22} rx={11} fill={band} />
      <Path d={plus(64, 34)} stroke={spark} strokeWidth={1.6} strokeLinecap="round" />
      <Path d={plus(250, 40, 3)} stroke={spark} strokeWidth={1.6} strokeLinecap="round" />
      <Path d={plus(286, 132)} stroke={spark} strokeWidth={1.6} strokeLinecap="round" />
      <Path d={plus(120, 152, 3)} stroke={spark} strokeWidth={1.6} strokeLinecap="round" />
      <Circle cx={30} cy={92} r={1.8} fill={spark} />
      <Circle cx={212} cy={150} r={1.8} fill={spark} />
      <Circle cx={160} cy={26} r={1.8} fill={spark} />
    </Svg>
  );
}

function Plug() {
  return (
    <Svg width={160} height={H} viewBox={`0 0 160 ${H}`}>
      <Path d="M6 22c40 0 18 63 58 63" stroke={ACCENT} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Rect x={60} y={67} width={50} height={36} rx={13} fill={BODY} stroke={LINE} strokeWidth={3} />
      <Path d="M74 77v16" stroke={colors.whiteA(0.35)} strokeWidth={3} strokeLinecap="round" />
      <Rect x={108} y={72} width={9} height={26} rx={3} fill={BODY} stroke={LINE} strokeWidth={3} />
      <Path d="M118 78h22M118 92h22" stroke={LINE} strokeWidth={4.5} strokeLinecap="round" />
    </Svg>
  );
}

function Socket() {
  return (
    <Svg width={160} height={H} viewBox={`0 0 160 ${H}`}>
      <Rect x={24} y={63} width={12} height={44} rx={5} fill={BODY} stroke={LINE} strokeWidth={3} />
      <Rect x={34} y={65} width={54} height={40} rx={15} fill={BODY} stroke={LINE} strokeWidth={3} />
      <Circle cx={30} cy={78} r={2.4} fill={LINE} />
      <Circle cx={30} cy={92} r={2.4} fill={LINE} />
      <Path d="M74 75v20" stroke={colors.whiteA(0.35)} strokeWidth={3} strokeLinecap="round" />
      <Path d="M88 85c42 0 22 64 66 64" stroke={ACCENT} strokeWidth={4} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

export function UnpluggedArt() {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, {duration: 1400, easing: Easing.inOut(Easing.quad)}), -1, true);
  }, [t]);
  const left = useAnimatedStyle(() => ({transform: [{translateX: t.value * DIST}]}));
  const right = useAnimatedStyle(() => ({transform: [{translateX: -t.value * DIST}]}));
  return (
    <View style={styles.box} accessibilityRole="image" accessibilityLabel="An unplugged cable">
      <Background />
      <View style={styles.tilt}>
        <Animated.View style={[styles.half, left]}>
          <Plug />
        </Animated.View>
        <Animated.View style={[styles.half, right]}>
          <Socket />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {width: W, height: H},
  tilt: {...StyleSheet.absoluteFillObject, flexDirection: 'row', transform: [{rotate: '-14deg'}]},
  half: {width: W / 2, height: H},
});

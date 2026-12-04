// Announcement scene "passport" (HomeV3B `.anxv` slide 2): a floating
// Co-own Passport with a sheen, and four city stamps that pop in.
import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, {Circle, Defs, G, LinearGradient as SvgLinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText} from 'react-native-svg';
import LinearGradient from 'react-native-linear-gradient';
import {E, fonts, kf, useLoop} from '@ui';
import {VbSvg, sliceFit, toPx} from './sceneFrame';

// The art sits in `translate(195 150) scale(.78) translate(-195 -212)`.
const K = 0.78;
const inner = (x, y) => [195 + (x - 195) * K, 150 + (y - 212) * K];

// `.g3st` stamps: [x, y, colour, city, rotation deg, delay s]
const STAMPS = [
  [78, 120, '#FFD28A', 'GOA', -12, 0.5],
  [318, 112, '#9FB4FF', 'MUNNAR', 10, 1],
  [70, 312, '#A9B6E6', 'VARANASI', 8, 1.5],
  [322, 300, '#6EE7A0', 'ALLEPPEY', -9, 2],
];
// `.spark` centres (inside the scaled group): [x, y, delay s]
const SPARKS = [
  [140, 103, 0],
  [262, 337, 0.8],
  [350, 207, 1.4],
  [36, 227, 2],
];
const SPARK = 'M0 -7l2 5 5 2-5 2-2 5-2-5-5-2 5-2z';

function Stamp({fit, x, y, color, city, rot, delay, active, reduced}) {
  const [cx, cy] = inner(x, y);
  const c = toPx(fit, cx, cy);
  const size = 70 * K * fit.s;
  const p = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) {
      p.value = 1;
      return;
    }
    if (active) {
      p.value = 0;
      p.value = withDelay(delay * 1000, withTiming(1, {duration: 800, easing: E.spring}));
    }
    return () => cancelAnimation(p);
  }, [active, reduced, delay, p]);
  const a = useAnimatedStyle(() => ({
    opacity: Math.min(1, p.value * 1.4),
    transform: [{scale: 1.9 + (1 - 1.9) * p.value}, {rotate: `${-24 + (rot + 24) * p.value}deg`}],
  }));
  return (
    <Animated.View style={[styles.abs, {left: c.x - size / 2, top: c.y - size / 2, width: size, height: size}, a]}>
      <Svg width={size} height={size} viewBox="-35 -35 70 70">
        <Circle r={34} fill="rgba(17,17,19,0.25)" stroke={color} strokeWidth={2} />
        <Circle r={28} fill="none" stroke={color} strokeWidth={0.9} strokeDasharray="2 2.4" />
        <Path d="M-14 6 L-4 -8 L3 0 L8 -5 L16 6 Z" fill="none" stroke={color} strokeWidth={1.4} strokeLinejoin="round" />
        <SvgText y={20} textAnchor="middle" fontSize={7.5} fontFamily={fonts.extrabold} letterSpacing={1.4} fill={color}>
          {city}
        </SvgText>
        <SvgText y={-15} textAnchor="middle" fontSize={5.5} fontFamily={fonts.bold} letterSpacing={1.2} fill={color} opacity={0.8}>
          CO-OWNED
        </SvgText>
      </Svg>
    </Animated.View>
  );
}

function Spark({fit, x, y, delay}) {
  const [ix, iy] = inner(x, y);
  const c = toPx(fit, ix, iy);
  const size = 16 * K * fit.s;
  const p = useLoop(2000, {delay: -delay * 1000});
  const a = useAnimatedStyle(() => ({
    opacity: kf(p.value, [[0, 0.2], [0.5, 1], [1, 0.2]], E.easeInOut),
    transform: [{scale: kf(p.value, [[0, 0.6], [0.5, 1.1], [1, 0.6]], E.easeInOut)}],
  }));
  return (
    <Animated.View style={[styles.abs, {left: c.x - size / 2, top: c.y - size / 2, width: size, height: size}, a]}>
      <Svg width={size} height={size} viewBox="-8 -8 16 16">
        <Path d={SPARK} fill="#FFFFFF" />
      </Svg>
    </Animated.View>
  );
}

/**
 * The sheen across the cover. It is its own layer, clipped to the cover and
 * moved with a transform: animating an SVG prop instead makes Android redraw
 * the whole full-screen SVG bitmap every frame (hundreds of MB of churn).
 */
function Sheen({fit}) {
  const sheen = useLoop(4500);
  const u = K * fit.s; // px per cover unit
  const c = toPx(fit, 195, 150);
  const w = 132 * u;
  const h = 176 * u;
  const a = useAnimatedStyle(() => ({
    transform: [{translateX: (kf(sheen.value, [[0, -130], [0.55, -130], [1, 110]], E.easeInOut) + 66) * u}],
  }));
  return (
    <View
      style={[styles.abs, styles.clip, {left: c.x - w / 2, top: c.y - h / 2, width: w, height: h, borderRadius: 10 * u, transform: [{rotate: '-7deg'}]}]}
      pointerEvents="none">
      <Animated.View style={[styles.abs, styles.sheen, {top: -12 * u, width: 60 * u, height: 200 * u}, a]}>
        <LinearGradient
          colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']}
          start={{x: 0, y: 0}}
          end={{x: 1, y: 0}}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

function Book({fit}) {
  const float = useLoop(5000, {alternate: true});
  const fa = useAnimatedStyle(() => ({transform: [{translateY: -8 * K * fit.s * E.easeInOut(float.value)}]}));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, fa]}>
      <VbSvg fit={fit} x={129} y={69} w={132} h={162}>
        <Defs>
          <SvgLinearGradient id="g3cov" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#25307A" />
            <Stop offset="1" stopColor="#10163F" />
          </SvgLinearGradient>
        </Defs>
        <G transform="translate(195 150) scale(0.78) rotate(-7)">
          <Rect x={-66} y={-88} width={132} height={176} rx={10} fill="url(#g3cov)" stroke="rgba(255,255,255,0.4)" strokeWidth={1.2} />
          <Rect x={-66} y={-88} width={12} height={176} rx={4} fill="rgba(0,0,0,0.25)" />
          <G fill="none" stroke="#F5F5F7">
            <Circle cx={6} cy={-14} r={30} strokeWidth={1.4} />
            <Circle cx={6} cy={-14} r={24} strokeWidth={0.8} strokeDasharray="2 2" />
            <Path d="M-8 -6 L2 -22 L8 -14 L13 -19 L22 -6 Z" strokeWidth={1.5} strokeLinejoin="round" />
          </G>
          <SvgText x={6} y={42} textAnchor="middle" fontSize={9} fontFamily={fonts.extrabold} letterSpacing={3} fill="#F5F5F7">
            PASSPORT
          </SvgText>
          <SvgText x={6} y={-62} textAnchor="middle" fontSize={7.5} fontFamily={fonts.extrabold} letterSpacing={3.2} fill="#DDE3FF">
            FRACSPACE
          </SvgText>
        </G>
      </VbSvg>
      <Sheen fit={fit} />
    </Animated.View>
  );
}

export function PassportScene({active}) {
  const reduced = useReducedMotion();
  const [box, setBox] = useState(null);
  const fit = box ? sliceFit(box.w, box.h) : null;
  const path = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (active && !reduced) {
      path.value = 0;
      path.value = withTiming(1, {duration: 2600, easing: E.ease});
    }
  }, [active, reduced, path]);
  const pathStyle = useAnimatedStyle(() => ({opacity: path.value}));

  return (
    <View
      style={[StyleSheet.absoluteFill, styles.clip]}
      pointerEvents="none"
      onLayout={e => setBox({w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height})}>
      {fit && (
        // A smooth gradient over the whole slide: drawn at a quarter of the
        // pixels and scaled up, which looks the same at ~1/16 of the memory.
        <VbSvg fit={fit} x={0} y={0} w={390} h={610} lowRes={4}>
          <Defs>
            <RadialGradient id="g3bg" cx="0.3" cy="0.2" r="0.9">
              <Stop offset="0" stopColor="#2A3480" />
              <Stop offset="0.45" stopColor="#141A4A" />
              <Stop offset="1" stopColor="#111113" />
            </RadialGradient>
          </Defs>
          <Rect width="390" height="610" fill="url(#g3bg)" />
        </VbSvg>
      )}
      {fit && (
        <Animated.View style={[StyleSheet.absoluteFill, pathStyle]}>
          <VbSvg fit={fit} x={94} y={28} w={247} h={242}>
            <G transform="translate(195 150) scale(0.78) translate(-195 -212)">
              <Path
                d="M78 120 C150 60 250 60 318 112 C380 170 360 260 322 300 C250 360 140 360 70 312"
                stroke="rgba(221,227,255,0.45)"
                strokeWidth={1.3}
                strokeDasharray="4 6"
                fill="none"
              />
            </G>
          </VbSvg>
        </Animated.View>
      )}
      {fit && <Book fit={fit} />}
      {fit && STAMPS.map(([x, y, color, city, rot, delay]) => (
        <Stamp key={city} fit={fit} x={x} y={y} color={color} city={city} rot={rot} delay={delay} active={active} reduced={reduced} />
      ))}
      {fit && SPARKS.map(([x, y, d]) => <Spark key={d} fit={fit} x={x} y={y} delay={d} />)}
    </View>
  );
}

const styles = StyleSheet.create({abs: {position: 'absolute'}, clip: {overflow: 'hidden'}, sheen: {left: 0}});

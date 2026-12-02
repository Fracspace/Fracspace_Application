// `.ncore`: the raised gold centre button (spinning conic ring, rotating
// "Stays · Music · Shop" words). Same as SpecialSection/HubNavBar's NavCore,
// moved here so the new tab bar doesn't reach into legacy code.
import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';
import Svg, {Circle, Defs, LinearGradient as SvgLinear, RadialGradient, Stop} from 'react-native-svg';
import {E, PressScale, colors, fonts, kf, useLoop, useReducedMotion} from '@ui';

// conic-gradient(from 0deg,#F1DDBA,#7A5A2E,#1A1611,#D9B26F,#F1DDBA) pre-rendered
// as an image: one bitmap mounts far faster than 72 SVG wedges.
const RING_IMG = require('@assets/images/nav-ring.png');
const RING = 70;
const WORDS = ['Stays', 'Music', 'Shop'];

function Word({children, delay}) {
  // rotw 7.5s cubic-bezier(.4,0,.2,1) infinite (no blur filter in RN)
  const p = useLoop(7500, {delay});
  const a = useAnimatedStyle(() => ({
    opacity: kf(p.value, [[0, 0], [0.06, 1], [0.28, 1], [0.34, 0], [1, 0]], E.material),
    transform: [
      {scale: kf(p.value, [[0, 0.86], [0.06, 1], [0.28, 1], [0.34, 1.08], [1, 1.08]], E.material)},
      {translateY: kf(p.value, [[0, 3], [0.06, 0], [0.28, 0], [0.34, -3], [1, -3]], E.material)},
    ],
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.center, a]}>
      <Text style={styles.word}>{children}</Text>
    </Animated.View>
  );
}

export function NavCore({onPress, style}) {
  const reduced = useReducedMotion();
  const spin = useLoop(3200);
  const ring = useAnimatedStyle(() => ({transform: [{rotate: `${spin.value * 360}deg`}]}));
  return (
    <PressScale
      to={0.9}
      duration={400}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Stays, Music and Shop"
      style={[styles.core, style]}>
      <Animated.View style={[styles.ring, ring]} renderToHardwareTextureAndroid shouldRasterizeIOS>
        <Image source={RING_IMG} style={styles.ringImg} />
      </Animated.View>
      <View style={styles.disc}>
        <Svg width={58} height={58} style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="ncore" cx={29} cy={17.4} r={49.9} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={colors.goldLight} />
              <Stop offset="0.7" stopColor={colors.gold} />
              <Stop offset="1" stopColor={colors.gold} />
            </RadialGradient>
            <SvgLinear id="ncoreInset" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.6" stopColor="rgb(160,110,50)" stopOpacity={0} />
              <Stop offset="1" stopColor="rgb(160,110,50)" stopOpacity={0.25} />
            </SvgLinear>
          </Defs>
          <Circle cx={29} cy={29} r={29} fill="url(#ncore)" />
          <Circle cx={29} cy={29} r={29} fill="url(#ncoreInset)" />
        </Svg>
        <View style={styles.rot}>
          {reduced ? (
            <View style={[StyleSheet.absoluteFill, styles.center]}>
              <Text style={styles.word}>{WORDS[0]}</Text>
            </View>
          ) : (
            WORDS.map((w, i) => (
              <Word key={w} delay={i * 2500}>
                {w}
              </Word>
            ))
          )}
        </View>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  center: {alignItems: 'center', justifyContent: 'center'},
  core: {width: 64, height: 64, alignItems: 'center', justifyContent: 'center'},
  ring: {position: 'absolute', left: -3, top: -3, width: RING, height: RING, borderRadius: RING / 2, overflow: 'hidden'},
  ringImg: {width: RING, height: RING},
  disc: {width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', overflow: 'hidden'},
  rot: {width: 56, height: 18},
  word: {fontFamily: fonts.extrabold, fontSize: 13, color: colors.terracotta},
});

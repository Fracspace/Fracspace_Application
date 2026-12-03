// `.g4seal` on the "25% off" slide: a round seal with text running around a
// slowly turning ring. Drawn from a slide's optional `badge`.
import React, {useEffect} from 'react';
import {StyleSheet} from 'react-native';
import Animated, {useAnimatedStyle, useReducedMotion, useSharedValue, withTiming} from 'react-native-reanimated';
import Svg, {Circle, Defs, Path, Text as SvgText, TextPath} from 'react-native-svg';
import {E, fonts, useLoop} from '@ui';

const SIZE = 112;

export function Seal({badge, active, style}) {
  const reduced = useReducedMotion();
  const spin = useLoop(16000);
  const pop = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (active && !reduced) {
      pop.value = 0;
      pop.value = withTiming(1, {duration: 900, easing: E.spring});
    }
  }, [active, reduced, pop]);
  const ring = useAnimatedStyle(() => ({transform: [{rotate: `${spin.value * 360}deg`}]}));
  const inA = useAnimatedStyle(() => ({
    opacity: Math.min(1, pop.value * 1.3),
    transform: [{scale: 0.6 + 0.4 * pop.value}, {rotate: `${-30 * (1 - pop.value)}deg`}],
  }));
  return (
    <Animated.View style={[styles.seal, style, inA]} pointerEvents="none">
      <Svg width={SIZE} height={SIZE} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Circle cx={50} cy={50} r={48} fill="rgba(17,17,19,0.45)" stroke="rgba(255,255,255,0.5)" strokeWidth={1} />
        <SvgText x={50} y={54} textAnchor="middle" fontSize={19} fontFamily={fonts.extrabold} fill="#FFFFFF">
          {badge.value}
        </SvgText>
        {badge.label ? (
          <SvgText x={50} y={65} textAnchor="middle" fontSize={7} fontFamily={fonts.extrabold} letterSpacing={2} fill="#DDE3FF">
            {badge.label}
          </SvgText>
        ) : null}
      </Svg>
      {badge.ring ? (
        <Animated.View style={[StyleSheet.absoluteFill, ring]}>
          <Svg width={SIZE} height={SIZE} viewBox="0 0 100 100">
            <Defs>
              <Path id="g4arc" d="M50 50 m-38 0 a38 38 0 1 1 76 0 a38 38 0 1 1 -76 0" />
            </Defs>
            <SvgText fontSize={7.6} fontFamily={fonts.extrabold} letterSpacing={2.6} fill="#FFFFFF">
              <TextPath href="#g4arc">{badge.ring}</TextPath>
            </SvgText>
          </Svg>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  seal: {position: 'absolute', right: 18, width: SIZE, height: SIZE, zIndex: 2, elevation: 2},
});

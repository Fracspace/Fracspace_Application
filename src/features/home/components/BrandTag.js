// `.pqt` on HomeV3BJourney: the folder-tab label on a Recommended card saying
// which portfolio the property is in. Fracspace blue, Dreamscape pink-coral.
// Drawn from the board's SVG (viewBox 800×180, shown at 116×26).
import React, {useId} from 'react';
import {StyleSheet, View} from 'react-native';
import Svg, {ClipPath, Defs, G, LinearGradient, Path, Stop} from 'react-native-svg';
import {Text, fonts} from '@ui';
import {BRANDS} from '../logic';

const COLORS = {
  fracspace: {body: ['#5A5CFF', '#3FB8FF'], ears: ['#4A3FD8', '#2E8FD8']},
  dreamscape: {body: ['#F2528F', '#FF9A6E'], ears: ['#C02A6A', '#D9604A']},
};
const BAND = 'M0 55Q0 0 55 0H745Q800 0 800 55V85H0Z';
const BODY = 'M50 0H750C725 0 715 40 705 85L672 150Q660 180 625 180H175Q140 180 128 150L95 85C85 40 75 0 50 0Z';
const SHINE = 'M50 0H750C742 22 738 40 733 56Q400 40 67 56C62 40 58 22 50 0Z';

export const BRAND_TAG = {width: 116, height: 26};

export function BrandTag({brand, style}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const c = COLORS[brand];
  if (!c) {
    return null;
  }
  return (
    <View style={[styles.tag, style]} pointerEvents="none" accessibilityRole="text" accessibilityLabel={BRANDS[brand]}>
      <Svg width="100%" height="100%" viewBox="0 0 800 180" style={StyleSheet.absoluteFill}>
        <Defs>
          <ClipPath id={`c${id}`}>
            <Path d={BAND} />
          </ClipPath>
          <LinearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={c.body[0]} />
            <Stop offset="1" stopColor={c.body[1]} />
          </LinearGradient>
          <LinearGradient id={`e${id}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={c.ears[0]} />
            <Stop offset="1" stopColor={c.ears[1]} />
          </LinearGradient>
        </Defs>
        <Path d={BAND} fill={`url(#e${id})`} />
        <G clipPath={`url(#c${id})`}>
          <Path d={BODY} fill="rgba(0,0,0,0.38)" transform="translate(-26 0)" />
          <Path d={BODY} fill="rgba(0,0,0,0.38)" transform="translate(26 0)" />
        </G>
        <Path d={BODY} fill={`url(#b${id})`} />
        <Path d={SHINE} fill="rgba(255,255,255,0.2)" />
      </Svg>
      <View style={styles.st}>
        <Text style={styles.text} numberOfLines={1}>
          {BRANDS[brand]}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    width: BRAND_TAG.width,
    height: BRAND_TAG.height,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 4,
    shadowOffset: {width: 0, height: 3},
  },
  st: {position: 'absolute', left: 0, right: 0, top: 0, height: '94%', alignItems: 'center', justifyContent: 'center'},
  text: {
    fontFamily: fonts.bold,
    fontSize: 9.5,
    lineHeight: 12,
    letterSpacing: 0.19,
    color: '#fff',
    includeFontPadding: false,
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: {width: 0, height: 1},
    textShadowRadius: 1,
  },
});

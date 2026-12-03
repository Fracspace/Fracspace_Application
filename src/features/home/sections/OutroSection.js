// `outro`: the closing illustration and heading (HomeV3B `.outro`): a night
// town with a traveller walking home, then "OWN MORE. EXPERIENCE MORE."
// Props: scene city | lagoon (only "city" is drawn on the board; "lagoon"
// falls back to it until it is designed).
import React from 'react';
import {Image, StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';
import MaskedView from '@react-native-masked-view/masked-view';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Circle, Defs, Ellipse, G, LinearGradient as SvgLinear, Path, RadialGradient, Rect, Stop} from 'react-native-svg';
import {E, Text, ViewportGate, colors, fonts, kf, ls, useLoop} from '@ui';

const WORDMARK = require('@assets/images/fracspace-logo.png');
const SCENE_H = 360;

function CityArt() {
  return (
    <Svg width="100%" height={SCENE_H} viewBox="0 0 390 360" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <RadialGradient id="osky" cx="50%" cy="28%" r="75%">
          <Stop offset="0" stopColor="#1A2A8E" />
          <Stop offset="0.45" stopColor="#021265" />
          <Stop offset="1" stopColor="#111113" />
        </RadialGradient>
        <SvgLinear id="owin" x1="0" x2="0" y1="0" y2="1">
          <Stop offset="0" stopColor="#FFD58C" />
          <Stop offset="1" stopColor="#F08A3C" />
        </SvgLinear>
        <SvgLinear id="opath" x1="0" x2="0" y1="0" y2="1">
          <Stop offset="0" stopColor="#2B3A8C" stopOpacity={0.55} />
          <Stop offset="1" stopColor="#8E9BD6" stopOpacity={0.55} />
        </SvgLinear>
        <RadialGradient id="oglow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFD28A" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#FFD28A" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="390" height="360" fill="url(#osky)" />
      <Circle cx="312" cy="66" r="14" fill="#DDE3FF" opacity={0.85} />
      <Circle cx="312" cy="66" r="32" fill="#DDE3FF" opacity={0.07} />
      <G fill="#fff" opacity={0.65}>
        <Circle cx="40" cy="40" r="1" />
        <Circle cx="118" cy="28" r="0.8" />
        <Circle cx="206" cy="48" r="1" />
        <Circle cx="350" cy="118" r="0.8" />
        <Circle cx="78" cy="92" r="0.7" />
        <Circle cx="250" cy="22" r="0.7" />
      </G>
      <Path d="M0 196 L56 150 L104 178 L168 126 L232 172 L296 138 L390 186 V360 H0Z" fill="#0A1660" opacity={0.9} />
      <Path d="M0 222 L70 188 L140 214 L214 182 L300 210 L390 194 V360 H0Z" fill="#06104A" />
      <Rect x="56" y="198" width="72" height="34" fill="#08144F" />
      <Path d="M50 200 H134 L118 184 H66Z" fill="#0E1D72" />
      <Rect x="64" y="208" width="12" height="14" rx="2" fill="url(#owin)" />
      <Rect x="84" y="208" width="12" height="14" rx="2" fill="url(#owin)" />
      <Rect x="104" y="208" width="12" height="14" rx="2" fill="url(#owin)" opacity={0.8} />
      <Path d="M226 232 V196 L262 176 L298 196 V232Z" fill="#071245" />
      <Path d="M220 198 L262 172 L304 198" fill="none" stroke="#2B3CB0" strokeWidth={2.4} strokeLinejoin="round" />
      <Rect x="236" y="204" width="14" height="16" rx="2" fill="url(#owin)" />
      <Rect x="274" y="204" width="14" height="16" rx="2" fill="url(#owin)" />
      <Path d="M255 232 V214 a7 7 0 0 1 14 0 V232Z" fill="url(#owin)" />
      <Rect x="150" y="214" width="56" height="20" fill="#08144F" />
      <Path d="M146 216 L178 200 L210 216" fill="#0C1B6E" />
      <Rect x="160" y="220" width="10" height="9" rx="1.5" fill="url(#owin)" />
      <Rect x="186" y="220" width="10" height="9" rx="1.5" fill="url(#owin)" />
      <Path d="M344 236 C346 206 350 188 356 174" stroke="#050C38" strokeWidth={4} fill="none" strokeLinecap="round" />
      <Path
        d="M356 174 C342 168 330 171 324 180 M356 174 C351 160 340 157 331 160 M356 174 C366 162 378 162 386 167 M356 174 C369 171 380 178 384 188"
        stroke="#050C38"
        strokeWidth={3.2}
        fill="none"
        strokeLinecap="round"
      />
      <Path
        d="M30 238 C32 214 35 200 40 190 M40 190 C30 184 21 187 16 194 M40 190 C36 179 27 176 20 179 M40 190 C48 181 57 181 63 185"
        stroke="#050C38"
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
      />
      <Path d="M0 234 C80 226 300 228 390 236 V360 H0Z" fill="#08113F" />
      <Path d="M248 236 C232 258 196 262 190 288 C184 314 196 340 195 360 L245 360 C238 336 228 312 238 290 C248 266 270 258 268 236Z" fill="url(#opath)" />
      <Path d="M258 238 C246 262 214 268 212 292 C210 318 220 340 220 360" fill="none" stroke="#C9D2FF" strokeOpacity={0.35} strokeWidth={1.2} strokeDasharray="5 7" />
      <Circle cx="182" cy="214" r="40" fill="url(#oglow)" />
    </Svg>
  );
}

/** `.owalk`: the traveller with a suitcase; body bobs, legs swing (0.9s). */
function Walker({width}) {
  const p = useLoop(900);
  // viewBox 390×360 sliced into width×360: scale and offset of the art
  const s = Math.max(width / 390, SCENE_H / 360);
  const ox = (width - 390 * s) / 2;
  const oy = (SCENE_H - 360 * s) / 2;
  const box = 50 * s;
  const bob = useAnimatedStyle(() => ({transform: [{translateY: -1.5 * s * kf(p.value, [[0, 0], [0.5, 1], [1, 0]], E.easeInOut)}]}));
  const leg1 = useAnimatedStyle(() => ({transform: [{rotate: `${kf(p.value, [[0, -14], [0.5, 14], [1, -14]], E.easeInOut)}deg`}]}));
  const leg2 = useAnimatedStyle(() => ({transform: [{rotate: `${kf(p.value, [[0, 14], [0.5, -14], [1, 14]], E.easeInOut)}deg`}]}));
  // Walker art is drawn in a 50×50 box whose (0,0) is the group's origin + (-15,-10).
  const left = ox + (206 - 15) * s;
  const top = oy + (262 - 10) * s;
  const legBox = {position: 'absolute', width: 8 * s, height: 16 * s, top: (16 + 10) * s};
  return (
    <Animated.View style={[styles.walker, {left, top, width: box, height: box}, bob]} pointerEvents="none">
      <Svg width={box} height={box} viewBox="-15 -10 50 50" style={StyleSheet.absoluteFill}>
        <Ellipse cx="2" cy="31" rx="13" ry="2.6" fill="#000" opacity={0.35} />
        <Circle cx="0" cy="-2" r="4.2" fill="#0B0F24" />
        <Path d="M-4 3 Q0 1 4 3 L5 16 L-5 16Z" fill="#0B0F24" />
        <Path d="M4 6 L10 14" stroke="#0B0F24" strokeWidth={2.6} strokeLinecap="round" />
        <Rect x="9" y="14" width="10" height="14" rx="2.2" fill="#F5F5F7" />
        <Path d="M12 14 V10 H16 V14" fill="none" stroke="#F5F5F7" strokeWidth={1.4} />
        <Circle cx="11" cy="29.5" r="1.4" fill="#F5F5F7" />
        <Circle cx="17" cy="29.5" r="1.4" fill="#F5F5F7" />
      </Svg>
      {/* legs pivot at the hip (top centre of each leg box) */}
      <Animated.View style={[legBox, {left: (-2 + 15 - 4) * s}, styles.hip, leg1]}>
        <Svg width={8 * s} height={16 * s} viewBox="-4 0 8 16">
          <Path d="M0 0 L-2 14" stroke="#0B0F24" strokeWidth={3} strokeLinecap="round" />
        </Svg>
      </Animated.View>
      <Animated.View style={[legBox, {left: (2 + 15 - 4) * s}, styles.hip, leg2]}>
        <Svg width={8 * s} height={16 * s} viewBox="-4 0 8 16">
          <Path d="M0 0 L2 14" stroke="#0B0F24" strokeWidth={3} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

function GradientHeading() {
  const heading = <Text style={styles.outh}>{'OWN MORE.\nEXPERIENCE\nMORE.'}</Text>;
  return (
    <MaskedView maskElement={heading}>
      <LinearGradient colors={['#5566D9', '#2A3A9E', '#16205E']} locations={[0, 0.55, 1]}>
        <Text style={[styles.outh, styles.invisible]}>{'OWN MORE.\nEXPERIENCE\nMORE.'}</Text>
      </LinearGradient>
    </MaskedView>
  );
}

export function OutroSection() {
  const [w, setW] = React.useState(0);
  return (
    <View style={styles.outro} accessibilityLabel="Fracspace">
      <ViewportGate>
        <View onLayout={e => setW(e.nativeEvent.layout.width)}>
          <CityArt />
          {w ? <Walker width={w} /> : null}
          {/* `#ofade`: dissolve the top and bottom edges into the page */}
          <LinearGradient
            colors={[colors.bg, colors.bgA(0), colors.bgA(0), colors.bg]}
            locations={[0, 0.2, 0.8, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        </View>
      </ViewportGate>
      <View style={styles.outx}>
        <GradientHeading />
        <Text style={styles.outs}>A world of spaces, stays and experiences awaits</Text>
        <Image source={WORDMARK} style={styles.logo} resizeMode="contain" accessibilityLabel="Fracspace" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outro: {marginTop: 40, overflow: 'hidden'},
  walker: {position: 'absolute'},
  hip: {transformOrigin: 'top'},
  outx: {paddingHorizontal: 24, marginTop: -14},
  outh: {fontFamily: fonts.extrabold, fontSize: 44, lineHeight: 44, letterSpacing: ls(-0.02, 44), color: '#000', includeFontPadding: false},
  invisible: {opacity: 0},
  outs: {marginTop: 14, fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: '#5F6AA8', maxWidth: 260},
  logo: {height: 26, width: 104, marginTop: 24, tintColor: colors.white, opacity: 0.22},
});

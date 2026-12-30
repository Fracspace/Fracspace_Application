// `.cmx`: night-time villa card that opens the complimentary stay request.
// "7 nights available" (board B · 07 · Profile · v2) from stay-allowance's
// nightsAvailable; the "Stay at the homes you co-own" line when it isn't sent.
import React from 'react';
import {StyleSheet, View} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Circle, Defs, G, LinearGradient as SvgGradient, Path, RadialGradient, Rect, Stop} from 'react-native-svg';
import {PressScale, Text, colors, fonts, ls} from '@ui';

const STARS = [
  [195, 43, 0.8], [240, 45, 1.1], [309, 26, 0.6], [286, 42, 1.1], [271, 19, 1.1], [326, 33, 0.6], [162, 55, 1.1], [298, 59, 0.8],
  [287, 63, 1.1], [231, 54, 1.1], [328, 63, 0.6], [244, 25, 1.1], [269, 28, 1.1], [259, 42, 0.8], [322, 51, 0.6], [338, 50, 0.6],
];

function Scene() {
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 350 160" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <SvgGradient id="cmxsky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#0B1029" />
          <Stop offset="1" stopColor="#1E2550" />
        </SvgGradient>
        <SvgGradient id="cmxw" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFE0A6" />
          <Stop offset="1" stopColor="#F2A65A" />
        </SvgGradient>
        <RadialGradient id="cmxg">
          <Stop offset="0" stopColor="#FFD9A0" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#FFD9A0" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="350" height="160" fill="url(#cmxsky)" />
      {STARS.map(([cx, cy, r]) => (
        <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="#fff" opacity={0.6} />
      ))}
      <Circle cx="306" cy="34" r="13" fill="#E6EBFF" />
      <Circle cx="300" cy="30" r="13" fill="#0F1433" />
      <Path d="M0 118 C60 92 120 100 170 86 C220 72 280 84 350 74 V160 H0Z" fill="#2E3350" />
      <Path d="M0 136 C80 118 180 126 350 110 V160 H0Z" fill="#23263A" />
      <Circle cx="250" cy="106" r="40" fill="url(#cmxg)" />
      <Path d="M218 132 V104 L250 84 L282 104 V132Z" fill="#3A3F5C" />
      <Path d="M210 106 L250 80 L290 106" fill="none" stroke="#9FB4FF" strokeWidth={2.6} strokeLinejoin="round" />
      <Rect x="270" y="86" width="7" height="12" fill="#3A3F5C" />
      <G fill="rgba(221,227,255,0.35)">
        <Circle cx="273.5" cy="80" r="3" />
        <Circle cx="276" cy="72" r="4" opacity={0.6} />
      </G>
      <Rect x="230" y="108" width="13" height="12" rx="2" fill="url(#cmxw)" />
      <Path d="M254 132 V118 a6.5 6.5 0 0 1 13 0 V132Z" fill="url(#cmxw)" />
      <Path d="M318 132 C319 116 322 106 327 98" stroke="#15172A" strokeWidth={3.4} fill="none" strokeLinecap="round" />
      <Path
        d="M327 98 C318 92 309 95 305 101 M327 98 C324 88 316 86 310 88 M327 98 C335 89 344 89 349 93 M327 98 C336 95 343 100 345 108"
        stroke="#15172A"
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
      />
      <Path d="M0 148 C100 140 220 146 350 138 V160 H0Z" fill="#1A1C2C" />
    </Svg>
  );
}

/**
 * `label` replaces the "Complimentary stays" kicker (layout props.title).
 * `canBook` false (stay-allowance canRequest false): the server's `message`
 * replaces the line and the button, and the whole card opens the stays
 * screen, where the full message and past requests are shown.
 * `nights`: nights available (a number), or null when the server sends none.
 */
export function CompStayCard({label, onBook, canBook = true, message, nights = null}) {
  const info = !canBook && message;
  const body = (
    <View style={styles.cmx}>
      <Scene />
      <LinearGradient
        colors={['rgba(11,16,41,0.92)', 'rgba(11,16,41,0.7)', 'rgba(11,16,41,0)']}
        locations={[0, 0.5, 0.75]}
        start={{x: 0, y: 0}}
        end={{x: 1, y: 0}}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.c}>
        <Text style={styles.k}>{label || 'Complimentary stays'}</Text>
        {info ? (
          <View style={styles.infoBox}>
            <Text style={styles.msg} numberOfLines={3}>
              {message}
            </Text>
            <Text style={styles.more}>View details →</Text>
          </View>
        ) : typeof nights === 'number' ? (
          <View style={styles.nRow}>
            <Text style={styles.n}>{nights}</Text>
            <Text style={styles.nl}>{nights === 1 ? 'night available' : 'nights available'}</Text>
          </View>
        ) : (
          <Text style={styles.t}>Stay at the homes{'\n'}you co-own</Text>
        )}
        {canBook ? (
          <View style={styles.btn}>
            <Text style={styles.bt}>Book stay →</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
  // The whole card opens the stays screen (the button is part of it).
  const a11y = canBook
    ? [label || 'Complimentary stays', typeof nights === 'number' ? `${nights} ${nights === 1 ? 'night' : 'nights'} available` : null, 'Book stay']
    : [label || 'Complimentary stays', message];
  return (
    <PressScale to={0.98} onPress={onBook} accessibilityRole="button" accessibilityLabel={a11y.filter(Boolean).join('. ')}>
      {body}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  // Grows with its content (the scene fills it), so each line keeps its own gap.
  cmx: {minHeight: 128, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: '#0B1029'},
  c: {paddingHorizontal: 16, paddingVertical: 16, alignItems: 'flex-start', gap: 6},
  k: {fontFamily: fonts.semibold, fontSize: 10.5, letterSpacing: ls(0.08, 10.5), textTransform: 'uppercase', color: colors.periwinkleSoft},
  t: {fontFamily: fonts.bold, fontSize: 14, lineHeight: 18, color: colors.white},
  nRow: {flexDirection: 'row', alignItems: 'baseline', gap: 8},
  n: {fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 36, letterSpacing: ls(-0.02, 30), color: colors.white, includeFontPadding: false},
  nl: {fontFamily: fonts.medium, fontSize: 13, color: colors.text},
  btn: {marginTop: 10, height: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.ink, justifyContent: 'center'},
  bt: {fontFamily: fonts.extrabold, fontSize: 12.5, color: colors.onInk},
  infoBox: {maxWidth: 190},
  msg: {fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 15.5, color: colors.text},
  more: {marginTop: 6, fontFamily: fonts.bold, fontSize: 12, color: colors.periwinkleSoft},
});

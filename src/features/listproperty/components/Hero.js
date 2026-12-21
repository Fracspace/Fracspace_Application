// `.hero`: "Partner with us" card with the board's house-on-a-hill drawing.
import React from 'react';
import {StyleSheet, View} from 'react-native';
import Svg, {Circle, Defs, G, Path, RadialGradient, Rect, Stop} from 'react-native-svg';
import {GlassCard, Text, colors, fonts, ls} from '@ui';

function Hill() {
  return (
    <Svg width={170} height={148} viewBox="0 0 160 140" style={styles.hill}>
      <Circle cx={112} cy={40} r={16} fill="rgba(255,210,138,0.18)" stroke="#FFD28A" strokeWidth={1.4} />
      <Path d="M0 120 C30 104 60 108 90 98 C120 88 140 96 160 90 V140 H0Z" fill="rgba(159,180,255,0.08)" />
      <G fill="none" stroke={colors.periwinkle} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round">
        <Path d="M44 112 V78 L74 56 L104 78 V112" />
        <Path d="M36 84 L74 50 L112 84" />
        <Path d="M66 112 V92 H82 V112" />
        <Rect x={52} y={82} width={10} height={10} rx={1.5} />
        <Rect x={86} y={82} width={10} height={10} rx={1.5} />
        <Path d="M30 112 H118" />
      </G>
      <G fill="none" stroke={colors.positiveBright} strokeWidth={1.6} strokeLinecap="round">
        <Path d="M128 112 V86" />
        <Path d="M128 88 C122 80 116 80 112 82 M128 88 C134 80 140 80 144 82 M128 90 C124 84 120 86 118 90 M128 90 C132 84 136 86 138 90" />
      </G>
    </Svg>
  );
}

/** Periwinkle glow in the top-right corner (radial-gradient on .hero / .lpx). */
export function CornerGlow({opacity = 0.2}) {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <RadialGradient id="lpglow" cx="100%" cy="0%" rx="120%" ry="120%" fx="100%" fy="0%">
          <Stop offset="0" stopColor={colors.periwinkle} stopOpacity={opacity} />
          <Stop offset="0.55" stopColor={colors.periwinkle} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#lpglow)" />
    </Svg>
  );
}

export function Hero() {
  return (
    <GlassCard radius={24} inset style={styles.hero}>
      <CornerGlow />
      <Hill />
      <View style={styles.copy}>
        <View style={styles.hk}>
          <View style={styles.dot} />
          <Text style={styles.hkT}>Partner with us</Text>
        </View>
        <Text style={styles.ttl} accessibilityRole="header">
          Tell us about your property
        </Text>
        <Text style={styles.sub}>Share a few details. Our team will review it and get in touch.</Text>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  hero: {minHeight: 168, paddingVertical: 20, paddingHorizontal: 18},
  hill: {position: 'absolute', right: -6, bottom: -4},
  copy: {maxWidth: 210},
  hk: {alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, height: 24, paddingHorizontal: 10, borderRadius: 999, backgroundColor: 'rgba(159,180,255,0.12)', borderWidth: 1, borderColor: 'rgba(159,180,255,0.3)'},
  dot: {width: 6, height: 6, borderRadius: 3, backgroundColor: colors.periwinkle},
  hkT: {fontFamily: fonts.extrabold, fontSize: 9.5, letterSpacing: ls(0.12, 9.5), textTransform: 'uppercase', color: '#C9D4FF'},
  ttl: {marginTop: 12, fontFamily: fonts.extrabold, fontSize: 23, lineHeight: 26, letterSpacing: ls(-0.025, 23), color: colors.white},
  sub: {marginTop: 8, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19.5, color: colors.label},
});

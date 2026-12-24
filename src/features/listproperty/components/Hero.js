// `.hero`: "Partner with us" card with the board's sunset villa
// ("B · 07a · List a property", updated Dec 2026).
import React from 'react';
import {StyleSheet, View} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import MaskedView from '@react-native-masked-view/masked-view';
import FadeIn from 'react-native-linear-gradient';
import {GlassCard, Text, colors, fonts, ls} from '@ui';

// The board's sunset villa (two floors, pool, palms) on the right two thirds
// of the card, fading in from the left (the board's mask-image).
function Villa() {
  return (
    <MaskedView
      style={styles.villa}
      pointerEvents="none"
      maskElement={
        <FadeIn
          colors={['transparent', '#000', '#000']}
          locations={[0, 0.48, 1]}
          start={{x: 0, y: 0}}
          end={{x: 1, y: 0}}
          style={StyleSheet.absoluteFill}
        />
      }>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 230 196"
        preserveAspectRatio="xMaxYMid slice">
        <Defs>
          <LinearGradient id="lpsky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#232B5C" />
            <Stop offset="0.5" stopColor="#5B4E9A" />
            <Stop offset="0.82" stopColor="#E9967A" />
            <Stop offset="1" stopColor="#F6C18A" />
          </LinearGradient>
          <RadialGradient id="lpsun" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#FFE3B0" />
            <Stop offset="0.45" stopColor="#FFC98A" stopOpacity={0.7} />
            <Stop offset="1" stopColor="#FFC98A" stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="lpwall" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#F4F2FA" />
            <Stop offset="1" stopColor="#C9C5DA" />
          </LinearGradient>
          <LinearGradient id="lpwin" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFE7B5" />
            <Stop offset="1" stopColor="#F2A65A" />
          </LinearGradient>
          <LinearGradient id="lppool" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#7FE0F0" />
            <Stop offset="1" stopColor="#2F7FB8" />
          </LinearGradient>
          <LinearGradient id="lpleaf" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#5FBF7E" />
            <Stop offset="1" stopColor="#22593A" />
          </LinearGradient>
        </Defs>
        <G>
          <Rect width="230" height="196" fill="url(#lpsky)" />
          <Circle cx="150" cy="104" r="46" fill="url(#lpsun)" />
          <Circle cx="150" cy="104" r="13" fill="#FFE3B0" opacity={0.95} />
          <G fill="#fff" opacity={0.8}>
            <Circle cx="70" cy="22" r="1" />
            <Circle cx="120" cy="14" r="1.2" />
            <Circle cx="196" cy="30" r="1" />
            <Circle cx="96" cy="44" r="0.8" />
            <Circle cx="214" cy="12" r="0.9" />
          </G>
          <Path
            d="M0 132 C20 122 30 120 40 128 C70 104 100 110 128 100 C160 90 190 104 230 96 V196 H0Z"
            fill="#3A3570"
            opacity={0.85}
          />
          <Path
            d="M0 148 C14 144 22 144 30 142 C70 126 110 132 150 122 C185 114 210 122 230 118 V196 H0Z"
            fill="#26284F"
          />
          {/* villa */}
          <Rect x="86" y="96" width="112" height="6" rx="1.5" fill="#2B2B30" />
          <Rect x="94" y="102" width="96" height="30" fill="url(#lpwall)" />
          <Rect
            x="100"
            y="107"
            width="26"
            height="20"
            rx="1.5"
            fill="url(#lpwin)"
          />
          <Rect
            x="130"
            y="107"
            width="26"
            height="20"
            rx="1.5"
            fill="url(#lpwin)"
          />
          <Rect x="160" y="107" width="24" height="25" fill="#8B5E3C" />
          <Path
            d="M160 112h24M160 117h24M160 122h24M160 127h24"
            stroke="#6E4930"
            strokeWidth={0.8}
          />
          <Rect x="72" y="130" width="140" height="6" rx="1.5" fill="#2B2B30" />
          <Rect x="78" y="136" width="128" height="30" fill="url(#lpwall)" />
          <Rect
            x="84"
            y="141"
            width="44"
            height="22"
            rx="1.5"
            fill="url(#lpwin)"
          />
          <Path
            d="M98.7 141v22M113.3 141v22"
            stroke="#C98745"
            strokeWidth={0.9}
          />
          <Rect
            x="134"
            y="141"
            width="30"
            height="22"
            rx="1.5"
            fill="url(#lpwin)"
          />
          <Rect x="170" y="141" width="30" height="25" fill="#3B3B44" />
          <Circle cx="194" cy="154" r="1.2" fill="#FFD28A" />
          <Rect
            x="100"
            y="104"
            width="26"
            height="2"
            fill="#fff"
            opacity={0.45}
          />
          <Ellipse
            cx="120"
            cy="170"
            rx="56"
            ry="6"
            fill="#FFC98A"
            opacity={0.25}
          />
          {/* pool */}
          <Path d="M58 172 H214 L222 186 H50 Z" fill="url(#lppool)" />
          <Path
            d="M76 178h22M112 181h30M156 177h18M188 182h16"
            stroke="#E6FBFF"
            strokeWidth={1.1}
            strokeLinecap="round"
            opacity={0.8}
          />
          <Path
            d="M90 174h40"
            stroke="#FFD28A"
            strokeWidth={1.6}
            strokeLinecap="round"
            opacity={0.55}
          />
          <Rect x="0" y="186" width="230" height="10" fill="#1C3A2C" />
          <Rect x="44" y="166" width="174" height="6" fill="#E7E3EF" />
          {/* palms */}
          <Path
            d="M58 186 C60 160 54 134 60 112"
            stroke="#6B4A2E"
            strokeWidth={3.2}
            fill="none"
            strokeLinecap="round"
          />
          <G fill="url(#lpleaf)">
            <Path d="M60 112 C48 104 36 106 28 114 C40 110 50 112 60 114Z" />
            <Path d="M60 112 C70 100 84 100 92 106 C80 106 70 109 60 114Z" />
            <Path d="M60 112 C56 98 60 88 68 82 C64 94 64 103 61 113Z" />
            <Path d="M60 112 C48 112 40 122 38 132 C46 122 53 117 61 114Z" />
            <Path d="M60 112 C72 112 82 120 86 130 C76 122 68 117 60 114Z" />
          </G>
          <Path
            d="M216 186 C214 166 220 148 214 128"
            stroke="#6B4A2E"
            strokeWidth={2.8}
            fill="none"
            strokeLinecap="round"
          />
          <G fill="url(#lpleaf)">
            <Path d="M214 128 C204 120 194 122 188 128 C198 126 206 128 214 130Z" />
            <Path d="M214 128 C222 118 232 118 238 124 C228 124 220 126 214 130Z" />
            <Path d="M214 128 C206 128 200 136 198 144 C204 136 209 132 215 130Z" />
            <Path d="M214 128 C212 116 216 108 222 104 C219 114 218 121 215 129Z" />
          </G>
          <Circle cx="76" cy="168" r="6" fill="#2F6B45" />
          <Circle cx="206" cy="168" r="5" fill="#2F6B45" />
          <Circle cx="70" cy="170" r="4" fill="#3E8A5A" />
        </G>
      </Svg>
    </MaskedView>
  );
}

/**
 * Periwinkle glow in the top-right corner (radial-gradient(120% 120% at 100% 0%)
 * on .hero / .lpx). Sized by a full-bleed View (an Svg's % size counts the
 * card's padding) and drawn in the box's own units, so it fades out evenly
 * instead of stopping at a hard edge. `id` must be unique
 * on screen (two cards can show at once).
 */
export function CornerGlow({opacity = 0.2, id = 'lpglow'}) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient
            id={id}
            cx="1"
            cy="0"
            r="1.2"
            fx="1"
            fy="0"
            gradientUnits="objectBoundingBox">
            <Stop
              offset="0"
              stopColor={colors.periwinkle}
              stopOpacity={opacity}
            />
            <Stop offset="0.55" stopColor={colors.periwinkle} stopOpacity={0} />
            <Stop offset="1" stopColor={colors.periwinkle} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

export function Hero() {
  return (
    <GlassCard radius={24} inset style={styles.hero}>
      <CornerGlow />
      <Villa />
      <View style={styles.copy}>
        <View style={styles.hk}>
          <View style={styles.dot} />
          <Text style={styles.hkT}>Partner with us</Text>
        </View>
        <Text style={styles.ttl} accessibilityRole="header">
          Tell us about your property
        </Text>
        <Text style={styles.sub}>
          Share a few details. Our team will review it and get in touch.
        </Text>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  hero: {minHeight: 196, paddingVertical: 20, paddingHorizontal: 18},
  villa: {position: 'absolute', right: 0, top: 0, bottom: 0, width: '66%'},
  copy: {maxWidth: 172},
  hk: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(159,180,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(159,180,255,0.3)',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.periwinkle,
  },
  hkT: {
    fontFamily: fonts.extrabold,
    fontSize: 9.5,
    letterSpacing: ls(0.12, 9.5),
    textTransform: 'uppercase',
    color: '#C9D4FF',
  },
  ttl: {
    marginTop: 12,
    fontFamily: fonts.extrabold,
    fontSize: 26,
    lineHeight: 29,
    letterSpacing: ls(-0.025, 26),
    color: colors.white,
  },
  sub: {
    marginTop: 8,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19.5,
    color: colors.label,
  },
});

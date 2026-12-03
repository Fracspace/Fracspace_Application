// `experience`: the exclusive-experience card (HomeV3B `.xexp`). There is no
// experience API yet, so the card draws only when the layout sends its
// content in props (kicker, title, subtitle, image, action, stamp); otherwise
// it hides (product decision, 3 Dec 2026). See the spec's missing fields.
import React from 'react';
import {Image, StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Circle, Defs, G, Path, Text as SvgText, TextPath} from 'react-native-svg';
import {E, Icon, PressScale, Reveal, Text, colors, fonts, kf, ls, spacing, useLoop} from '@ui';
import {useHomeNav} from '../hooks';

function Stamp({text}) {
  const p = useLoop(3400);
  const a = useAnimatedStyle(() => ({
    transform: [
      {translateY: kf(p.value, [[0, 0], [0.5, -7], [1, 0]], E.easeInOut)},
      {rotate: `${kf(p.value, [[0, -3], [0.5, 3], [1, -3]], E.easeInOut)}deg`},
    ],
  }));
  return (
    <Animated.View style={[styles.stamp, a]} pointerEvents="none">
      <Svg width={92} height={92} viewBox="0 0 100 100">
        <Defs>
          <Path id="xArc" d="M50 50 m-36 0 a36 36 0 1 1 72 0 a36 36 0 1 1 -72 0" />
        </Defs>
        <G fill="none" stroke="#F5F5F7">
          <Circle cx={50} cy={50} r={46} strokeWidth={1.6} />
          <Circle cx={50} cy={50} r={41} strokeWidth={0.8} strokeDasharray="2 2" />
          <Circle cx={50} cy={50} r={27} strokeWidth={0.8} />
          <Path d="M38 56 L46 44 L51 50 L55 46 L62 56 Z" strokeWidth={1.4} strokeLinejoin="round" />
        </G>
        <SvgText fontSize={6.5} fontFamily={fonts.bold} letterSpacing={1.6} fill="#F5F5F7">
          <TextPath href="#xArc">{text}</TextPath>
        </SvgText>
      </Svg>
    </Animated.View>
  );
}

export function ExperienceSection({props, onTap}) {
  const {go} = useHomeNav();
  if (!props.title) {
    return null;
  }
  const open = () => {
    if (props.action) {
      onTap?.(props.action);
      go(props.action);
    }
  };
  return (
    <Reveal style={styles.pad}>
      <PressScale to={0.98} onPress={open} accessibilityRole="button" accessibilityLabel={props.title} style={styles.card}>
        <LinearGradient colors={['#1A1F33', '#12151F', '#11131B']} start={{x: 0, y: 0.5}} end={{x: 1, y: 0.5}} style={StyleSheet.absoluteFill} />
        {props.image ? (
          <View style={styles.imgWrap}>
            <Image source={{uri: props.image}} style={StyleSheet.absoluteFill} resizeMode="cover" />
            <LinearGradient colors={['#1A1F33', 'rgba(26,31,51,0)']} start={{x: 0, y: 0.5}} end={{x: 0.55, y: 0.5}} style={StyleSheet.absoluteFill} />
          </View>
        ) : null}
        <LinearGradient
          colors={['rgba(17,19,27,0.55)', 'rgba(17,19,27,0)', 'rgba(17,19,27,0.25)']}
          locations={[0, 0.6, 1]}
          start={{x: 0, y: 0.5}}
          end={{x: 1, y: 0.5}}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.body}>
          <View style={styles.tag}>
            <Text style={styles.tagText} numberOfLines={1}>
              {props.kicker || 'Exclusive experience'}
            </Text>
          </View>
          <Text style={styles.title} numberOfLines={2}>
            {props.title}
          </Text>
          {props.subtitle ? (
            <Text style={styles.sub} numberOfLines={2}>
              {props.subtitle}
            </Text>
          ) : null}
          {props.action ? (
            <View style={styles.link}>
              <Text style={styles.linkText}>{props.ctaLabel || 'Explore experience'}</Text>
              <Icon name="arrowRight" size={16} color={colors.periwinkle} />
            </View>
          ) : null}
        </View>
        <Stamp text={props.stamp || 'FRACSPACE ★ EXPERIENCE ★ CO-OWNER ★ '} />
      </PressScale>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  pad: {paddingHorizontal: spacing.gutter},
  card: {height: 172, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.11)'},
  imgWrap: {position: 'absolute', right: 0, top: 0, bottom: 0, width: '64%'},
  body: {position: 'absolute', left: 18, top: 18, bottom: 14, right: 112, alignItems: 'flex-start', gap: 6},
  tag: {height: 26, paddingHorizontal: 12, borderRadius: 999, justifyContent: 'center', backgroundColor: 'rgba(140,160,230,0.24)', borderWidth: 1, borderColor: 'rgba(169,182,230,0.45)'},
  tagText: {fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: ls(0.12, 10.5), color: '#DDE3FF', textTransform: 'uppercase', includeFontPadding: false},
  title: {marginTop: 4, fontFamily: fonts.extrabold, fontSize: 19, lineHeight: 22, letterSpacing: ls(-0.01, 19), color: colors.white},
  sub: {fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: '#D4D4D8'},
  link: {marginTop: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 28},
  linkText: {fontFamily: fonts.bold, fontSize: 13, color: colors.periwinkle},
  stamp: {position: 'absolute', right: 12, top: '50%', marginTop: -46},
});

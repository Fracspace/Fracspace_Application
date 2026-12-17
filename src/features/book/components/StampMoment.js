// Board "B · Book frac" success `.stage` (BookFracV2B): the Fracspace Passport
// spins in, its cover opens, and a red RESERVED stamp drops onto the page with
// a thud, an ink ring and four sparks. Timings are the board's:
//   booklet in 0–1.1s · shine .2–1.3s · cover opens and the spread centres
//   1.25–1.95s · stamp 2.05s · thud 2.4s · ink and sparks 2.45s.
// Added to the booking result on the owner's OK (9 Dec 2026). With reduced
// motion it shows the stamped page at once.
//
// Faces are switched by opacity at 90°, not backfaceVisibility, so the cover
// flips the same way on Android.
import React, {useEffect} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withTiming} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Circle, Defs, Ellipse, G, Path, Pattern, RadialGradient, Rect, Stop, Text as SvgText, TextPath} from 'react-native-svg';
import {Text, fonts, ls, useReducedMotion} from '@ui';
import {stampArc} from '../logic';

const W = 156;
const H = 216;
const STAGE_W = 320;
const INK = '#8A2A1E';
const SPARKS = [
  [-60, -50],
  [64, -40],
  [-50, 56],
  [58, 52],
];


function useStep(reduce, delay, duration, easing) {
  const v = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) {
      v.value = withDelay(delay, withTiming(1, {duration, easing}));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return v;
}

function Cover() {
  return (
    <>
      <Svg style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="ppCover" cx="22%" cy="12%" rx="120%" ry="90%">
            <Stop offset="0" stopColor="#1A2152" />
            <Stop offset="0.4" stopColor="#121842" />
            <Stop offset="0.7" stopColor="#0C1033" />
            <Stop offset="1" stopColor="#07091C" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#ppCover)" />
      </Svg>
      <View style={styles.spine} />
      <View style={styles.coverBody}>
        <Svg width={46} height={46} viewBox="0 0 40 40">
          <G fill="none" stroke="#FFFFFF" strokeWidth={1.2}>
            <Circle cx={20} cy={20} r={17} />
            <Ellipse cx={20} cy={20} rx={7.5} ry={17} />
            <Path d="M3 20h34M6 11.5h28M6 28.5h28" />
          </G>
        </Svg>
        <Text style={styles.brand}>FRACSPACE</Text>
        <Text style={styles.passport}>Passport</Text>
      </View>
    </>
  );
}

/** The page's fine dot texture (board `.page::before`). */
function Dots({id}) {
  return (
    <Svg style={StyleSheet.absoluteFill}>
      <Defs>
        <Pattern id={id} width={9} height={9} patternUnits="userSpaceOnUse">
          <Circle cx={4.5} cy={4.5} r={0.7} fill="rgba(109,109,109,0.16)" />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/**
 * The inside of the cover, the spread's left page: the cover's navy with faint
 * guilloche rings and the globe crest (not the board's plain grey: owner,
 * 9 Dec 2026). Drawn mirrored, since the leaf is seen from behind.
 */
function InsideCover() {
  return (
    <View style={styles.mirror}>
      <Svg style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="ppInside" cx="78%" cy="18%" rx="120%" ry="90%">
            <Stop offset="0" stopColor="#1A2152" />
            <Stop offset="0.45" stopColor="#111640" />
            <Stop offset="1" stopColor="#080A1F" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#ppInside)" />
        <G fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={0.8}>
          {[18, 30, 42, 54, 66, 78, 90].map(r => (
            <Circle key={r} cx={W / 2} cy={H / 2} r={r} />
          ))}
        </G>
      </Svg>
      <View style={styles.spineIn} />
      <View style={styles.coverBody}>
        <Svg width={30} height={30} viewBox="0 0 40 40">
          <G fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={1.2}>
            <Circle cx={20} cy={20} r={17} />
            <Ellipse cx={20} cy={20} rx={7.5} ry={17} />
            <Path d="M3 20h34M6 11.5h28M6 28.5h28" />
          </G>
        </Svg>
        <Text style={styles.insideLabel}>FRACSPACE · PASSPORT</Text>
      </View>
    </View>
  );
}

function Stamp({arc}) {
  return (
    <Svg width={120} height={120} viewBox="0 0 100 100">
      <Defs>
        <Path id="bfOkArc" d="M50 50 m-35 0 a35 35 0 1 1 70 0 a35 35 0 1 1 -70 0" />
      </Defs>
      <G fill="none" stroke={INK} opacity={0.9}>
        <Circle cx={50} cy={50} r={46} strokeWidth={2.6} />
        <Circle cx={50} cy={50} r={41} strokeWidth={1} />
        <Circle cx={50} cy={50} r={26} strokeWidth={1} strokeDasharray="3 2" />
      </G>
      <SvgText fontSize={6.6} fontFamily={fonts.extrabold} letterSpacing={1.3} fill={INK}>
        <TextPath href="#bfOkArc">{arc}</TextPath>
      </SvgText>
      <Path d="M36 56c6-3 22-3 28 0M40 56l2-10h16l2 10M50 36v10M50 36l8 5" fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x={30} y={60} width={40} height={10} rx={2} fill={INK} />
      <SvgText x={50} y={67.6} textAnchor="middle" fontSize={6.2} fontFamily={fonts.extrabold} letterSpacing={1.2} fill="#E6E6E6">
        RESERVED
      </SvgText>
    </Svg>
  );
}

function Spark({t, x, y}) {
  const st = useAnimatedStyle(() => ({
    opacity: t.value <= 0 ? 0 : 1 - t.value,
    transform: [{translateX: x * t.value}, {translateY: y * t.value}, {scale: 1 - 0.7 * t.value}],
  }));
  return <Animated.View style={[styles.spark, st]} />;
}

/**
 * One side of the cover. Both sides turn together on the spine (left edge) to
 * -178°, ending as the spread's left page; the outside shows until 90°, the
 * plain inside after it.
 */
function Leaf({open, back, style, children}) {
  const st = useAnimatedStyle(() => {
    const a = -178 * open.value;
    const shown = back ? a <= -90 : a > -90;
    return {
      opacity: shown ? 1 : 0,
      transform: [{perspective: 1100}, {translateX: -W / 2}, {rotateY: `${a}deg`}, {translateX: W / 2}],
    };
  });
  return <Animated.View style={[styles.leaf, style, st]}>{children}</Animated.View>;
}

export function StampMoment({city}) {
  const reduce = useReducedMotion();
  const enter = useStep(reduce, 0, 1100, Easing.bezier(0.2, 0.8, 0.2, 1));
  const shine = useStep(reduce, 200, 1100, Easing.ease);
  const shift = useStep(reduce, 1250, 600, Easing.bezier(0.4, 0, 0.2, 1));
  const open = useStep(reduce, 1250, 700, Easing.bezier(0.5, 0, 0.2, 1));
  const drop = useStep(reduce, 2050, 500, Easing.bezier(0.3, 1.4, 0.5, 1));
  const thud = useStep(reduce, 2400, 300, Easing.ease);
  const ink = useStep(reduce, 2450, 600, Easing.out(Easing.ease));
  const spark = useStep(reduce, 2450, 800, Easing.out(Easing.ease));

  const book = useAnimatedStyle(() => {
    const t = enter.value;
    return {
      opacity: interpolate(t, [0, 0.6, 1], [0, 1, 1]),
      transform: [
        {perspective: 1100},
        {translateX: (W / 2) * shift.value},
        {translateY: 40 * (1 - t)},
        {rotateY: `${-320 * (1 - t)}deg`},
        {rotateX: `${18 * (1 - t)}deg`},
        {scale: 0.5 + 0.5 * t},
      ],
    };
  });
  // The page under the cover shakes once when the stamp lands.
  const page = useAnimatedStyle(() => {
    const t = thud.value;
    return {
      transform: [{translateX: interpolate(t, [0, 0.3, 0.6, 1], [0, 1, -1, 0])}, {translateY: interpolate(t, [0, 0.3, 0.6, 1], [0, 2, -1, 0])}],
    };
  });
  const shineSt = useAnimatedStyle(() => ({transform: [{translateX: -60 + 260 * shine.value}, {rotate: '15deg'}]}));
  const stampSt = useAnimatedStyle(() => {
    const t = drop.value;
    return {
      opacity: interpolate(t, [0, 0.7, 1], [0, 1, 1], 'clamp'),
      transform: [
        {translateY: interpolate(t, [0, 0.7, 1], [-40, 0, 0])},
        {scale: interpolate(t, [0, 0.7, 1], [2.6, 0.92, 1])},
        {rotate: `${interpolate(t, [0, 0.7, 1], [-32, -10, -12])}deg`},
      ],
    };
  });
  const inkSt = useAnimatedStyle(() => ({
    opacity: ink.value <= 0 ? 0 : 0.8 * (1 - ink.value),
    transform: [{scale: 0.9 + 0.7 * ink.value}],
  }));

  return (
    <View style={styles.stage} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.book, book]}>
        <Animated.View style={[styles.page, page]}>
          <Dots id="ppDots" />
          <Text style={styles.pageHd}>FRACSPACE · STAMPS</Text>
          {reduce ? null : <Animated.View style={[styles.ring, inkSt]} />}
          <Animated.View style={[styles.stamp, stampSt]}>
            <Stamp arc={stampArc(city)} />
          </Animated.View>
          {reduce ? null : SPARKS.map(([x, y]) => <Spark key={`${x},${y}`} t={spark} x={x} y={y} />)}
        </Animated.View>
        <Leaf open={open} back style={styles.inner}>
          <InsideCover />
        </Leaf>
        <Leaf open={open} style={styles.cover}>
          <Cover />
          <Animated.View style={[styles.shine, shineSt]}>
            <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.25)', 'rgba(255,255,255,0)']} start={{x: 0, y: 0.5}} end={{x: 1, y: 0.5}} style={StyleSheet.absoluteFill} />
          </Animated.View>
        </Leaf>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {width: STAGE_W, height: 280, marginTop: 6, alignSelf: 'center'},
  book: {position: 'absolute', left: STAGE_W / 2 - W / 2, top: 28, width: W, height: H},
  page: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#E6E6E6',
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 24},
    shadowOpacity: 0.55,
    shadowRadius: 25,
    elevation: 12,
  },
  pageHd: {position: 'absolute', top: 14, left: 0, right: 0, textAlign: 'center', fontFamily: fonts.extrabold, fontSize: 7, letterSpacing: ls(0.24, 7), color: '#6D6D6D'},
  ring: {position: 'absolute', left: W / 2 - 60, top: H / 2 - 60, width: 120, height: 120, borderRadius: 60, borderWidth: 2, borderColor: 'rgba(138,42,30,0.35)'},
  stamp: {position: 'absolute', left: W / 2 - 60, top: H / 2 - 60, width: 120, height: 120},
  spark: {position: 'absolute', left: W / 2 - 3, top: H / 2 - 3, width: 6, height: 6, borderRadius: 3, backgroundColor: '#F5F5F7'},
  leaf: {...StyleSheet.absoluteFillObject, overflow: 'hidden', elevation: 13},
  cover: {borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 12, borderBottomRightRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)'},
  inner: {backgroundColor: '#0C1033', borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 12, borderBottomRightRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)'},
  mirror: {flex: 1, transform: [{scaleX: -1}]},
  spineIn: {position: 'absolute', right: 0, top: 0, bottom: 0, width: 8, backgroundColor: 'rgba(0,0,0,0.3)'},
  insideLabel: {fontFamily: fonts.extrabold, fontSize: 7, letterSpacing: ls(0.24, 7), color: 'rgba(255,255,255,0.55)'},
  spine: {position: 'absolute', left: 0, top: 0, bottom: 0, width: 8, backgroundColor: 'rgba(0,0,0,0.25)'},
  coverBody: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10},
  brand: {fontFamily: fonts.extrabold, fontSize: 8, letterSpacing: ls(0.26, 8), color: '#FFFFFF'},
  passport: {fontFamily: fonts.serif, fontSize: 22, lineHeight: 26, color: '#E4E4E4'},
  shine: {position: 'absolute', top: -30, left: 0, width: 40, height: 280},
});

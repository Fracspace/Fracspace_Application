// `.w5`: the wallet hero. Back panel with sparkles, a blue CO-OWNER card and a
// gold RENTAL PAYOUTS card peeking out of an indigo leather pocket, a ₹ coin
// that drops into the pocket's notch, and the balance + Withdraw button.
import React, {useState} from 'react';
import {Image, Platform, StyleSheet, View} from 'react-native';
import Animated, {Easing, FadeInDown, useAnimatedStyle} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Defs, LinearGradient as SvgLinear, Path, RadialGradient, Rect, Stop} from 'react-native-svg';
import {E, Icon, PressScale, Text, colors, fonts, kf, radii, useLoop, useReducedMotion} from '@ui';

const WORDMARK = require('@assets/images/fracspace-logo.png');
const H = 262;
const POCKET_H = 178;
const POCKET_TOP = H - POCKET_H; // 84
const CARD_W = 250;
const CARD_H = 150;

const STAR = (x, y) => `M${x} ${y}l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z`;
const STARS = [
  [26, 26, 0],
  [318, 40, 700],
  [40, 118, 1400],
  [300, 120, 2100],
];

function Sparkle({x, y, delay}) {
  const p = useLoop(2000, {delay});
  const a = useAnimatedStyle(() => ({
    opacity: kf(p.value, [[0, 0], [0.5, 1], [1, 0]], E.easeInOut),
    transform: [{scale: kf(p.value, [[0, 0.3], [0.5, 1], [1, 0.3]], E.easeInOut)}, {rotate: `${kf(p.value, [[0, 0], [0.5, 45], [1, 0]])}deg`}],
  }));
  return (
    <Animated.View style={[styles.star, {left: x - 10, top: y - 4}, a]}>
      <Svg width={20} height={20} viewBox={`${x - 10} ${y - 4} 20 20`}>
        <Path d={STAR(x, y)} fill={colors.white} />
      </Svg>
    </Animated.View>
  );
}

function BlueCard() {
  const p = useLoop(6000, {delay: 1200, alternate: true});
  const a = useAnimatedStyle(() => ({
    transform: [{translateX: p.value * -6}, {translateY: p.value * -3}, {rotate: `${-3 - p.value * 3}deg`}],
  }));
  return (
    <Animated.View style={[styles.card, styles.blue, a]}>
      <LinearGradient colors={['#5A84FF', '#2A4BC4', '#162A70']} locations={[0, 0.55, 1]} start={{x: 0, y: 0}} end={{x: 1, y: 1}} style={StyleSheet.absoluteFill} />
      <Svg width={CARD_W} height={CARD_H} viewBox="0 0 250 150" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        {[30, 48, 66, 84, 102, 120, 138].map(y => (
          <Path key={y} d={`M-10 ${y} C60 ${y - 20} 120 ${y + 30} 260 ${y - 4}`} stroke="rgba(255,255,255,0.14)" strokeWidth={1} fill="none" />
        ))}
      </Svg>
      <Text style={styles.blueTag}>CO-OWNER</Text>
    </Animated.View>
  );
}

function GoldCard({reduced}) {
  const float = useLoop(5000, {delay: 1400, alternate: true});
  const sheen = useLoop(4500, {delay: 1600});
  const a = useAnimatedStyle(() => ({
    transform: [{translateY: float.value * -5}, {rotate: `${float.value * 1.2}deg`}],
  }));
  const s = useAnimatedStyle(() => ({
    opacity: sheen.value < 0.6 ? 0 : 1,
    transform: [{translateX: kf(sheen.value, [[0, -150], [0.6, -150], [1, 325]])}, {skewX: '-20deg'}],
  }));
  return (
    <Animated.View entering={reduced ? undefined : FadeInDown.delay(300).springify().damping(12)} style={[styles.card, styles.gold]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.cardClip, a]}>
        <LinearGradient colors={['#F8E7B4', '#E2C27A', '#B8924F']} locations={[0, 0.45, 1]} start={{x: 0, y: 0}} end={{x: 1, y: 1}} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['#FFF1C4', '#C9A24A']} start={{x: 0, y: 0}} end={{x: 1, y: 1}} style={styles.chip} />
        <Svg width={18} height={18} viewBox="0 0 24 24" style={styles.nfc}>
          <Path d="M8.5 7.5a6 6 0 0 1 0 9M12 5a9.5 9.5 0 0 1 0 14M5 10a2.5 2.5 0 0 1 0 4" stroke="rgba(26,22,17,0.55)" strokeWidth={2} strokeLinecap="round" fill="none" />
        </Svg>
        <Image source={WORDMARK} style={styles.cardLogo} resizeMode="contain" />
        <Text style={styles.goldTag}>RENTAL PAYOUTS</Text>
        {!reduced && (
          <Animated.View style={[styles.sheen, s]}>
            <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']} start={{x: 0, y: 0}} end={{x: 1, y: 0}} style={StyleSheet.absoluteFill} />
          </Animated.View>
        )}
      </Animated.View>
    </Animated.View>
  );
}

// Coin falls into the notch over 4.5s and slips into the pocket: it is drawn
// under the front pocket (like the board's DOM order), so the last part of
// the drop disappears behind it. Burst dots fire above the slot as it lands.
const IOS = Platform.OS === 'ios';
const COIN_EASE = Easing.bezierFn(0.55, 0, 0.45, 1); // w5coin timing function
const BURST = [
  [-22, -14],
  [22, -14],
  [-12, -24],
  [12, -24],
  [0, -30],
];
function Coin() {
  const p = useLoop(4500, {delay: 1800});
  const a = useAnimatedStyle(() => {
    const v = p.value;
    const deg = kf(v, [[0, 0], [0.52, 360], [0.68, 540]], COIN_EASE);
    const y = kf(v, [[0, -36], [0.52, 67], [0.68, 112]], COIN_EASE);
    return {
      opacity: v > 0.69 ? 0 : kf(v, [[0, 0], [0.14, 1], [0.68, 1]], COIN_EASE),
      // iOS mis-projects the 3D spin (giant dark slabs, a half-cut coin), so
      // there the spin is faked flat: the coin's width follows cos(angle).
      transform: IOS
        ? [{translateY: y}, {scaleX: Math.max(0.02, Math.abs(Math.cos((deg * Math.PI) / 180)))}]
        : [{perspective: 400}, {translateY: y}, {rotateY: `${deg}deg`}],
    };
  });
  return (
    <>
      <Animated.View style={[styles.coin, a]}>
        <Svg width={34} height={34} style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="coin" cx="35%" cy="30%" r="70%">
              <Stop offset="0" stopColor="#FFF1C4" />
              <Stop offset="0.55" stopColor="#E2C27A" />
              <Stop offset="1" stopColor="#B8924F" />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={34} height={34} rx={17} fill="url(#coin)" stroke="rgba(255,255,255,0.35)" strokeWidth={2} />
        </Svg>
        <Text style={styles.coinGlyph}>₹</Text>
      </Animated.View>
      {BURST.map(([dx, dy], i) => (
        <BurstDot key={i} p={p} dx={dx} dy={dy} />
      ))}
    </>
  );
}

function BurstDot({p, dx, dy}) {
  const a = useAnimatedStyle(() => {
    const v = p.value;
    const t = kf(v, [[0, 0], [0.62, 0], [0.66, 0.1], [0.8, 1], [1, 1]], E.easeOut);
    return {
      opacity: v < 0.62 ? 0 : kf(v, [[0.62, 0], [0.66, 1], [0.8, 0], [1, 0]]),
      transform: [{translateX: dx * t}, {translateY: dy * t}],
    };
  });
  return <Animated.View style={[styles.burst, a]} />;
}

/** Pocket outline with a 30pt half-circle notch at the top centre. */
function pocketPath(w) {
  const c = w / 2;
  return `M22 0 H${c - 30} A30 30 0 0 0 ${c + 30} 0 H${w - 22} A22 22 0 0 1 ${w} 22 V${POCKET_H - 26} A26 26 0 0 1 ${w - 26} ${POCKET_H} H26 A26 26 0 0 1 0 ${POCKET_H - 26} V22 A22 22 0 0 1 22 0 Z`;
}
/**
 * Dashed stitch 8pt inside the pocket. Like the board's CSS mask (a r38 circle
 * centred on the pocket's top edge), the stitch simply stops short of the
 * notch, leaving an 8pt gap, instead of following it.
 */
function stitchPath(w) {
  const c = w / 2;
  const dx = Math.sqrt(38 * 38 - 8 * 8); // where the r38 circle crosses the stitch line (y = 8)
  const b = POCKET_H - 8;
  return `M${c + dx} 8 H${w - 24} A16 16 0 0 1 ${w - 8} 24 V${b - 20} A20 20 0 0 1 ${w - 28} ${b} H28 A20 20 0 0 1 8 ${b - 20} V24 A16 16 0 0 1 24 8 H${c - dx}`;
}

export function BalanceHero({balance, lastQuarter, onWithdraw, withdrawDisabled}) {
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  return (
    <Animated.View entering={FadeInDown.duration(800)} style={styles.wrap} onLayout={e => setW(e.nativeEvent.layout.width)}>
      {/* back panel */}
      <View style={styles.back}>
        <LinearGradient colors={['#1E1D22', '#141317']} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['rgba(90,132,255,0.32)', 'rgba(90,132,255,0)']} start={{x: 0.12, y: 0}} end={{x: 0.6, y: 0.7}} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['rgba(226,194,122,0.26)', 'rgba(226,194,122,0)']} start={{x: 0.92, y: 0}} end={{x: 0.5, y: 0.6}} style={StyleSheet.absoluteFill} />
        {!reduced && STARS.map(([x, y, d]) => <Sparkle key={`${x}${y}`} x={(x / 350) * (w || 350)} y={y} delay={d} />)}
      </View>

      <BlueCard />
      <GoldCard reduced={reduced} />
      {!reduced && <Coin />}

      {/* front pocket */}
      <View style={styles.front}>
        {w > 0 && (
          <Svg width={w} height={POCKET_H} style={StyleSheet.absoluteFill}>
            <Defs>
              <SvgLinear id="leather" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#27317A" />
                <Stop offset="0.5" stopColor="#18205A" />
                <Stop offset="1" stopColor="#10163F" />
              </SvgLinear>
              <RadialGradient id="leatherGlow" cx="20%" cy="0%" r="90%">
                <Stop offset="0" stopColor="rgb(120,140,255)" stopOpacity={0.22} />
                <Stop offset="0.55" stopColor="rgb(120,140,255)" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Path d={pocketPath(w)} fill="url(#leather)" />
            <Path d={pocketPath(w)} fill="url(#leatherGlow)" />
            <Path d={stitchPath(w)} fill="none" stroke="rgba(221,227,255,0.28)" strokeWidth={1.5} strokeDasharray="5 4" />
          </Svg>
        )}
        <View style={styles.frontBody}>
          <Text variant="label" style={styles.balLabel}>
            Wallet balance
          </Text>
          <Text style={styles.balance} numberOfLines={1}>
            {balance}
          </Text>
          <View style={styles.row}>
            <View style={styles.lq}>
              <View style={styles.lqIcon}>
                <Icon name="arrowUpRight" size={14} color={colors.positiveBright} strokeWidth={2.6} />
              </View>
              <View>
                <Text style={styles.lqLabel}>Last quarter</Text>
                <Text style={styles.lqValue} numberOfLines={1}>
                  {lastQuarter || '—'}
                </Text>
              </View>
            </View>
            <PressScale to={0.93} duration={400} onPress={onWithdraw} disabled={withdrawDisabled} accessibilityRole="button" accessibilityLabel="Withdraw" style={withdrawDisabled && styles.off}>
              <View style={styles.wdraw}>
                <Text style={styles.wdrawText}>Withdraw</Text>
                <View style={styles.wdrawIcon}>
                  <Icon name="arrowUpRight" size={16} color={colors.white} />
                </View>
              </View>
            </PressScale>
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {height: H, marginTop: 14, marginHorizontal: 20},
  back: {...StyleSheet.absoluteFillObject, borderRadius: 26, overflow: 'hidden', borderWidth: 1, borderColor: colors.whiteA(0.1)},
  star: {position: 'absolute', width: 20, height: 20},
  card: {position: 'absolute', left: '50%', marginLeft: -CARD_W / 2, width: CARD_W, height: CARD_H, borderRadius: 14, overflow: 'hidden'},
  cardClip: {borderRadius: 14, overflow: 'hidden'},
  blue: {top: 12, borderWidth: 1, borderColor: 'rgba(160,185,255,0.35)'},
  blueTag: {position: 'absolute', right: 14, top: 12, fontFamily: fonts.extrabold, fontSize: 8.5, letterSpacing: 2, color: 'rgba(255,255,255,0.75)'},
  gold: {top: 20, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 9, shadowOffset: {width: 0, height: 8}, elevation: 6, overflow: 'visible'},
  chip: {position: 'absolute', left: 16, top: 16, width: 28, height: 20, borderRadius: 5, borderWidth: 1, borderColor: 'rgba(26,22,17,0.2)'},
  nfc: {position: 'absolute', left: 52, top: 17},
  cardLogo: {position: 'absolute', right: 14, top: 14, height: 14, width: 56, tintColor: '#000', opacity: 0.55},
  goldTag: {position: 'absolute', left: 16, top: 48, fontFamily: fonts.extrabold, fontSize: 8, letterSpacing: 1.76, color: 'rgba(26,22,17,0.5)'},
  sheen: {position: 'absolute', top: -30, width: 100, height: 210}, // clipped by cardClip
  coin: {position: 'absolute', top: 0, left: '50%', marginLeft: -17, width: 34, height: 34, alignItems: 'center', justifyContent: 'center', zIndex: 1, elevation: 8}, // over the cards (elevation 6), under the pocket (zIndex 2, elevation 10)
  coinGlyph: {fontFamily: fonts.extrabold, fontSize: 16, color: '#6B4A1C'},
  burst: {position: 'absolute', top: POCKET_TOP - 2, left: '50%', marginLeft: -2, width: 4, height: 4, borderRadius: 2, backgroundColor: '#FFE6B0', zIndex: 4},
  front: {position: 'absolute', left: 0, right: 0, bottom: 0, height: POCKET_H, zIndex: 2, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 13, shadowOffset: {width: 0, height: -10}, elevation: 10},
  frontBody: {flex: 1, paddingTop: 30, paddingHorizontal: 20, paddingBottom: 18},
  balLabel: {color: colors.periwinkleSoft},
  balance: {fontFamily: fonts.extrabold, fontSize: 34, lineHeight: 42, letterSpacing: -0.68, color: '#F2F2F2', marginTop: 4, includeFontPadding: false},
  row: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 12},
  lq: {flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1},
  lqIcon: {width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(110,231,160,0.16)', borderWidth: 1, borderColor: 'rgba(110,231,160,0.35)'},
  lqLabel: {fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1.2, color: colors.periwinkleSoft, textTransform: 'uppercase'},
  lqValue: {fontFamily: fonts.extrabold, fontSize: 15, color: colors.white},
  wdraw: {flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, paddingLeft: 18, paddingRight: 9, borderRadius: radii.pill, backgroundColor: colors.white},
  wdrawText: {fontFamily: fonts.extrabold, fontSize: 14, color: colors.onInk},
  wdrawIcon: {width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.onInk},
  off: {opacity: 0.5},
});

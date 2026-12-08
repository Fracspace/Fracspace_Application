// Pieces of the BookFracV2B board: the property strip (`.card.stay`), the
// frac stepper (`.qty`), the price rows (`.prow`), the savings note (`.save`),
// the terms checkbox (`.chk`), the breakdown chevron (`.chev`), the step dots
// (`.stepi`) and the pay button (`.pay`), with the board's transitions.
import React, {useEffect} from 'react';
import {ActivityIndicator, Image, StyleSheet, View} from 'react-native';
import Animated, {interpolate, interpolateColor, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming} from 'react-native-reanimated';
import Svg, {Path} from 'react-native-svg';
import {E, GlassCard, Icon, PressScale, Sheen, Text, colors, fonts, ls, useToggle} from '@ui';
import {pad2} from '../logic';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export function StayCard({image, name, city, available}) {
  return (
    <GlassCard radius={24} style={styles.stay}>
      {image ? <Image source={{uri: image}} style={styles.stayImg} /> : <View style={[styles.stayImg, styles.noImg]} />}
      <View style={styles.stayText}>
        <Text style={styles.stayName} numberOfLines={2}>
          {name}
        </Text>
        {city ? (
          <View style={styles.cityRow}>
            <Icon name="pin" size={13} color={colors.textMuted} />
            <Text style={styles.city} numberOfLines={1}>
              {city}
            </Text>
          </View>
        ) : null}
        {available != null ? (
          <View style={styles.tpill}>
            <Text style={styles.tpillText}>{available} FRACS AVAILABLE</Text>
          </View>
        ) : null}
      </View>
    </GlassCard>
  );
}

export function Tag({label}) {
  return (
    <View style={styles.tpill}>
      <Text style={styles.tpillText}>{label}</Text>
    </View>
  );
}

function QtyButton({label, plus, disabled, onPress}) {
  return (
    <PressScale
      to={0.85}
      duration={300}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled}}
      style={[styles.qb, plus && styles.qbPlus, disabled && styles.qbOff]}>
      <Text style={[styles.qbText, plus && styles.qbTextPlus]}>{plus ? '+' : '−'}</Text>
    </PressScale>
  );
}

const QN_H = 34;

/**
 * `.qn .strip`: the numbers 00…top stacked in a 34-px window, rolled with the
 * board's spring (transform .5s var(--spring)) to the current value.
 */
function Odometer({value, top}) {
  const reduced = useReducedMotion();
  const y = useSharedValue(-value * QN_H);
  useEffect(() => {
    y.value = reduced ? -value * QN_H : withTiming(-value * QN_H, {duration: 500, easing: E.spring});
  }, [value, reduced, y]);
  const strip = useAnimatedStyle(() => ({transform: [{translateY: y.value}]}));
  const rows = [];
  for (let i = 0; i <= top; i++) {
    rows.push(
      <Text key={i} style={styles.qn}>
        {pad2(i)}
      </Text>,
    );
  }
  return (
    <View style={styles.qwin} accessible accessibilityLabel={`${value} selected`}>
      <Animated.View style={strip}>{rows}</Animated.View>
    </View>
  );
}

/** `.qty`. Taps on a disabled button still call `onPress` so the screen can explain the limit. */
export function QtyStepper({value, max = 9, atMin, atMax, onDec, onInc}) {
  return (
    <View style={styles.qty}>
      <QtyButton label="Fewer fracs" disabled={atMin} onPress={onDec} />
      <View style={styles.qmid} accessibilityLiveRegion="polite">
        <Odometer value={value} top={Math.max(9, max, value)} />
        <Text style={styles.qsub}>selected</Text>
      </View>
      <QtyButton label="More fracs" plus disabled={atMax} onPress={onInc} />
    </View>
  );
}

/** `.prow`: label (+ muted note) on the left, amount (or struck → new/FREE) on the right. */
export function PriceRow({label, note, value, was, free}) {
  return (
    <View style={styles.prow}>
      <View style={styles.flex}>
        <Text style={styles.plabel}>{label}</Text>
        {note ? <Text style={styles.pnote}>{note}</Text> : null}
      </View>
      <View style={styles.pvals}>
        {was ? <Text style={styles.strike}>{was}</Text> : null}
        {free ? <Text style={styles.free}>FREE</Text> : <Text style={styles.pval}>{value}</Text>}
      </View>
    </View>
  );
}

export function SaveNote({children}) {
  return (
    <View style={styles.save}>
      <Icon name="tag" size={14} color={colors.positiveBright} />
      <Text style={styles.saveText}>{children}</Text>
    </View>
  );
}

/**
 * `.box`: fills and pops to 1.08 (.35s spring) and the tick draws itself
 * (stroke-dashoffset 20 → 0, .35s, .05s late).
 */
export function Checkbox({on}) {
  const t = useToggle(on, {duration: 350, easing: E.spring});
  const d = useToggle(on, {duration: 350, delay: 50, easing: E.ease}, {duration: 150});
  const fillFrom = colors.whiteA(0);
  const fillTo = colors.ink;
  const lineFrom = colors.whiteA(0.55);
  const lineTo = colors.white;
  const box = useAnimatedStyle(() => ({
    transform: [{scale: interpolate(t.value, [0, 1], [1, 1.08])}],
    backgroundColor: interpolateColor(Math.min(1, t.value), [0, 1], [fillFrom, fillTo]),
    borderColor: interpolateColor(Math.min(1, t.value), [0, 1], [lineFrom, lineTo]),
  }));
  // Hidden at 0: a round cap draws a dot even for a zero-length dash.
  const tick = useAnimatedProps(() => ({strokeDashoffset: 20 * (1 - d.value), strokeOpacity: d.value > 0.01 ? 1 : 0}));
  return (
    <Animated.View style={[styles.box, box]}>
      <Svg width={13} height={13} viewBox="0 0 24 24">
        <AnimatedPath d="m5 12 5 5 9-10" fill="none" stroke={colors.onInk} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[20, 20]} animatedProps={tick} />
      </Svg>
    </Animated.View>
  );
}

/** `.chev`: turns 180° with the spring (.45s) and lightens while open. */
export function Chevron({open}) {
  const t = useToggle(open, {duration: 450, easing: E.spring});
  const from = '#232327';
  const to = colors.whiteA(0.12);
  const st = useAnimatedStyle(() => ({
    transform: [{rotate: `${t.value * 180}deg`}],
    backgroundColor: interpolateColor(Math.min(1, Math.max(0, t.value)), [0, 1], [from, to]),
  }));
  return (
    <Animated.View style={[styles.chev, st]}>
      <Icon name="chevronDown" size={16} color={colors.white} />
    </Animated.View>
  );
}

function StepDot({on}) {
  const w = useToggle(on, {duration: 400, easing: E.out});
  const c = useToggle(on, {duration: 300, easing: E.ease});
  const off = colors.whiteA(0.12);
  const ink = colors.ink;
  const st = useAnimatedStyle(() => ({
    width: interpolate(w.value, [0, 1], [22, 34]),
    backgroundColor: interpolateColor(c.value, [0, 1], [off, ink]),
  }));
  return <Animated.View style={[styles.dot, st]} />;
}

/** `.stepi`: the second bar grows (.4s out) and lights up on step 2. */
export function StepDots({step}) {
  return (
    <View style={styles.stepi} accessible={false}>
      <StepDot on />
      <StepDot on={step === 2} />
    </View>
  );
}

/** `.pay`: full-width light button with the sweeping sheen; dimmed while `off`. */
export function PayButton({label, off, busy, onPress}) {
  return (
    <PressScale
      to={0.97}
      onPress={busy ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: off, busy}}
      style={[styles.pay, off && styles.payOff]}>
      {!off && !busy ? <Sheen duration={3400} rgb="255,255,255" alpha={0.6} band={[0.35, 0.5, 0.65]} angle={110} from={-1.4} to={1.4} /> : null}
      {busy ? (
        <View style={styles.payRow}>
          <ActivityIndicator size="small" color={colors.onInk} />
          <Text style={styles.payText}>Processing…</Text>
        </View>
      ) : (
        <View style={styles.payRow}>
          <Text style={styles.payText}>{label}</Text>
          <Icon name="arrowRight" size={16} color={colors.onInk} />
        </View>
      )}
    </PressScale>
  );
}

export const cap = {fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: ls(0.14, 10.5), color: '#8E887F'};

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  stay: {flexDirection: 'row', gap: 12, padding: 10},
  stayImg: {width: 88, height: 88, borderRadius: 16},
  noImg: {backgroundColor: colors.glassMid},
  stayText: {flex: 1, minWidth: 0, justifyContent: 'center', gap: 4},
  stayName: {fontFamily: fonts.bold, fontSize: 15, color: colors.white},
  cityRow: {flexDirection: 'row', alignItems: 'center', gap: 5},
  city: {fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted, flexShrink: 1},
  tpill: {
    alignSelf: 'flex-start',
    marginTop: 4,
    height: 24,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.whiteA(0.25),
  },
  tpillText: {fontFamily: fonts.bold, fontSize: 10.5, color: colors.white, includeFontPadding: false},
  qty: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10, borderRadius: 20, backgroundColor: '#151517', borderWidth: 1, borderColor: colors.whiteA(0.18)},
  qb: {width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#232327', borderWidth: 1, borderColor: colors.border},
  qbPlus: {backgroundColor: colors.ink, borderColor: colors.white},
  qbOff: {opacity: 0.3},
  qbText: {fontFamily: fonts.bold, fontSize: 22, lineHeight: 26, color: colors.white, includeFontPadding: false},
  qbTextPlus: {color: colors.onInk},
  qmid: {alignItems: 'center'},
  qwin: {height: QN_H, overflow: 'hidden'},
  qn: {height: QN_H, fontFamily: fonts.extrabold, fontSize: 28, lineHeight: QN_H, color: colors.white, includeFontPadding: false, textAlign: 'center'},
  qsub: {fontFamily: fonts.regular, fontSize: 11, color: colors.muted},
  prow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10},
  plabel: {fontFamily: fonts.regular, fontSize: 13.5, color: colors.textMuted},
  pnote: {fontFamily: fonts.regular, fontSize: 11.5, color: colors.muted, marginTop: 1},
  pvals: {flexDirection: 'row', alignItems: 'baseline', gap: 8},
  pval: {fontFamily: fonts.bold, fontSize: 13.5, color: colors.white},
  strike: {fontFamily: fonts.regular, fontSize: 12.5, color: '#7E7870', textDecorationLine: 'line-through'},
  free: {fontFamily: fonts.extrabold, fontSize: 12, letterSpacing: ls(0.04, 12), color: colors.positiveBright},
  save: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(110,231,160,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(110,231,160,0.22)',
  },
  saveText: {flex: 1, fontFamily: fonts.semibold, fontSize: 12, color: colors.positiveBright},
  box: {width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: colors.whiteA(0.55), alignItems: 'center', justifyContent: 'center'},
  chev: {width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#232327', borderWidth: 1, borderColor: colors.whiteA(0.1)},
  stepi: {flexDirection: 'row', gap: 6},
  dot: {height: 4, width: 22, borderRadius: 2, backgroundColor: colors.whiteA(0.12)},
  pay: {height: 54, borderRadius: 16, backgroundColor: colors.ink, overflow: 'hidden', alignItems: 'center', justifyContent: 'center'},
  payOff: {opacity: 0.45},
  payRow: {flexDirection: 'row', alignItems: 'center', gap: 8},
  payText: {fontFamily: fonts.extrabold, fontSize: 15, color: colors.onInk},
});

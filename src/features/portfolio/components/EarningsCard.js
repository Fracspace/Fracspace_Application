// `.ecard`: earnings donut with Payouts / Yearly views, paging and period chips.
// Data (`rows`, [{label, value}]): GET /users/me/portfolio history, else the
// profile's QPaymentInfo. Every payout is shown as entered ("Nov'26",
// "HY-Nov'26", "Surplus'25"; full month names cut to 3 letters), oldest →
// newest, newest page first. Swipe the pills to change page.
// The centre shows the calendar-year total of the page's latest payout. Yearly (calendar years) only when every label has a year.
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {PanResponder, Pressable, StyleSheet, View} from 'react-native';
import Animated, {FadeIn, FadeInLeft, FadeInRight, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming} from 'react-native-reanimated';
import Svg, {Circle, Ellipse, Path, Rect} from 'react-native-svg';
import {E, GlassCard, Icon, PressScale, SegmentedTabs, Text, colors, fonts, kf, radii, useLoop} from '@ui';
import {inr} from '@utils/money';
import {arcs, ek, pages, quarterlySeries, yearTotal, yearlySeries} from '../logic';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const R = 54;
const C = 2 * Math.PI * R;
const Q_COLORS = ['#2B3790', '#4553BA', '#7480D8', '#AEB6EF'];
const Y_COLORS = ['#3A47A8', '#A9B2EC'];

function Arc({start, len, color, dim, selected, delay, replay}) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = 0;
    p.value = withDelay(delay, withTiming(1, {duration: 1100, easing: E.out}));
  }, [replay, delay, p]);
  const props = useAnimatedProps(() => ({strokeDasharray: [len * p.value, C], strokeDashoffset: -start}));
  return (
    <AnimatedCircle
      cx={66}
      cy={66}
      r={R}
      stroke={color}
      strokeWidth={selected ? 16 : 12}
      strokeOpacity={dim ? 0.35 : 1}
      strokeLinecap="round"
      fill="none"
      transform="rotate(-90 66 66)"
      animatedProps={props}
    />
  );
}

/** No-payout art: a coin stack in the donut's blues, a coin dropping in, and a clock badge. */
function PayoutArt() {
  const p = useLoop(2600, {alternate: true});
  const drop = useAnimatedStyle(() => ({transform: [{translateY: kf(p.value, [[0, -4], [1, 2]])}], opacity: kf(p.value, [[0, 0.7], [1, 1]])}));
  const coin = (y, c) => (
    <>
      <Rect x={30} y={y} width={36} height={8} fill={c} />
      <Ellipse cx={48} cy={y + 8} rx={18} ry={5} fill={c} />
      <Ellipse cx={48} cy={y} rx={18} ry={5} fill={c} stroke={colors.whiteA(0.25)} strokeWidth={0.8} />
    </>
  );
  return (
    <View style={styles.art}>
      <Svg width={96} height={72} viewBox="0 0 96 72" style={StyleSheet.absoluteFill}>
        <Ellipse cx={48} cy={64} rx={30} ry={4} fill={colors.blackA(0.4)} />
        {coin(50, '#2B3790')}
        {coin(42, '#4553BA')}
        {coin(34, '#7480D8')}
        <Circle cx={76} cy={22} r={11} fill={colors.bgRaised} stroke={colors.gold} strokeWidth={1.6} />
        <Path d="M76 16 V22 L80 25" stroke={colors.gold} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Circle cx={18} cy={20} r={1.6} fill={colors.periwinkleSoft} />
        <Path d="M22 34 l1.5 -4 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 Z" fill={colors.gold} opacity={0.8} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, drop]}>
        <Svg width={96} height={72} viewBox="0 0 96 72">
          <Ellipse cx={48} cy={14} rx={12} ry={12} fill="#AEB6EF" stroke={colors.whiteA(0.4)} strokeWidth={0.8} />
          <Ellipse cx={48} cy={14} rx={7.5} ry={7.5} fill="none" stroke="#4553BA" strokeWidth={1.2} />
          <Path d="M44.5 10.5 h7 M44.5 13.5 h7 M46 10.5 c3.5 0 3.5 6 0 6 l4.5 4.5" stroke="#2B3790" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      </Animated.View>
    </View>
  );
}

function Pager({dir, disabled, onPress}) {
  return (
    <PressScale to={0.88} onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={dir < 0 ? 'Older' : 'Newer'} style={disabled && styles.faded}>
      <GlassCard radius={16} style={styles.pg}>
        <Icon name={dir < 0 ? 'back' : 'chevronRight'} size={14} color={colors.white} strokeWidth={2.4} />
      </GlassCard>
    </PressScale>
  );
}

export function EarningsCard({rows, invested, earned, title = 'Earnings', foot = true}) {
  const quarters = useMemo(() => quarterlySeries(rows), [rows]);
  const years = useMemo(() => yearlySeries(quarters), [quarters]);
  const [view, setView] = useState('q');
  const [pageWanted, setPage] = useState(0);
  const [sel, setSel] = useState(-1);
  const [dir, setDir] = useState(1);
  const yearly = view === 'y' && years;
  const series = yearly ? years : quarters;
  const all = useMemo(() => pages(series, yearly ? 2 : 4), [series, yearly]);
  // New data can have fewer pages than the one being viewed: stay on the last one that exists.
  const page = Math.min(pageWanted, Math.max(all.length - 1, 0));
  const cur = all[page] || [];
  const palette = yearly ? Y_COLORS : Q_COLORS;
  const segs = arcs(cur, C);
  const total = cur.reduce((s, p) => s + p.amount, 0);
  // Centre: the calendar-year total of the page's latest payout ("2026 TOTAL").
  const latestYear = cur.length ? cur[cur.length - 1].year : null;
  const yearSum = yearTotal(series, latestYear);
  const centreLabel = sel >= 0 ? cur[sel]?.range : yearSum != null ? `${latestYear} total` : 'Total';
  // A tapped pill shows its exact amount (₹1,50,410), not the rounded ₹1.50 L.
  const centreValue = sel >= 0 ? inr(cur[sel]?.amount) : cur.length ? ek(yearSum ?? total) : '—';
  const span = cur.length ? (cur.length > 1 ? `${cur[0].short} – ${cur[cur.length - 1].short}` : cur[0].short) : '';

  const go = d => {
    const next = page - d; // pages[0] is newest
    if (next < 0 || next >= all.length) {
      return;
    }
    setDir(d);
    setPage(next);
    setSel(-1);
  };
  const goRef = useRef(go);
  goRef.current = go;
  // Swipe left → newer payouts, right → older (the pager arrows' directions).
  // Claimed only on a sideways drag, so a tap still reaches the pill.
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_, g) => {
          if (g.dx < -40) {
            goRef.current(1);
          } else if (g.dx > 40) {
            goRef.current(-1);
          }
        },
      }),
    [],
  );

  return (
    <GlassCard inset style={styles.card}>
      <View style={styles.head}>
        <Text variant="label">{title}</Text>
        {years && (
          <View style={styles.seg}>
            <SegmentedTabs
              size="sm"
              options={[
                {key: 'q', label: 'Payouts'},
                {key: 'y', label: 'Yearly'},
              ]}
              value={view}
              onChange={v => {
                setView(v);
                setPage(0);
                setSel(-1);
              }}
            />
          </View>
        )}
      </View>

      {quarters.length === 0 ? (
        <View style={styles.none}>
          <PayoutArt />
          <Text style={styles.noneTitle}>Your first payout is on its way</Text>
          <Text variant="caption" center>
            Your payout is scheduled and will be released soon.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.row}>
            <View style={styles.donut}>
              <Svg width={132} height={132}>
                <Circle cx={66} cy={66} r={R} stroke="rgba(255,255,255,0.05)" strokeWidth={12} fill="none" />
                {segs.map((a, i) => (
                  <Arc key={`${view}-${page}-${i}`} {...a} color={palette[(palette.length - cur.length + i) % palette.length]} selected={sel === i} dim={sel >= 0 && sel !== i} delay={i * 120} replay={`${view}-${page}`} />
                ))}
              </Svg>
              <View style={styles.centre} pointerEvents="none">
                <Text style={styles.centreLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {centreLabel}
                </Text>
                <Text style={styles.centreValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                  {centreValue}
                </Text>
              </View>
            </View>
            <View style={styles.flex}>
              <Text variant="label">Total earnings</Text>
              <Text style={styles.total} numberOfLines={1}>
                {inr(total)}
              </Text>
              <Text variant="caption" style={styles.sub}>
                {page === 0 ? (yearly ? `Across the last ${cur.length} ${cur.length === 1 ? 'year' : 'years'}` : `Across the last ${cur.length} ${cur.length === 1 ? 'payout' : 'payouts'}`) : `Across ${span}`}
              </Text>
            </View>
          </View>

          {all.length > 1 && (
            <View style={styles.pager}>
              <Pager dir={-1} disabled={page >= all.length - 1} onPress={() => go(-1)} />
              <Text style={styles.pgLabel}>{span}</Text>
              <View style={styles.dots}>
                {all.map((_, i) => (
                  <View key={i} style={[styles.dot, all.length - 1 - i === page && styles.dotOn]} />
                ))}
              </View>
              <Pager dir={1} disabled={page === 0} onPress={() => go(1)} />
            </View>
          )}

          <View {...swipe.panHandlers}>
            <Animated.View key={`${view}-${page}`} entering={(dir < 0 ? FadeInLeft : FadeInRight).duration(450)} style={styles.chips}>
              {cur.map((p, i) => (
                <Pressable
                  key={p.label + i}
                  onPress={() => setSel(s => (s === i ? -1 : i))}
                  style={[styles.qchip, sel === i && styles.qchipOn]}
                  accessibilityRole="button"
                  accessibilityState={{selected: sel === i}}
                  accessibilityLabel={`${p.short} ${inr(p.amount)}`}>
                  <View style={[styles.bar, {backgroundColor: palette[(palette.length - cur.length + i) % palette.length]}]} />
                  <Text style={styles.qlabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                    {p.short}
                  </Text>
                  <Text style={styles.qamt} numberOfLines={1}>
                    {yearly ? inr(p.amount) : ek(p.amount)}
                  </Text>
                </Pressable>
              ))}
            </Animated.View>
          </View>
        </>
      )}

      {foot && (
        <Animated.View entering={FadeIn} style={styles.foot}>
          <View style={styles.flex}>
            <Text variant="label">Invested</Text>
            <Text style={styles.footVal}>{invested || '—'}</Text>
          </View>
          <View style={[styles.flex, styles.footRight]}>
            <Text variant="label">Earnings received</Text>
            <Text style={styles.footVal}>{earned || 'Released soon'}</Text>
            <Text variant="caption" style={styles.footSub}>
              Total payouts since start
            </Text>
          </View>
        </Animated.View>
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  faded: {opacity: 0.25},
  card: {padding: 18},
  head: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10},
  seg: {},
  none: {alignItems: 'center', gap: 6, paddingTop: 14, paddingBottom: 22},
  art: {width: 96, height: 72, marginBottom: 6},
  noneTitle: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  row: {flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 14},
  donut: {width: 132, height: 132},
  centre: {...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24},
  centreLabel: {fontFamily: fonts.semibold, fontSize: 9.5, letterSpacing: 0.76, color: colors.label, textTransform: 'uppercase', textAlign: 'center'},
  centreValue: {fontFamily: fonts.extrabold, fontSize: 17, color: colors.white, marginTop: 2},
  total: {fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 30, color: colors.white, marginTop: 4, includeFontPadding: false},
  sub: {marginTop: 4},
  pager: {flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16},
  pg: {width: 32, height: 32, alignItems: 'center', justifyContent: 'center'},
  pgLabel: {flex: 1, fontFamily: fonts.bold, fontSize: 11.5, color: '#D4D4D8', textAlign: 'center'},
  dots: {flexDirection: 'row', gap: 4},
  dot: {width: 5, height: 5, borderRadius: 3, backgroundColor: colors.whiteA(0.22)},
  dotOn: {width: 14, backgroundColor: colors.white},
  chips: {flexDirection: 'row', gap: 6, marginTop: 10},
  qchip: {flex: 1, minWidth: 0, paddingVertical: 8, paddingHorizontal: 7, borderRadius: radii.sm, backgroundColor: colors.bgRaised, borderWidth: 1.5, borderColor: colors.hairline, gap: 3},
  qchipOn: {borderColor: colors.white, backgroundColor: colors.whiteA(0.07)},
  bar: {width: 14, height: 4, borderRadius: 2},
  qlabel: {fontFamily: fonts.bold, fontSize: 10, color: '#8E887F'},
  qamt: {fontFamily: fonts.extrabold, fontSize: 12, color: colors.textSoft},
  foot: {flexDirection: 'row', marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.hairline},
  footRight: {borderLeftWidth: 1, borderLeftColor: colors.hairline, paddingLeft: 14},
  footVal: {fontFamily: fonts.extrabold, fontSize: 17, color: colors.white, marginTop: 4},
  footSub: {fontSize: 10.5, marginTop: 2},
});

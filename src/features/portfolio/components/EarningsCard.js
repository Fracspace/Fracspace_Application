// `.ecard`: earnings donut with Quarterly / Yearly views, paging and period chips.
// Data (`rows`, [{label, value}]): GET /users/me/portfolio history or a
// holding's payouts, labelled by fyLabel ("Q2 FY27"); the profile's
// QPaymentInfo when the portfolio isn't available. Yearly only when every
// label parses to an FY quarter.
import React, {useEffect, useMemo, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Animated, {FadeIn, FadeInLeft, FadeInRight, useAnimatedProps, useSharedValue, withDelay, withTiming} from 'react-native-reanimated';
import Svg, {Circle} from 'react-native-svg';
import {E, GlassCard, Icon, PressScale, SegmentedTabs, Text, colors, fonts, radii} from '@ui';
import {inr} from '@utils/money';
import {arcs, ek, pages, quarterlySeries, yearlySeries} from '../logic';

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

function Pager({dir, disabled, onPress}) {
  return (
    <PressScale to={0.88} onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={dir < 0 ? 'Older' : 'Newer'} style={disabled && styles.faded}>
      <GlassCard radius={16} style={styles.pg}>
        <Icon name={dir < 0 ? 'back' : 'chevronRight'} size={14} color={colors.white} strokeWidth={2.4} />
      </GlassCard>
    </PressScale>
  );
}

export function EarningsCard({rows, invested, earned, incompleteNote, title = 'Earnings', foot = true}) {
  const quarters = useMemo(() => quarterlySeries(rows), [rows]);
  const years = useMemo(() => yearlySeries(quarters), [quarters]);
  const [view, setView] = useState('q');
  const [page, setPage] = useState(0);
  const [sel, setSel] = useState(-1);
  const [dir, setDir] = useState(1);
  const yearly = view === 'y' && years;
  const series = yearly ? years : quarters;
  const all = useMemo(() => pages(series, yearly ? 2 : 4), [series, yearly]);
  const cur = all[page] || [];
  const palette = yearly ? Y_COLORS : Q_COLORS;
  const segs = arcs(cur, C);
  const total = cur.reduce((s, p) => s + p.amount, 0);
  const centreLabel = sel >= 0 ? cur[sel]?.range : yearly ? 'AVG / YEAR' : 'AVG / QUARTER';
  const centreValue = sel >= 0 ? ek(cur[sel]?.amount) : cur.length ? ek(total / cur.length) : '—';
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

  return (
    <GlassCard inset style={styles.card}>
      <View style={styles.head}>
        <Text variant="label">{title}</Text>
        {years && (
          <View style={styles.seg}>
            <SegmentedTabs
              size="sm"
              options={[
                {key: 'q', label: 'Quarterly'},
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
                <Text style={styles.centreLabel}>{centreLabel}</Text>
                <Text style={styles.centreValue}>{centreValue}</Text>
              </View>
            </View>
            <View style={styles.flex}>
              <Text variant="label">Total earnings</Text>
              <Text style={styles.total} numberOfLines={1}>
                {inr(total)}
              </Text>
              <Text variant="caption" style={styles.sub}>
                {page === 0 ? (yearly ? `Across the last ${cur.length} financial years` : `Across the last ${cur.length} quarters`) : `Across ${span}`}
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
                <Text style={styles.qlabel} numberOfLines={1}>
                  {p.short}
                </Text>
                <Text style={styles.qamt} numberOfLines={1}>
                  {yearly ? inr(p.amount) : ek(p.amount)}
                </Text>
              </Pressable>
            ))}
          </Animated.View>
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
      {incompleteNote ? <IncompleteNote text={incompleteNote} /> : null}
    </GlassCard>
  );
}

/** Says a figure above is not final (earningsComplete: false / unattributedPaid). */
export function IncompleteNote({text, style}) {
  return (
    <View style={[styles.inc, style]} accessibilityRole="text">
      <Icon name="info" size={13} color={colors.goldDeep} strokeWidth={2.2} />
      <Text variant="caption" style={styles.incText}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  inc: {flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.hairline},
  incText: {flex: 1, fontSize: 11, lineHeight: 15},
  flex: {flex: 1, minWidth: 0},
  faded: {opacity: 0.25},
  card: {padding: 18},
  head: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10},
  seg: {},
  none: {alignItems: 'center', gap: 6, paddingVertical: 22},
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
  qchip: {flex: 1, padding: 8, borderRadius: radii.sm, backgroundColor: colors.bgRaised, borderWidth: 1.5, borderColor: colors.hairline, gap: 3},
  qchipOn: {borderColor: colors.white, backgroundColor: colors.whiteA(0.07)},
  bar: {width: 14, height: 4, borderRadius: 2},
  qlabel: {fontFamily: fonts.bold, fontSize: 10, color: '#8E887F'},
  qamt: {fontFamily: fonts.extrabold, fontSize: 12, color: colors.textSoft},
  foot: {flexDirection: 'row', marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.hairline},
  footRight: {borderLeftWidth: 1, borderLeftColor: colors.hairline, paddingLeft: 14},
  footVal: {fontFamily: fonts.extrabold, fontSize: 17, color: colors.white, marginTop: 4},
  footSub: {fontSize: 10.5, marginTop: 2},
});

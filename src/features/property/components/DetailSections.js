// The blocks of the property detail sheet (board "B · 13", `.pd` overlay).
// Each one renders nothing when the backend has no data for it.
import React, {useEffect, useMemo, useState} from 'react';
import {Image, Linking, StyleSheet, View} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  Keyframe,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, {Circle, Defs, Line, LinearGradient as SvgGradient, Path, Rect, Stop, SvgUri} from 'react-native-svg';
import {E, Icon, Nudge, PressScale, Reveal, Text, colors, fonts, ls, radii, useLoop, kf} from '@ui';
import {AreaIcon, TypeIcon} from './ListingCard';
import {breakdown, shortText, stepsProgress} from '../logic';

const APath = Animated.createAnimatedComponent(Path);
const GREEN = colors.positiveBright;

export function SectionTitle({children, right}) {
  return (
    <View style={styles.stRow}>
      <Text style={styles.st} accessibilityRole="header">
        {children}
      </Text>
      {right}
    </View>
  );
}

/** Location + "Open in maps" + the map thumbnail. */
export function LocationRow({d}) {
  if (!d.location) {
    return null;
  }
  const open = () => {
    const url = d.mapLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.location)}`;
    Linking.openURL(url).catch(() => {});
  };
  return (
    <View style={styles.locRow}>
      <View style={styles.flex}>
        <Text variant="label">Location</Text>
        <Text style={styles.locText}>{d.location}</Text>
        <PressScale to={0.96} onPress={open} accessibilityRole="link" style={styles.link}>
          <Text style={styles.linkText}>Open in maps </Text>
          <Nudge style={styles.linkText} />
        </PressScale>
      </View>
      <PressScale to={0.96} onPress={open} accessibilityRole="imagebutton" accessibilityLabel="Open in maps" style={styles.map}>
        {d.mapImage ? (
          <Image source={{uri: d.mapImage}} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.mapBlank]}>
            <Icon name="pin" size={26} color={colors.ink} />
          </View>
        )}
      </PressScale>
    </View>
  );
}

export function Description({text}) {
  const [more, setMore] = useState(false);
  if (!text) {
    return null;
  }
  const short = shortText(text, 150);
  return (
    <View style={styles.psec}>
      <SectionTitle>Description</SectionTitle>
      <Text style={styles.desc}>
        {more || !short.cut ? text : short.text}
        {short.cut ? (
          <Text style={styles.more} onPress={() => setMore(m => !m)} accessibilityRole="button">
            {more ? '  Show less' : '  Read more'}
          </Text>
        ) : null}
      </Text>
    </View>
  );
}

function PulseDot() {
  const p = useLoop(1800);
  const ring = useAnimatedStyle(() => ({opacity: 0.6 * (1 - p.value), transform: [{scale: 1 + p.value * 1.8}]}));
  return (
    <View style={styles.dotWrap}>
      <Animated.View style={[styles.dotRing, ring]} />
      <View style={styles.dot} />
    </View>
  );
}

/** `.step` row: done (check), current (pulsing dot), upcoming. */
export function PropertyStatus({d}) {
  const reduced = useReducedMotion();
  const grow = useSharedValue(reduced ? 1 : 0);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!reduced) {
      grow.value = withDelay(300, withTiming(1, {duration: 1200, easing: E.out}));
    }
  }, [grow, reduced]);
  const progress = stepsProgress(d.steps);
  const line = useAnimatedStyle(() => ({width: w * 0.8 * progress * grow.value}));
  if (!d.steps.length) {
    return null;
  }
  return (
    <View style={styles.psec}>
      <SectionTitle right={d.status != null ? <Text style={styles.tval}>{d.status}%</Text> : null}>Property status</SectionTitle>
      <View style={styles.steps} onLayout={e => setW(e.nativeEvent.layout.width)}>
        <View style={styles.sline}>
          <Animated.View style={[styles.slineFill, line]} />
        </View>
        {d.steps.map(s => (
          <View key={s.label} style={styles.step} accessibilityLabel={`${s.label}${s.done ? ', done' : s.current ? ', current' : ''}`}>
            <View style={[styles.sn, s.done && styles.snDone, s.current && styles.snCur]}>
              {s.done ? <Icon name="check" size={13} color={colors.onInk} strokeWidth={3} /> : null}
              {s.current ? <PulseDot /> : null}
            </View>
            <Text style={[styles.stepText, s.done && styles.stepDone, s.current && styles.stepCur]} numberOfLines={3}>
              {s.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function FracsIcon({color = colors.ink}) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Rect x={4} y={4} width={7} height={7} rx={1.5} stroke={color} strokeWidth={1.8} />
      <Rect x={13} y={4} width={7} height={7} rx={1.5} stroke={color} strokeWidth={1.8} />
      <Rect x={4} y={13} width={7} height={7} rx={1.5} stroke={color} strokeWidth={1.8} />
      <Rect x={13} y={13} width={7} height={7} rx={1.5} stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

/** `.spec`: Area | Type | Fracs. */
export function SpecRow({d}) {
  const cells = [
    d.area && {k: 'Area', v: d.area, icon: <AreaIcon size={16} color={colors.ink} />},
    d.type && {k: 'Type', v: d.type, icon: <TypeIcon size={16} color={colors.ink} />},
    d.totalFracs > 0 && {k: d.unit === 'villas' ? 'Villas' : 'Fracs', v: String(d.totalFracs), icon: <FracsIcon />},
  ].filter(Boolean);
  if (!cells.length) {
    return null;
  }
  return (
    <View style={[styles.psec]}>
      <View style={styles.spec}>
        {cells.map((c, i) => (
          <View key={c.k} style={[styles.specCell, i > 0 && styles.specSep]}>
            <View style={styles.sic}>{c.icon}</View>
            <Text style={styles.sk}>{c.k}</Text>
            <Text style={styles.sv}>{c.v}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// `.flip`: values pop in when the currency changes.
const flip = new Keyframe({
  0: {opacity: 0, transform: [{translateY: 8}, {scale: 0.96}]},
  100: {opacity: 1, transform: [{translateY: 0}, {scale: 1}], easing: Easing.bezierFn(0.34, 1.56, 0.64, 1)},
}).duration(450);

const CURRENCIES = [
  {key: 'INR', label: '₹ INR'},
  {key: 'USD', label: '$ USD'},
];

/** `.cur2`: compact INR / USD pill toggle. */
function CurrencyToggle({value, onChange}) {
  return (
    <View style={styles.cur2} accessibilityRole="radiogroup" accessibilityLabel="Currency">
      {CURRENCIES.map(c => {
        const on = c.key === value;
        return (
          <PressScale key={c.key} to={0.94} onPress={() => onChange(c.key)} accessibilityRole="radio" accessibilityState={{selected: on}} style={[styles.curBtn, on && styles.curOn]}>
            <Text style={[styles.curText, on && styles.curTextOn]}>{c.label}</Text>
          </PressScale>
        );
      })}
    </View>
  );
}

/** `.ib2`: total value, 1 frac, booking amount (and SPV when sent), INR ⇄ USD. */
export function Breakdown({d, currency, onCurrency, rates, ratesStale}) {
  const to = currency === 'USD' && rates ? 'USD' : 'INR';
  const m = useMemo(() => breakdown(d, to, rates || {}), [d, to, rates]);
  if (!m.total && !m.frac && !m.booking && !m.spv) {
    return null;
  }
  const share = d.totalFracs > 0 ? `1/${d.totalFracs} ownership` : '';
  return (
    <View style={styles.psec}>
      <SectionTitle right={<CurrencyToggle value={currency} onChange={onCurrency} />}>Investment breakdown</SectionTitle>
      <View style={styles.ib2}>
        {m.total ? (
          <>
            <Text variant="label">Total property value</Text>
            <Animated.Text key={`t${to}`} entering={flip} style={styles.ibv} numberOfLines={1}>
              {m.total}
            </Animated.Text>
          </>
        ) : null}
        <View style={[styles.ibrow, !m.total && styles.ibrowTop]}>
          {m.frac ? (
            <View style={styles.ibt}>
              <Text variant="label">1 {d.unit === 'villas' ? 'villa' : 'frac'}</Text>
              <Animated.Text key={`f${to}`} entering={flip} style={styles.ibb} numberOfLines={1}>
                {m.frac}
              </Animated.Text>
              {share ? <Text style={styles.ibs}>{share}</Text> : null}
            </View>
          ) : null}
          {m.booking ? (
            <View style={[styles.ibt, styles.ibbk]}>
              <Text variant="label" style={styles.onInkSoft}>
                Reserve with
              </Text>
              <Animated.Text key={`b${to}`} entering={flip} style={[styles.ibb, styles.onInk]} numberOfLines={1}>
                {m.booking}
              </Animated.Text>
              <Text style={[styles.ibs, styles.onInkSoft]}>booking amount</Text>
            </View>
          ) : null}
        </View>
        {m.spv ? (
          <View style={styles.spvRow}>
            <Text variant="label">SPV value</Text>
            <Animated.Text key={`s${to}`} entering={flip} style={styles.spv}>
              {m.spv}
            </Animated.Text>
          </View>
        ) : null}
        {to === 'USD' && ratesStale ? <Text style={[styles.ibs, styles.staleNote]}>Exchange rate may be out of date.</Text> : null}
      </View>
    </View>
  );
}

/** `.avx`: fracs left, share owned, "Filling fast" from 70% owned (the board's rule). */
export function Availability({d}) {
  const reduced = useReducedMotion();
  const grow = useSharedValue(reduced ? 1 : 0);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!reduced) {
      grow.value = withDelay(200, withTiming(1, {duration: 1300, easing: E.out}));
    }
  }, [grow, reduced]);
  const pct = d.soldPct ?? 0;
  const bar = useAnimatedStyle(() => ({width: (w * pct * grow.value) / 100}));
  if (!d.showAvailability) {
    return null;
  }
  const hot = pct >= 70 && d.left > 0;
  return (
    <View style={styles.psec}>
      <View style={styles.avx}>
        <View style={styles.avTop}>
          <Text style={styles.avbig}>{d.left}</Text>
          <View style={styles.flex}>
            <Text style={styles.avTitle}>
              {d.unit} left of {d.totalFracs}
            </Text>
          </View>
          {hot ? (
            <View style={styles.ffast}>
              <View style={styles.ffDot} />
              <Text style={styles.ffText}>Filling fast</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.avbar} onLayout={e => setW(e.nativeEvent.layout.width)}>
          <Animated.View style={[styles.avfill, bar]} />
        </View>
        <Text style={styles.avFoot}>{pct}% owned</Text>
      </View>
    </View>
  );
}

/** The yield card's line drawing in (`.advln`, 160 units long). */
function YieldLine() {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) {
      p.value = withDelay(300, withTiming(1, {duration: 1600, easing: E.out}));
    }
  }, [p, reduced]);
  const props = useAnimatedProps(() => ({strokeDashoffset: 170 * (1 - p.value)}));
  return (
    <Svg width={110} height={56} viewBox="0 0 110 56">
      <Defs>
        <SvgGradient id="yl" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={GREEN} stopOpacity={0.2} />
          <Stop offset="1" stopColor={GREEN} stopOpacity={1} />
        </SvgGradient>
      </Defs>
      <APath d="M4 50 C 30 46, 40 34, 58 30 S 90 12, 106 6" stroke="url(#yl)" strokeWidth={3} strokeLinecap="round" fill="none" strokeDasharray={170} animatedProps={props} />
      <Circle cx={106} cy={6} r={4} fill={GREEN} />
    </Svg>
  );
}

/** "Why co-own here": the yield (investmentDetails.broi) and the Benefits tiles. */
export function WhyCoOwn({d}) {
  if (!d.yield && !d.benefits.length) {
    return null;
  }
  return (
    <View style={styles.psec}>
      <SectionTitle>Why co-own here</SectionTitle>
      {d.yield ? (
        <Reveal dy={20}>
          <View style={styles.advf}>
            <View style={styles.advTop}>
              <View>
                <Text variant="label" style={{color: GREEN}}>
                  {[d.yield.tenure, d.yield.label].filter(Boolean).join(' ')}
                </Text>
                <Text style={styles.advbig}>
                  {d.yield.pct}
                  <Text style={styles.advPct}>%</Text>
                </Text>
              </View>
              <YieldLine />
            </View>
            {d.yield.note ? <Text style={styles.advNote}>{d.yield.note}</Text> : null}
          </View>
        </Reveal>
      ) : null}
      {d.benefits.length ? (
        <View style={[styles.advg, d.yield && styles.advgGap]}>
          {d.benefits.map(b => (
            <Reveal key={b.title} dy={20} style={styles.advCell}>
              <View style={styles.advt}>
                <View style={styles.aic}>{b.icon ? <Image source={{uri: b.icon}} style={styles.aicImg} resizeMode="contain" /> : <Icon name="sparkle" size={18} color={colors.ink} />}</View>
                <Text style={styles.advtTitle}>{b.title}</Text>
                {b.desc ? <Text style={styles.advtDesc}>{b.desc}</Text> : null}
              </View>
            </Reveal>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Amenity({a, i}) {
  return (
    <Animated.View entering={FadeIn.delay(i * 40).duration(400)} style={styles.amy}>
      {a.svg ? (
        <SvgUri uri={a.icon} width={26} height={26} color={colors.textSoft} />
      ) : a.icon ? (
        <Image source={{uri: a.icon}} style={styles.amImg} resizeMode="contain" />
      ) : (
        <Icon name="sparkle" size={22} color={colors.textSoft} />
      )}
      <Text style={styles.amText} numberOfLines={2}>
        {a.name}
      </Text>
    </Animated.View>
  );
}

/** `.amg2`: four a row, the rest behind "View all N amenities". */
export function Amenities({d}) {
  const [open, setOpen] = useState(false);
  const list = d.amenities;
  if (!list.length) {
    return null;
  }
  const shown = open ? list : list.slice(0, 4);
  const rows = [];
  for (let i = 0; i < shown.length; i += 4) {
    rows.push(shown.slice(i, i + 4));
  }
  return (
    <View style={styles.psec}>
      <SectionTitle right={<Text style={styles.muted}>{list.length} included</Text>}>Signature amenities</SectionTitle>
      <View style={styles.amGrid}>
        {rows.map((r, ri) => (
          <View key={ri} style={styles.amRow}>
            {r.map((a, i) => (
              <Amenity key={a.name} a={a} i={i} />
            ))}
            {r.length < 4 ? Array.from({length: 4 - r.length}, (_, k) => <View key={`f${k}`} style={styles.amFill} />) : null}
          </View>
        ))}
      </View>
      {list.length > 4 ? (
        <PressScale to={0.97} onPress={() => setOpen(o => !o)} accessibilityRole="button" accessibilityState={{expanded: open}} style={styles.ammore}>
          <Text style={styles.ammoreText}>{open ? 'Show less' : `View all ${list.length} amenities`}</Text>
          <View style={open ? styles.up : null}>
            <Icon name="chevronDown" size={14} color={colors.ink} />
          </View>
        </PressScale>
      ) : null}
    </View>
  );
}

/** investmentDetails (payment plan, appreciation, exit, possession), as the old screen showed. */
export function PlanDetails({d}) {
  if (!d.plan.length) {
    return null;
  }
  return (
    <View style={styles.psec}>
      <SectionTitle>Investment plan</SectionTitle>
      <View style={styles.planCard}>
        {d.plan.map((r, i) => (
          <View key={`${r.label}${i}`} style={[styles.planRow, i > 0 && styles.planSep]}>
            <View style={styles.flex}>
              <Text variant="label">{r.label}</Text>
              {r.note ? <Text style={styles.planNote}>{r.note}</Text> : null}
            </View>
            <Text style={styles.planValue}>{r.value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function HomeDot() {
  const p = useLoop(2000);
  const ring = useAnimatedStyle(() => ({opacity: kf(p.value, [[0, 0.45], [1, 0]]), transform: [{scale: 1 + p.value * 0.66}]}));
  return (
    <View style={styles.rdotWrap}>
      <Animated.View style={[styles.rring, ring]} />
      <View style={[styles.rdot, styles.rdotHome]}>
        <Icon name="pin" size={16} color={colors.onInk} />
      </View>
    </View>
  );
}

/** `.route`: the property, then each nearby place with its distance. */
export function Highlights({d}) {
  const [lineH, setLineH] = useState(0);
  if (!d.highlights.length) {
    return null;
  }
  return (
    <View style={styles.psec}>
      <SectionTitle right={<Text style={styles.muted}>From the property</Text>}>Location highlights</SectionTitle>
      <View style={styles.route} onLayout={e => setLineH(e.nativeEvent.layout.height)}>
        {lineH > 48 ? (
          <Svg width={4} height={lineH - 48} style={styles.routeLine}>
            <Line x1={2} y1={0} x2={2} y2={lineH - 48} stroke="rgba(245,245,247,0.25)" strokeWidth={2} strokeDasharray="5 4" />
          </Svg>
        ) : null}
        <View style={styles.rstop}>
          <HomeDot />
          <View style={styles.flex}>
            <Text style={styles.rname}>{d.name}</Text>
            {d.location ? <Text style={styles.rsub}>{d.location}</Text> : null}
          </View>
        </View>
        {d.highlights.map(h => (
          <Reveal key={h.name} dy={16}>
            <View style={styles.rstop}>
              <View style={styles.rdot}>{h.image ? <Image source={{uri: h.image}} style={styles.rimg} /> : <Icon name="pin" size={14} color={colors.ink} />}</View>
              <View style={styles.flex}>
                {h.kind ? <Text style={styles.rkind}>{h.kind}</Text> : null}
                <Text style={styles.rname}>{h.name}</Text>
              </View>
              {h.dist || h.time ? (
                <View style={styles.rdist}>
                  <Text style={styles.rdistText}>{[h.dist, h.time].filter(Boolean).join(' · ')}</Text>
                </View>
              ) : null}
            </View>
          </Reveal>
        ))}
      </View>
    </View>
  );
}

export function Reviews({d}) {
  if (!d.reviews.length) {
    return null;
  }
  return (
    <View style={styles.psec}>
      <SectionTitle>Reviews</SectionTitle>
      <View style={styles.reviews}>
        {d.reviews.slice(0, 5).map((r, i) => (
          <View key={`${r.name}${i}`} style={styles.review}>
            {r.rating ? <Text style={styles.stars}>{'★'.repeat(Math.min(5, r.rating))}</Text> : null}
            <Text style={styles.reviewText}>{r.text}</Text>
            {r.name ? <Text style={styles.reviewName}>{r.name}</Text> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  psec: {paddingTop: 28},
  stRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12},
  st: {fontFamily: fonts.bold, fontSize: 17, color: colors.textStrong, flexShrink: 1},
  muted: {fontFamily: fonts.regular, fontSize: 11.5, color: colors.label},
  tval: {fontFamily: fonts.extrabold, fontSize: 20, letterSpacing: ls(-0.01, 20), color: colors.white, includeFontPadding: false},
  locRow: {flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)'},
  locText: {fontFamily: fonts.bold, fontSize: 14, color: colors.text, marginTop: 4},
  link: {flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 32},
  linkText: {fontFamily: fonts.semibold, fontSize: 12, color: colors.periwinkle},
  map: {width: 132, height: 84, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.whiteA(0.1), backgroundColor: colors.glassMid},
  mapBlank: {alignItems: 'center', justifyContent: 'center'},
  desc: {fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 21.6, color: colors.navText},
  more: {fontFamily: fonts.bold, color: colors.ink},
  steps: {flexDirection: 'row'},
  sline: {position: 'absolute', left: '10%', right: '10%', top: 12, height: 2, backgroundColor: colors.whiteA(0.1)},
  slineFill: {height: 2, backgroundColor: colors.ink},
  step: {flex: 1, alignItems: 'center', gap: 8},
  sn: {width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.glassMid, borderWidth: 1.5, borderColor: colors.whiteA(0.18)},
  snDone: {backgroundColor: colors.ink, borderColor: colors.ink},
  snCur: {borderColor: colors.ink},
  dotWrap: {width: 9, height: 9, alignItems: 'center', justifyContent: 'center'},
  dot: {width: 9, height: 9, borderRadius: 5, backgroundColor: colors.ink},
  dotRing: {position: 'absolute', width: 9, height: 9, borderRadius: 5, backgroundColor: colors.ink},
  stepText: {width: 66, fontFamily: fonts.semibold, fontSize: 9.5, lineHeight: 12, color: '#8D877E', textAlign: 'center'},
  stepDone: {color: colors.navText},
  stepCur: {color: colors.white},
  cur2: {flexDirection: 'row', padding: 3, borderRadius: radii.pill, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: colors.borderSoft},
  curBtn: {height: 28, paddingHorizontal: 10, borderRadius: radii.pill, justifyContent: 'center'},
  curOn: {backgroundColor: colors.ink},
  curText: {fontFamily: fonts.bold, fontSize: 11, color: colors.label},
  curTextOn: {color: colors.onInk},
  spec: {flexDirection: 'row', borderRadius: 20, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)'},
  specCell: {flex: 1, alignItems: 'flex-start', gap: 4, padding: 14},
  specSep: {borderLeftWidth: 1, borderLeftColor: colors.hairline},
  sic: {width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245,245,247,0.08)', marginBottom: 4},
  sk: {fontFamily: fonts.semibold, fontSize: 10.5, letterSpacing: ls(0.06, 10.5), color: '#8E8E93', textTransform: 'uppercase'},
  sv: {fontFamily: fonts.bold, fontSize: 14, lineHeight: 17.5, color: colors.white},
  ib2: {padding: 18, borderRadius: radii.lg, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: colors.borderSoft, overflow: 'hidden'},
  ibv: {fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 36, letterSpacing: ls(-0.02, 30), color: colors.white, marginTop: 4, includeFontPadding: false},
  ibrow: {flexDirection: 'row', gap: 10, marginTop: 16},
  ibrowTop: {marginTop: 0},
  ibt: {flex: 1, gap: 3, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: colors.bgRaised, borderWidth: 1, borderColor: colors.hairline},
  ibbk: {backgroundColor: colors.ink, borderColor: colors.ink},
  ibb: {fontFamily: fonts.extrabold, fontSize: 17, lineHeight: 22, color: colors.white, includeFontPadding: false},
  ibs: {fontFamily: fonts.regular, fontSize: 10.5, color: colors.label},
  onInk: {color: colors.onInk},
  onInkSoft: {color: 'rgba(17,17,19,0.7)'},
  spvRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.hairline},
  spv: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  avx: {paddingVertical: 14, paddingHorizontal: 16, borderRadius: 20, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: colors.borderSoft},
  avTop: {flexDirection: 'row', alignItems: 'center', gap: 12},
  avbig: {fontFamily: fonts.extrabold, fontSize: 38, lineHeight: 42, letterSpacing: ls(-0.03, 38), color: colors.white, includeFontPadding: false},
  avTitle: {fontFamily: fonts.bold, fontSize: 14.5, color: colors.white},
  ffast: {flexDirection: 'row', alignItems: 'center', gap: 6, height: 24, paddingHorizontal: 9, borderRadius: radii.pill, backgroundColor: 'rgba(255,120,110,0.14)'},
  ffDot: {width: 6, height: 6, borderRadius: 3, backgroundColor: '#FF7A6E'},
  ffText: {fontFamily: fonts.extrabold, fontSize: 10, color: colors.negative},
  avbar: {height: 8, borderRadius: 4, backgroundColor: colors.whiteA(0.08), marginTop: 12, overflow: 'hidden'},
  avfill: {height: 8, borderRadius: 4, backgroundColor: colors.ink},
  avFoot: {fontFamily: fonts.regular, fontSize: 10.5, color: '#8E8E93', marginTop: 6},
  advf: {padding: 18, borderRadius: radii.lg, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: 'rgba(110,231,160,0.2)'},
  advTop: {flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12},
  advbig: {fontFamily: fonts.extrabold, fontSize: 46, lineHeight: 50, letterSpacing: ls(-0.03, 46), color: colors.white, marginTop: 4, includeFontPadding: false},
  advPct: {fontSize: 24, color: GREEN},
  advNote: {fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18.75, color: colors.label, marginTop: 8},
  advg: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10},
  advgGap: {marginTop: 10},
  advCell: {width: '48.5%'},
  advt: {flex: 1, gap: 6, padding: 14, borderRadius: 20, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)'},
  aic: {width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245,245,247,0.92)'},
  aicImg: {width: 22, height: 22},
  advtTitle: {fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 17.5, color: colors.white, marginTop: 4},
  advtDesc: {fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16.7, color: colors.label},
  amGrid: {gap: 8},
  amRow: {flexDirection: 'row', gap: 8},
  amy: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, paddingHorizontal: 4, borderRadius: 18, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)'},
  amFill: {flex: 1},
  amImg: {width: 26, height: 26, tintColor: colors.textSoft},
  amText: {fontFamily: fonts.bold, fontSize: 11, lineHeight: 13.75, color: colors.textSoft, textAlign: 'center'},
  ammore: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40, marginTop: 10, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(245,245,247,0.3)'},
  ammoreText: {fontFamily: fonts.bold, fontSize: 12.5, color: colors.ink},
  up: {transform: [{rotate: '180deg'}]},
  planCard: {borderRadius: 20, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: colors.borderSoft},
  planRow: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16},
  planSep: {borderTopWidth: 1, borderTopColor: colors.hairline},
  planNote: {fontFamily: fonts.regular, fontSize: 11.5, color: colors.label, marginTop: 3},
  planValue: {fontFamily: fonts.extrabold, fontSize: 14, color: colors.white, maxWidth: '50%', textAlign: 'right'},
  route: {paddingVertical: 4},
  routeLine: {position: 'absolute', left: 16, top: 24},
  rstop: {flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10},
  rdotWrap: {width: 36, height: 36, alignItems: 'center', justifyContent: 'center'},
  rring: {position: 'absolute', width: 36, height: 36, borderRadius: 18, backgroundColor: colors.ink},
  rdot: {width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: colors.glassMid, borderWidth: 1, borderColor: colors.whiteA(0.12)},
  rdotHome: {backgroundColor: colors.ink, borderColor: colors.ink},
  rimg: {width: 36, height: 36},
  rkind: {fontFamily: fonts.semibold, fontSize: 10, letterSpacing: ls(0.08, 10), color: colors.label, textTransform: 'uppercase', marginBottom: 2},
  staleNote: {marginTop: 10},
  rname: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  rsub: {fontFamily: fonts.regular, fontSize: 11.5, color: colors.label, marginTop: 2},
  rdist: {height: 28, paddingHorizontal: 10, justifyContent: 'center', borderRadius: radii.pill, backgroundColor: 'rgba(245,245,247,0.08)', borderWidth: 1, borderColor: 'rgba(245,245,247,0.22)'},
  rdistText: {fontFamily: fonts.bold, fontSize: 11.5, color: colors.ink},
  reviews: {gap: 10},
  review: {padding: 14, borderRadius: 18, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: colors.borderSoft},
  stars: {color: '#F2B85C', fontSize: 12, marginBottom: 6},
  reviewText: {fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 19, color: colors.textSoft},
  reviewName: {fontFamily: fonts.bold, fontSize: 12, color: colors.white, marginTop: 8},
});

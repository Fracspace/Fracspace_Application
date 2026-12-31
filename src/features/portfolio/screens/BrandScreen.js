// "My portfolio" for one portfolio card (BrandV2B board): Dreamscape / Fracspace
// tabs, what is invested and earned there, earnings by property, and the
// properties themselves. Opened from a card on the Portfolio tab.
import React, {useMemo, useState} from 'react';
import {FlatList, Pressable, StyleSheet, View} from 'react-native';
import Animated, {FadeIn, FadeInDown} from 'react-native-reanimated';
import Svg, {Circle, Defs, Ellipse, RadialGradient, Stop} from 'react-native-svg';
import {useNavigation} from '@react-navigation/native';
import {GlassCard, Header, Screen, SegmentedTabs, Text, colors, fonts, spacing} from '@ui';
import {useSession} from '@hooks/useSession';
import {inr} from '@utils/money';
import {BRAND_KICKER, brandView, ek, holdingsOf} from '../logic';
import {usePortfolio} from '../hooks';
import {HoldingCard} from '../components/Cards';

const SLICE_COLORS = ['#9FB4FF', '#E8E8EC', '#6B7BC4', '#C3CBF2', '#8A8A92'];
// Properties they've left: greys, so they don't compete with what they hold; shared payouts: the darkest.
const PAST_COLORS = ['#6A6A72', '#55555D', '#45454D', '#3A3A42'];
const SHARED_COLOR = '#303037';
const GROUP_TITLE = {own: 'Properties you own', past: "Properties you've left", shared: 'Shared payouts'};

const colorsFor = slices => {
  let o = 0;
  let p = 0;
  return slices.map(s => (s.group === 'shared' ? SHARED_COLOR : s.group === 'past' ? PAST_COLORS[p++ % PAST_COLORS.length] : SLICE_COLORS[o++ % SLICE_COLORS.length]));
};
const R = 54;
const C = 2 * Math.PI * R;

function TopGlow() {
  return (
    <Svg width="100%" height={300} style={styles.glow} pointerEvents="none">
      <Defs>
        <RadialGradient id="bg" cx="80%" cy="0%" rx="90%" ry="70%">
          <Stop offset="0" stopColor="rgb(159,180,255)" stopOpacity={0.15} />
          <Stop offset="0.45" stopColor="rgb(159,180,255)" stopOpacity={0.04} />
          <Stop offset="0.75" stopColor="rgb(159,180,255)" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx="80%" cy={0} rx="90%" ry={210} fill="url(#bg)" />
    </Svg>
  );
}

const joinNames = names => {
  const n = (names || []).join(', ');
  return n || 'several properties';
};

/** A property they hold that hasn't paid yet: listed so the property count adds up. */
function UnpaidRow({name}) {
  return (
    <View style={[styles.lg, styles.lgLine]}>
      <View style={[styles.lgDot, styles.lgDotEmpty]} />
      <Text style={styles.lgName} numberOfLines={1}>
        {name}
      </Text>
      <Text style={styles.tag}>No payout yet</Text>
    </View>
  );
}

/** `.pie`: earnings by property, a donut and its legend; tap one to see its share. */
function EarningsByProperty({view}) {
  const [sel, setSel] = useState(-1);
  const {slices, sliceTotal, groups, unpaid} = view;
  const cols = colorsFor(slices);
  const grouped = groups.past != null || groups.shared != null;
  let acc = 0;
  const arcs = slices.map((s, k) => {
    const len = Math.max(s.share * C - 3, 1);
    const a = {len, off: -acc, col: cols[k]};
    acc += s.share * C;
    return a;
  });
  const cur = sel >= 0 ? slices[sel] : null;
  const pick = k => setSel(s => (s === k ? -1 : k));
  return (
    <Animated.View entering={FadeIn.duration(500)} style={styles.pie}>
      <View style={styles.dwrap}>
        <Svg width={190} height={190} viewBox="0 0 140 140">
          <Circle cx={70} cy={70} r={R} fill="none" stroke={colors.whiteA(0.05)} strokeWidth={16} />
          {arcs.map((a, k) => (
            <Circle
              key={slices[k].id}
              cx={70}
              cy={70}
              r={R}
              fill="none"
              stroke={a.col}
              strokeWidth={16}
              strokeDasharray={`${a.len} ${C - a.len}`}
              strokeDashoffset={a.off}
              opacity={sel < 0 || sel === k ? 1 : 0.28}
              transform="rotate(-90 70 70)"
              onPress={() => pick(k)}
            />
          ))}
        </Svg>
        <View style={styles.dc} pointerEvents="none">
          <Text style={styles.dcLabel} numberOfLines={2}>
            {cur ? cur.name : 'Total earnings'}
          </Text>
          <Text style={styles.dcVal}>{ek(cur ? cur.amount : sliceTotal)}</Text>
          <Text style={styles.dcSub}>
            {cur ? `${Math.round(cur.share * 100)}% of earnings` : grouped ? 'Including earlier properties' : `${slices.length} earning ${slices.length === 1 ? 'property' : 'properties'}`}
          </Text>
        </View>
      </View>
      <View style={styles.leg}>
        {slices.map((s, k) => {
          const head = grouped && s.group !== 'shared' && (k === 0 || slices[k - 1].group !== s.group);
          const ownEnd = s.group === 'own' && slices[k + 1]?.group !== 'own';
          return (
            <View key={s.id}>
              {head ? (
                <View style={[styles.gh, k > 0 && styles.ghGap]}>
                  <Text style={styles.ghTitle}>{GROUP_TITLE[s.group]}</Text>
                  <Text style={styles.ghVal}>{inr(groups[s.group])}</Text>
                </View>
              ) : null}
              <Pressable onPress={() => pick(k)} style={[styles.lg, !head && k > 0 && styles.lgLine, s.group === 'shared' && styles.ghGap, sel === k && styles.lgOn]} accessibilityRole="button" accessibilityLabel={`${s.name}${s.tag ? `, ${s.tag}` : ''}, ${inr(s.amount)}`}>
                <View style={[styles.lgDot, {backgroundColor: arcs[k].col}]} />
                <View style={styles.lgMid}>
                  <Text style={[styles.lgName, s.group === 'shared' && styles.lgNameBold]} numberOfLines={1}>
                    {s.name}
                  </Text>
                  {s.tag ? <Text style={styles.lgTag}>{s.tag}</Text> : null}
                </View>
                <Text style={styles.lgVal}>{inr(s.amount)}</Text>
                <Text style={styles.lgPct}>{Math.round(s.share * 100)}%</Text>
              </Pressable>
              {s.group === 'shared' ? <Text style={styles.gnote}>Paid together for {joinNames(s.names)}, before payouts were recorded per property.</Text> : null}
              {ownEnd && grouped ? unpaid.map(u => <UnpaidRow key={u.id} name={u.name} />) : null}
            </View>
          );
        })}
        {!grouped ? unpaid.map(u => <UnpaidRow key={u.id} name={u.name} />) : null}
      </View>
    </Animated.View>
  );
}

/** Brand portfolio (route `Brand`, params {segment}). */
export function BrandScreen({route}) {
  const nav = useNavigation();
  const {ownedProperties} = useSession();
  const portfolio = usePortfolio();
  const cards = useMemo(() => portfolio?.segments || [], [portfolio]);
  const holdings = useMemo(() => holdingsOf(ownedProperties, portfolio), [ownedProperties, portfolio]);
  const [key, setKey] = useState(route?.params?.segment || null);
  const card = cards.find(c => c.key === key) || cards[0] || null;
  const view = useMemo(() => (card ? brandView(card, holdings, portfolio) : null), [card, holdings, portfolio]);

  return (
    <Screen scroll withTabBar={false} header={<Header back title="My portfolio" />}>
      <TopGlow />
      {cards.length > 1 ? (
        <View style={styles.tabs}>
          <SegmentedTabs options={cards.map(c => ({key: c.key, label: c.name}))} value={card?.key} onChange={setKey} />
        </View>
      ) : null}

      {card && view ? (
        <View key={card.key}>
          <Animated.View entering={FadeInDown.duration(500)} style={styles.pad}>
            <GlassCard radius={26} style={styles.sum}>
              <Svg width={200} height={200} style={styles.sumGlow} pointerEvents="none">
                <Defs>
                  <RadialGradient id="sg" cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor="rgb(159,180,255)" stopOpacity={0.22} />
                    <Stop offset="0.7" stopColor="rgb(159,180,255)" stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Circle cx={100} cy={100} r={100} fill="url(#sg)" />
              </Svg>
              {BRAND_KICKER[card.key] ? <Text variant="kicker">{BRAND_KICKER[card.key]}</Text> : null}
              <Text style={styles.big}>{view.invested != null ? inr(view.invested) : '—'}</Text>
              <Text style={styles.bigSub}>Total invested in {card.name}</Text>
              <View style={styles.mini}>
                <View style={styles.miniCell}>
                  <Text style={[styles.miniVal, view.earned != null && styles.up]}>{view.earned != null ? inr(view.earned) : '—'}</Text>
                  <Text style={styles.miniLbl}>Total earnings</Text>
                </View>
                <View style={styles.miniCell}>
                  <Text style={styles.miniVal}>{String(view.properties)}</Text>
                  <Text style={styles.miniLbl}>{view.properties === 1 ? 'Property' : 'Properties'}</Text>
                </View>
                <View style={styles.miniCell}>
                  <Text style={styles.miniVal}>{view.fracs != null ? String(view.fracs) : '—'}</Text>
                  <Text style={styles.miniLbl}>Fracs owned</Text>
                </View>
              </View>
            </GlassCard>
          </Animated.View>

          {/* Only with the card's total: a figure the backend marks incomplete hides both. */}
          {view.slices.length && view.earned != null ? (
            <>
              <View style={styles.sh}>
                <Text style={styles.shTitle}>Earnings by property</Text>
                <Text variant="caption">Tap to explore</Text>
              </View>
              <View style={styles.pad}>
                <EarningsByProperty view={view} />
              </View>
            </>
          ) : null}

          <View style={styles.sh}>
            <Text style={styles.shTitle}>Invested properties</Text>
            {view.holdings.length > 1 ? <Text variant="caption">Swipe →</Text> : null}
          </View>
          <FlatList
            horizontal
            data={view.holdings}
            keyExtractor={h => String(h.id)}
            renderItem={({item}) => <HoldingCard h={item} onPress={() => nav.navigate('Dashboard', {ownedProDetails: item.raw})} />}
            contentContainerStyle={styles.rail}
            showsHorizontalScrollIndicator={false}
            snapToInterval={222}
            decelerationRate="fast"
          />
          <Text style={styles.note}>
            {view.groups.past != null || view.groups.shared != null
              ? 'Total earnings is every rental payout credited to your wallet, including properties you’ve since left or transferred.'
              : 'Earnings are rental payouts credited to your wallet to date.'}
          </Text>
        </View>
      ) : (
        <Text variant="small" color="muted" center style={styles.none}>
          Your portfolio isn’t available right now. Please try again in a moment.
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  glow: {position: 'absolute', top: 0, left: 0},
  tabs: {paddingHorizontal: spacing.gutter, paddingTop: 14},
  pad: {paddingHorizontal: spacing.gutter, paddingTop: 14},
  sum: {paddingVertical: 14, paddingHorizontal: 18, overflow: 'hidden'},
  sumGlow: {position: 'absolute', right: -60, top: -70},
  big: {fontFamily: fonts.extrabold, fontSize: 26, lineHeight: 30, letterSpacing: -0.78, color: colors.white, marginTop: 3},
  bigSub: {fontFamily: fonts.regular, fontSize: 12, color: colors.label},
  mini: {flexDirection: 'row', gap: 8, marginTop: 11, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.borderSoft},
  miniCell: {flex: 1, minWidth: 0},
  miniVal: {fontFamily: fonts.extrabold, fontSize: 14, color: colors.white, letterSpacing: -0.14},
  miniLbl: {fontFamily: fonts.regular, fontSize: 10.5, color: colors.label, marginTop: 2},
  up: {color: colors.positiveBright},
  sh: {flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: spacing.gutter, marginTop: 28},
  shTitle: {fontFamily: fonts.bold, fontSize: 19, letterSpacing: -0.19, color: colors.white},
  pie: {paddingVertical: 20, paddingHorizontal: 18, borderRadius: 26, backgroundColor: '#17171A', borderWidth: 1, borderColor: colors.borderSoft},
  dwrap: {width: 190, height: 190, alignSelf: 'center'},
  dc: {...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 38},
  dcLabel: {fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: 1.2, color: colors.label, textTransform: 'uppercase', textAlign: 'center', lineHeight: 13},
  dcVal: {fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: -0.44, color: colors.white, marginTop: 4},
  dcSub: {fontFamily: fonts.bold, fontSize: 11.5, color: '#C9D4FF', marginTop: 2, textAlign: 'center'},
  leg: {marginTop: 16},
  lg: {flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 12},
  lgLine: {borderTopWidth: 1, borderTopColor: colors.whiteA(0.05)},
  lgOn: {backgroundColor: colors.whiteA(0.06)},
  lgDot: {width: 10, height: 10, borderRadius: 3},
  lgMid: {flex: 1, minWidth: 0},
  lgNameBold: {fontFamily: fonts.bold, color: colors.white},
  lgTag: {fontFamily: fonts.regular, fontSize: 11, color: colors.label, marginTop: 1},
  lgDotEmpty: {borderWidth: 1, borderStyle: 'dashed', borderColor: '#6B6B73'},
  gh: {flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 8, paddingBottom: 4},
  ghGap: {marginTop: 14},
  ghTitle: {fontFamily: fonts.bold, fontSize: 13, color: colors.white},
  ghVal: {fontFamily: fonts.bold, fontSize: 12.5, color: colors.label},
  tag: {fontFamily: fonts.semibold, fontSize: 10.5, color: '#B8B8BE', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: colors.whiteA(0.08), overflow: 'hidden'},
  gnote: {paddingHorizontal: 8, paddingBottom: 4, fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.label},
  lgName: {flex: 1, minWidth: 0, fontFamily: fonts.semibold, fontSize: 13, color: colors.text},
  lgVal: {fontFamily: fonts.extrabold, fontSize: 13, color: colors.white},
  lgPct: {width: 40, textAlign: 'right', fontFamily: fonts.bold, fontSize: 11.5, color: colors.label},
  rail: {gap: 12, paddingHorizontal: spacing.gutter, paddingTop: 14, paddingBottom: 6},
  note: {marginTop: 18, paddingHorizontal: spacing.gutter, fontFamily: fonts.regular, fontSize: 11, lineHeight: 16, color: '#6B6B70'},
  none: {paddingTop: 60, paddingHorizontal: 32},
});

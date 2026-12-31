// "My portfolio" for one portfolio card (BrandV2B board): Dreamscape / Fracspace
// tabs, what is invested and earned there, and the properties themselves. Opened from a card on the Portfolio tab.
import React, {useMemo, useState} from 'react';
import {FlatList, StyleSheet, View} from 'react-native';
import Animated, {FadeInDown} from 'react-native-reanimated';
import Svg, {Circle, Defs, Ellipse, RadialGradient, Stop} from 'react-native-svg';
import {useNavigation} from '@react-navigation/native';
import {GlassCard, Header, Screen, SegmentedTabs, Text, colors, fonts, spacing} from '@ui';
import {useSession} from '@hooks/useSession';
import {inr} from '@utils/money';
import {BRAND_KICKER, brandView, holdingsOf} from '../logic';
import {usePortfolio} from '../hooks';
import {HoldingCard} from '../components/Cards';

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
  rail: {gap: 12, paddingHorizontal: spacing.gutter, paddingTop: 14, paddingBottom: 6},
  note: {marginTop: 18, paddingHorizontal: spacing.gutter, fontFamily: fonts.regular, fontSize: 11, lineHeight: 16, color: '#6B6B70'},
  none: {paddingTop: 60, paddingHorizontal: 32},
});

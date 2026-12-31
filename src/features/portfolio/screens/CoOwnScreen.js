import React, {useEffect, useMemo} from 'react';
import {FlatList, StyleSheet, View} from 'react-native';
import Animated, {FadeInDown} from 'react-native-reanimated';
import Svg, {Defs, Ellipse, RadialGradient, Stop} from 'react-native-svg';
import {useNavigation} from '@react-navigation/native';
import {useDispatch, useSelector} from 'react-redux';
import {Screen, SectionHeader, Text, colors, fonts, spacing} from '@ui';
import {fetchProperties} from '@legacy/index';
import {useSession} from '@hooks/useSession';
import {inr, inrOrText, inrShort} from '@utils/money';
import {bookableUnowned, brandCardsOf, earnedTotal, earningsSource, holdingsOf, onePerProperty} from '../logic';
import {usePortfolio} from '../hooks';
import {recipeFor, useStampRecipes} from '@features/passport';
import {BrandCard, DiscoverCard, EmptyPortfolio, ExitNoticeCard, HoldingCard, PassportCard} from '../components/Cards';
import {EarningsCard} from '../components/EarningsCard';

function TopGlow() {
  return (
    <Svg width="100%" height={320} style={styles.glow} pointerEvents="none">
      <Defs>
        <RadialGradient id="g" cx="70%" cy="0%" rx="90%" ry="70%">
          <Stop offset="0" stopColor="rgb(110,140,255)" stopOpacity={0.16} />
          <Stop offset="0.45" stopColor="rgb(110,140,255)" stopOpacity={0.04} />
          <Stop offset="0.75" stopColor="rgb(110,140,255)" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx="70%" cy={0} rx="90%" ry={224} fill="url(#g)" />
    </Svg>
  );
}

const rise = i => FadeInDown.delay(50 + i * 100).duration(800);

/** Portfolio tab root (CoOwnV2B). */
export function CoOwnScreen() {
  const nav = useNavigation();
  const dispatch = useDispatch();
  const {user, verified, ownedProperties} = useSession();
  const allRaw = useSelector(s => s.home?.AllProperties);
  const all = useMemo(() => allRaw || [], [allRaw]);
  const portfolio = usePortfolio();
  const stampRecipes = useStampRecipes();
  const holdings = useMemo(() => holdingsOf(ownedProperties, portfolio), [ownedProperties, portfolio]);
  const ownedIds = useMemo(() => new Set(holdings.map(h => h.propertyId)), [holdings]);
  const discover = useMemo(() => bookableUnowned(all, ownedIds).slice(0, 8), [all, ownedIds]);
  const investedTotal = holdings.reduce((s, h) => s + h.invested, 0);
  const totals = portfolio?.totals;
  const cards = brandCardsOf(portfolio?.segments); // Dreamscape + Fracspace cards only when both are held; else the plain list

  useEffect(() => {
    if (!all.length) {
      dispatch(fetchProperties());
    }
  }, [all.length, dispatch]);

  const explore = () => nav.navigate('HomeStack');

  // Legacy rule: unverified users see the empty state even if they own property.
  if (!verified || !holdings.length) {
    return (
      <Screen scroll contentStyle={styles.centered}>
        <TopGlow />
        <EmptyPortfolio onExplore={explore} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <TopGlow />
      <Animated.Text entering={rise(0)} style={styles.title}>
        Build your wealth, together.
      </Animated.Text>

      <Animated.View entering={rise(1)} style={styles.pad24}>
        <PassportCard holdings={onePerProperty(holdings)} recipeOf={h => recipeFor(stampRecipes, h)} onPress={() => nav.navigate('Passport')} />
      </Animated.View>

      {cards?.length ? (
        <Animated.View entering={rise(2)} style={styles.brands}>
          <View style={styles.brandsHead}>
            <Text style={styles.brandsTitle}>My investment portfolio</Text>
            <Text variant="caption">Tap to explore</Text>
          </View>
          <View style={styles.bgrid}>
            {cards.map(c => (
              <BrandCard key={c.key} card={c} onPress={() => nav.navigate('Brand', {segment: c.key})} />
            ))}
          </View>
        </Animated.View>
      ) : null}

      <Animated.View entering={rise(2)} style={cards?.length ? styles.pad24 : styles.pad14}>
        <EarningsCard
          rows={earningsSource(portfolio, user?.QPaymentInfo)}
          // Active holdings, the same sum as "Your properties" below. totals.investedAmount
          // can include holdings that aren't listed (asked in the backend spec).
          invested={investedTotal ? inrShort(investedTotal) : totals?.investedAmount != null ? inrShort(totals.investedAmount) : user?.investedAmount ? String(user.investedAmount) : null}
          earned={portfolio?.totals || portfolio?.earnings ? (earnedTotal(portfolio) != null ? inr(earnedTotal(portfolio)) : null) : inrOrText(user?.currentAmount) || null}
        />
      </Animated.View>

      {holdings
        .filter(h => h.notice)
        .map(h => (
          <Animated.View key={`notice-${h.id}`} entering={rise(3)} style={styles.pad14}>
            <ExitNoticeCard h={h} />
          </Animated.View>
        ))}

      {/* One kind only, older server, or the call failed: the plain property list. */}
      {cards?.length ? null : (
        <Animated.View entering={rise(3)}>
          <View style={styles.propsHead}>
            <Text style={styles.propsTitle}>Your properties</Text>
            <Text variant="caption">
              {holdings.length} · {inrShort(investedTotal)} invested
            </Text>
          </View>
          <FlatList
            horizontal
            data={holdings}
            keyExtractor={h => String(h.id)}
            renderItem={({item}) => <HoldingCard h={item} onPress={() => nav.navigate('Dashboard', {ownedProDetails: item.raw})} />}
            contentContainerStyle={styles.rail}
            showsHorizontalScrollIndicator={false}
            snapToInterval={222}
            decelerationRate="fast"
          />
        </Animated.View>
      )}

      {discover.length > 0 && (
        <View style={styles.grow}>
          <SectionHeader title="Grow your passport" kicker={null} actionLabel="View all →" onAction={explore} />
          <Text variant="small" color="muted" style={styles.growSub}>
            Each new destination adds a stamp
          </Text>
          <FlatList
            horizontal
            data={discover}
            keyExtractor={p => String(p._id)}
            renderItem={({item}) => <DiscoverCard p={item} onPress={() => nav.navigate('Property', {details: item, Id: item._id})} />}
            contentContainerStyle={styles.rail2}
            showsHorizontalScrollIndicator={false}
            snapToInterval={238}
            decelerationRate="fast"
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  glow: {position: 'absolute', top: 0, left: 0},
  brands: {paddingTop: 26, paddingHorizontal: spacing.gutter},
  brandsHead: {flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12},
  brandsTitle: {fontFamily: fonts.extrabold, fontSize: 16, color: colors.white},
  bgrid: {flexDirection: 'row', gap: 10},
  centered: {flexGrow: 1, justifyContent: 'center'},
  title: {fontFamily: fonts.bold, fontSize: 17, lineHeight: 22, letterSpacing: -0.17, color: colors.text, textAlign: 'center', paddingTop: 28, paddingHorizontal: spacing.gutter},
  pad24: {paddingTop: 24, paddingHorizontal: spacing.gutter},
  pad14: {paddingTop: 14, paddingHorizontal: spacing.gutter},
  propsHead: {flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: spacing.gutter, marginTop: 14, marginBottom: 12},
  propsTitle: {fontFamily: fonts.extrabold, fontSize: 16, color: colors.white},
  rail: {gap: 12, paddingHorizontal: spacing.gutter, paddingBottom: 6},
  grow: {paddingTop: 34},
  growSub: {paddingHorizontal: spacing.gutter, marginTop: -10, marginBottom: 14},
  rail2: {gap: 14, paddingHorizontal: spacing.gutter},
});

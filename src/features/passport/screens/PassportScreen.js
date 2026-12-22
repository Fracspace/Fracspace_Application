// Co-own Passport (board "B · 05 · Co-own Passport", PassportV2B). New-UI only
// route `Passport` on the root stack (no legacy passport screen existed).
// Opened from Home's "Open passport" (fracspace://passport) and Portfolio's
// passport card.
//
// Stamps are the user's active holdings (product decision, 3 Dec 2026).
// Hidden until the backend sends them (spec "Fields the Passport needs
// (Phase 4C)"): tier pill, stamp target, passport number, stamp dates, the
// Rewards list and the two Share buttons. The stamp detail's ownership %
// comes from GET /users/me/portfolio.
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {FadeInDown} from 'react-native-reanimated';
import Svg, {Defs, Ellipse, RadialGradient, Stop} from 'react-native-svg';
import {useNavigation} from '@react-navigation/native';
import {useDispatch, useSelector} from 'react-redux';
import {Header, Screen, Text, colors, fonts, spacing} from '@ui';
import {fetchProperties} from '@legacy/index';
import {useSession} from '@hooks/useSession';
import {usePortfolio} from '@features/portfolio';
import {holderName, passportOf} from '../logic';
import {useStampRecipes} from '../stores';
import {PassportCover} from '../components/PassportCover';
import {StampGrid} from '../components/StampGrid';
import {NextStampCoupon} from '../components/NextStampCoupon';
import {StampDetail} from '../components/StampDetail';

/** `.app::before`: periwinkle light from the top right. */
function TopGlow() {
  return (
    <Svg width="100%" height={380} style={styles.glow} pointerEvents="none">
      <Defs>
        <RadialGradient id="ppglow" cx="70%" cy="0%" rx="90%" ry="70%">
          <Stop offset="0" stopColor="rgb(110,140,255)" stopOpacity={0.16} />
          <Stop offset="0.45" stopColor="rgb(110,140,255)" stopOpacity={0.04} />
          <Stop offset="0.75" stopColor="rgb(110,140,255)" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx="70%" cy={0} rx="90%" ry={266} fill="url(#ppglow)" />
    </Svg>
  );
}

const rise = i => FadeInDown.delay(50 + i * 100).duration(800);

export function PassportScreen() {
  const nav = useNavigation();
  const dispatch = useDispatch();
  const {user, verified, ownedProperties, globalState} = useSession();
  const portfolio = usePortfolio();
  const recipes = useStampRecipes();
  const allRaw = useSelector(s => s.home?.AllProperties);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    if (!allRaw?.length) {
      dispatch(fetchProperties());
    }
  }, [allRaw?.length, dispatch]);

  const {stamps, locked} = useMemo(
    () => passportOf({ownedProperties, verified, properties: allRaw, portfolio, recipes}),
    [ownedProperties, verified, allRaw, portfolio, recipes],
  );
  const holder = holderName(user?.userName || globalState?.userName);

  const close = useCallback(() => setOpen(null), []);
  const viewInvestment = () => {
    const raw = open?.raw;
    setOpen(null);
    if (raw) {
      nav.navigate('Dashboard', {ownedProDetails: raw});
    }
  };
  const openProperty = slot => nav.navigate('Property', {details: slot.property, Id: slot.id});
  const explore = () => nav.navigate('BottomNavigations', {screen: 'HomeStack'});

  return (
    <View style={styles.flex}>
      <Screen scroll withTabBar={false} header={<Header back title="Co-own Passport" />}>
        <TopGlow />
        <Animated.View entering={rise(0)} style={styles.coverPad}>
          <PassportCover holder={holder} stampCount={stamps.length} />
        </Animated.View>

        <Animated.View entering={rise(1)} style={styles.section}>
          <View style={styles.head}>
            <Text variant="h2" style={styles.h2}>
              Your stamps
            </Text>
            <Text style={styles.headSub}>{stamps.length ? 'Tap a stamp to view' : 'Every new destination you co-own adds a stamp'}</Text>
          </View>
          <StampGrid stamps={stamps} locked={locked} holder={holder} onStamp={setOpen} onLocked={openProperty} />
        </Animated.View>

        <Animated.View entering={rise(2)} style={[styles.section, styles.last]}>
          <NextStampCoupon count={stamps.length} onExplore={explore} />
        </Animated.View>
      </Screen>
      {open ? <StampDetail stamp={open} onClose={close} onViewInvestment={viewInvestment} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, backgroundColor: colors.bg},
  glow: {position: 'absolute', top: 0, left: 0},
  coverPad: {paddingTop: 6, paddingHorizontal: spacing.gutter},
  section: {paddingTop: 34, paddingHorizontal: spacing.gutter},
  last: {paddingBottom: 40},
  head: {gap: 4, marginBottom: 14},
  h2: {fontSize: 19},
  headSub: {fontFamily: fonts.regular, fontSize: 12.5, color: colors.label},
});

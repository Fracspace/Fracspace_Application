import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {InteractionManager, Pressable, StatusBar, StyleSheet, View} from 'react-native';
import Animated, {
  Extrapolation,
  FadeIn,
  FadeInDown,
  interpolate,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Path} from 'react-native-svg';
import {useNavigation} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useDispatch, useSelector} from 'react-redux';
import {BackIcon, Button, ConfirmDialog, E, GlassCard, Icon, IconButton, Pill, PressScale, SectionHeader, SegmentedTabs, Text, colors, fonts, radii, spacing} from '@ui';
import {fetchProperties} from '@legacy/index';
import {useSession} from '@hooks/useSession';
import {inr, inrOrText, priceLabel} from '@utils/money';
import {STAGES, holdingsOf, liveOwned, pctLabel, shortCity} from '../logic';
import {usePortfolio} from '../hooks';
import {GuestBookings} from '../components/GuestBookings';

const TABS = [
  {key: 'inv', label: 'Investment details'},
  {key: 'guests', label: 'Guest bookings'},
];

/**
 * "Your stake" card, as the old UI's figures: total invested up top, then
 * collective cost (propertyDetails.Price) and
 * frac value side by side. "Earned so far" (earnedToDate) isn't shown: payouts
 * aren't matched to properties yet.
 */
function StakeCard({invested, collective, fracValue}) {
  return (
    <GlassCard radius={24} inset style={styles.stake}>
      <Text variant="label">Total invested</Text>
      <Text style={styles.stakeVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {invested}
      </Text>
      <View style={styles.stakeRow}>
        <View style={styles.flex1}>
          <Text variant="label">Collective cost</Text>
          <Text style={styles.stakeSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {collective}
          </Text>
        </View>
        <View style={styles.stakeDiv} />
        <View style={styles.flex1}>
          <Text variant="label">Frac value</Text>
          <Text style={styles.stakeSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {fracValue}
          </Text>
        </View>
      </View>
    </GlassCard>
  );
}

function StatusCard({pct}) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0)) / 100;
  const [trackW, setTrackW] = useState(0);
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = withDelay(200, withTiming(p, {duration: 1200, easing: E.out}));
  }, [p, w]);
  // The gradient has a fixed size (the final fill) and an animated clip
  // reveals it. On iOS a gradient inside a view whose width animates kept its
  // first (zero) size, so the bar showed no colour.
  const fill = useAnimatedStyle(() => ({width: w.value * trackW}));
  return (
    <GlassCard inset style={styles.statusCard}>
      <View style={styles.track} onLayout={e => setTrackW(e.nativeEvent.layout.width)}>
        <Animated.View style={[styles.fillWrap, fill]}>
          {trackW > 0 && p > 0 ? (
            <LinearGradient colors={['#A2A2A2', colors.ink]} start={{x: 0, y: 0}} end={{x: 1, y: 0}} style={[styles.fillGrad, {width: trackW * p}]} />
          ) : null}
        </Animated.View>
      </View>
      <View style={styles.stages}>
        {STAGES.map(([label, at]) => {
          const done = pct >= at;
          return (
            <View key={label} style={styles.stage}>
              <View style={[styles.stageDot, done && styles.stageDone]}>{done && <Icon name="check" size={12} color={colors.onInk} strokeWidth={3} />}</View>
              <Text style={styles.stageText}>{label}</Text>
            </View>
          );
        })}
      </View>
    </GlassCard>
  );
}

function docLabel(url) {
  const u = String(url).toLowerCase();
  if (u.includes('ownershipagreement')) {
    return ['Co-ownership agreement', 'Agreement'];
  }
  if (u.includes('shareholdercertificate')) {
    return ['Shareholder certificate', 'Certificate'];
  }
  return ['Ownership document', 'Document'];
}

/**
 * Per-property investment (InvestmentV2B). Takes the legacy
 * `ownedProDetails` param, or `holdingId` (else `propertyId`) to look it up in the session.
 * Ownership %, yield, earnings, payouts and current value come from
 * GET /users/me/portfolio; each is hidden while it is null or not loaded.
 */
/** Props for a tab panel: only the shown one takes touches and is read by screen readers. */
const panel = on => ({
  pointerEvents: on ? 'auto' : 'none',
  accessibilityElementsHidden: !on,
  importantForAccessibility: on ? 'auto' : 'no-hide-descendants',
});

export function InvestmentScreen({route}) {
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const {ownedProperties} = useSession();
  const portfolio = usePortfolio();
  const allRaw = useSelector(s => s.home?.AllProperties);
  const all = useMemo(() => allRaw || [], [allRaw]);
  const [tab, setTab] = useState('inv');
  // Guest bookings is built (and its data fetched) in the background once the
  // screen has opened, so tapping the tab only has to show it.
  const [guestsReady, setGuestsReady] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const y = useSharedValue(0);
  const scroller = useAnimatedRef();
  const tabsTop = useRef(0);
  const shown = useSharedValue(0); // 0 = Investment details, 1 = Guest bookings

  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() => setGuestsReady(true));
    return () => task.cancel();
  }, []);

  const pickTab = useCallback(
    k => {
      // Crossfade on the UI thread, started before React re-renders.
      shown.value = withTiming(k === 'guests' ? 1 : 0, {duration: 220});
      // Scrolled past the tabs: bring them back to the top, so the shorter
      // tab doesn't snap the page.
      if (y.value > tabsTop.current) {
        scroller.current?.scrollTo({y: tabsTop.current, animated: true});
      }
      setGuestsReady(true);
      setTab(k);
    },
    [shown, y, scroller],
  );
  const invFade = useAnimatedStyle(() => ({opacity: 1 - shown.value}));
  const guestsFade = useAnimatedStyle(() => ({opacity: shown.value}));

  const owned = useMemo(() => {
    const p = route?.params;
    if (p?.ownedProDetails) {
      return liveOwned(p.ownedProDetails, ownedProperties);
    }
    const list = ownedProperties || [];
    // holdingId first: a property bought twice has two holdings (backend, 28 Dec).
    if (p?.holdingId) {
      return list.find(o => String(o?._id) === String(p.holdingId)) || null;
    }
    return list.find(o => (o.propertyDetails?._id || o.propertyId) === p?.propertyId) || null;
  }, [route?.params, ownedProperties]);
  const h = useMemo(() => (owned ? {...holdingsOf([{...owned, status: 'active'}], portfolio)[0], raw: owned} : null), [owned, portfolio]);
  const listing = useMemo(() => all.find(p => p._id === h?.propertyId), [all, h]);

  useEffect(() => {
    if (!all.length) {
      dispatch(fetchProperties());
    }
  }, [all.length, dispatch]);

  const onScroll = useAnimatedScrollHandler(e => {
    y.value = e.contentOffset.y;
  });
  const mini = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [300, 360], [0, 1], Extrapolation.CLAMP),
    transform: [{translateY: interpolate(y.value, [300, 360], [-8, 0], Extrapolation.CLAMP)}],
  }));

  if (!h) {
    return (
      <View style={[styles.root, styles.center]}>
        <Text style={styles.missing}>We couldn’t find this property in your portfolio.</Text>
        <Button title="Back" onPress={() => nav.goBack()} style={styles.mt16} />
      </View>
    );
  }

  // The API can repeat a URL; show each document once.
  const docs = [...new Set((owned.ownershipDocuments || []).filter(Boolean))];
  const eligible = !!owned.eligibleToResell;
  const pending = !!h.exit;
  const showWorth = h.currentValue != null && !pending;
  const sellLabel = pending ? h.exit : !eligible ? 'Selling isn’t available yet' : showWorth ? null : 'Thinking of selling?';

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <Animated.View style={[styles.mini, {paddingTop: insets.top, height: 62 + insets.top}, mini]} pointerEvents="box-none">
        <IconButton size={40} accessibilityLabel="Back" onPress={() => nav.goBack()}>
          <BackIcon />
        </IconButton>
        <Text style={styles.miniName} numberOfLines={1}>
          {h.name}
        </Text>
        {h.yieldPct != null ? <Pill label={`${pctLabel(h.yieldPct)} yield`} /> : null}
      </Animated.View>

      <Animated.ScrollView ref={scroller} onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{paddingBottom: insets.bottom + 40}} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          {h.image ? <Animated.Image entering={FadeIn.duration(900)} source={{uri: h.image}} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
          <LinearGradient colors={['rgba(17,17,19,0.45)', 'rgba(17,17,19,0)', 'rgba(17,17,19,0)', 'rgba(17,17,19,0.85)']} locations={[0, 0.24, 0.68, 1]} style={StyleSheet.absoluteFill} />
          <IconButton overPhoto accessibilityLabel="Back" onPress={() => nav.goBack()} style={[styles.heroBack, {top: insets.top + 8}]}>
            <BackIcon />
          </IconButton>
          {h.city ? <Pill variant="photo" label={shortCity(h.city)} left={<Icon name="pin" size={12} color={colors.ink} strokeWidth={2.2} />} style={styles.city} /> : null}
        </View>

        <Animated.View entering={FadeInDown.delay(50).duration(800)} style={styles.titleBlock}>
          <Text style={styles.kicker}>YOUR INVESTMENT</Text>
          <Text style={styles.h1}>{h.name}</Text>
          {h.fracs ? (
            <Text variant="small" color="muted">
              {`${h.fracs} frac${h.fracs === 1 ? '' : 's'}`}
            </Text>
          ) : null}
        </Animated.View>

        <View style={styles.tabs} onLayout={e => (tabsTop.current = e.nativeEvent.layout.y)}>
          <SegmentedTabs options={TABS} value={tab} onChange={pickTab} />
        </View>

        {/* Both tabs stay mounted: the hidden one is laid over, invisible and
            untouchable, instead of display:none (which unmounts its native
            views and rebuilds them on every switch). The shown one sets the height. */}
        <View>
          {guestsReady ? (
            <Animated.View style={[tab === 'guests' ? null : styles.behind, guestsFade]} {...panel(tab === 'guests')}>
              <GuestBookings propertyId={h.propertyId} complete={h.status >= 100} />
            </Animated.View>
          ) : null}
          <Animated.View style={[tab === 'inv' ? null : styles.behind, invFade]} {...panel(tab === 'inv')}>
            <Animated.View entering={FadeIn.duration(300)}>
              <View style={styles.bento}>
                <StakeCard
                  invested={h.invested ? inr(h.invested) : '—'}
                  collective={inrOrText(owned.propertyDetails?.Price) || '—'}
                  fracValue={listing?.FC_Price ? priceLabel(listing.FC_Price) : '—'}
                />
              </View>

              {owned.badRentalHistory && (
                <PressScale to={0.97} onPress={() => nav.navigate('MonthlyInsight', {OwnedPropertyDetails: owned})} accessibilityRole="button" style={styles.pad16}>
                  <View style={styles.insight}>
                    <LinearGradient colors={['rgba(255,120,110,0.1)', 'rgba(20,20,24,1)']} locations={[0, 0.7]} start={{x: 0, y: 0}} end={{x: 1, y: 0.3}} style={StyleSheet.absoluteFill} />
                    <View style={styles.insightIcon}>
                      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                        <Path d="M3 7l6 6 4-4 8 8M21 12v5h-5" stroke={colors.negative} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
                      </Svg>
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.insightKicker}>PERFORMANCE INSIGHT</Text>
                      <Text style={styles.insightTitle}>Below expectations this year</Text>
                      <Text variant="caption" style={styles.mt2}>
                        See your options — transfer to another property or exit.
                      </Text>
                    </View>
                    <Text style={styles.insightArrow}>→</Text>
                  </View>
                </PressScale>
              )}

              <View style={styles.section}>
                <View style={styles.statusHead}>
                  <View>
                    <SectionHeader title="Property status" kicker={null} style={styles.noPad} />
                    <Text variant="small" color="muted" style={styles.statusSub}>
                      {h.status >= 100 ? 'Completed · earning rent' : 'Under construction'}
                    </Text>
                  </View>
                  <Text style={styles.pct}>{Math.round(h.status)}%</Text>
                </View>
                <StatusCard pct={h.status} />
              </View>

              {docs.length > 0 && (
                <View style={styles.section}>
                  <SectionHeader title="Purchase documents" kicker={null} style={styles.noPad} />
                  <Text variant="small" color="muted" style={styles.statusSub}>
                    For this property
                  </Text>
                  <GlassCard inset style={styles.mt12}>
                    {docs.map((url, i) => {
                      const [base, short] = docLabel(url);
                      const same = docs.filter(u => docLabel(u)[0] === base);
                      const title = same.length > 1 ? `${base} ${same.indexOf(url) + 1}` : base;
                      return (
                        <Pressable key={url} onPress={() => nav.navigate('DisplayDoc', {Link: url, title})} style={[styles.doc, i > 0 && styles.divider]} accessibilityRole="button" accessibilityLabel={`Open ${title}`}>
                          <View style={styles.docIcon}>
                            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                              <Path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8ZM14 3v5h5M9 13h6M9 17h4" stroke={colors.goldDeep} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                            </Svg>
                          </View>
                          <View style={styles.flex}>
                            <Text style={styles.docName}>{title}</Text>
                            <Text variant="caption">{short} · PDF</Text>
                          </View>
                          <Icon name="chevronRight" size={16} color="#6B6B70" />
                        </Pressable>
                      );
                    })}
                  </GlassCard>
                </View>
              )}

              <View style={styles.sellWrap}>
                <View style={styles.sell}>
                  <View style={styles.flex}>
                    {showWorth ? (
                      <>
                        <Text variant="label">Your frac is worth</Text>
                        <Text style={styles.worth} numberOfLines={1}>
                          {inr(h.currentValue)}
                        </Text>
                      </>
                    ) : null}
                    {sellLabel ? <Text style={styles.sellLabel}>{sellLabel}</Text> : null}
                    {!pending && !eligible ? (
                      <Text variant="caption" style={styles.mt2}>
                        Your frac becomes eligible for resale after the lock-in period.
                      </Text>
                    ) : null}
                  </View>
                  <Button title="Sell frac →" disabled={!eligible || pending} onPress={() => setConfirm(true)} />
                </View>
              </View>
            </Animated.View>
          </Animated.View>
        </View>
      </Animated.ScrollView>

      <ConfirmDialog
        visible={confirm}
        icon={
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
            <Path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 8l-4 4 4 4M5 12h11" stroke={colors.negative} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        }
        title="Ready to part ways?"
        message={`Confirm to start an exit request for your frac in ${h.name}.`}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          nav.navigate('ExitV2', {ownedProDetails: owned});
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.bg},
  center: {alignItems: 'center', justifyContent: 'center', padding: 32},
  missing: {fontFamily: fonts.bold, fontSize: 15, color: colors.white, textAlign: 'center'},
  flex: {flex: 1, minWidth: 0},
  mt2: {marginTop: 2},
  mt12: {marginTop: 12},
  mt16: {marginTop: 16, alignSelf: 'center'},
  noPad: {paddingHorizontal: 0, marginBottom: 0},
  mini: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.bg, // solid: the board's blur isn't available on Android, and see-through text showed behind
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  miniName: {flex: 1, fontFamily: fonts.bold, fontSize: 15, color: colors.white},
  hero: {height: 360, backgroundColor: '#000'},
  heroBack: {position: 'absolute', left: 16},
  city: {position: 'absolute', left: 16, bottom: 18},
  titleBlock: {paddingTop: 18, paddingHorizontal: spacing.gutter, gap: 6},
  kicker: {fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: 1.47, color: colors.ink},
  h1: {fontFamily: fonts.extrabold, fontSize: 28, lineHeight: 31, letterSpacing: -0.56, color: colors.white},
  tabs: {paddingTop: 18, paddingHorizontal: spacing.gutter},
  behind: {position: 'absolute', top: 0, left: 0, right: 0},
  stake: {padding: 18},
  stakeVal: {marginTop: 8, fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 36, color: colors.white, includeFontPadding: false},
  stakeRow: {flexDirection: 'row', alignItems: 'stretch', marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)'},
  stakeDiv: {width: 1, marginHorizontal: 16, backgroundColor: 'rgba(255,255,255,0.07)'},
  stakeSub: {marginTop: 6, fontFamily: fonts.extrabold, fontSize: 17, lineHeight: 22, color: colors.white, includeFontPadding: false},
  bento: {paddingTop: 16, paddingHorizontal: spacing.gutter},
  flex1: {flex: 1, minWidth: 0},
  worth: {fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 26, color: colors.white, includeFontPadding: false, marginTop: 2},
  pad16: {paddingTop: 16, paddingHorizontal: spacing.gutter},
  insight: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,120,110,0.25)'},
  insightIcon: {width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,120,110,0.14)'},
  insightKicker: {fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: 1.6, color: colors.negative},
  insightTitle: {fontFamily: fonts.bold, fontSize: 14, color: colors.white, marginTop: 2},
  insightArrow: {fontFamily: fonts.extrabold, fontSize: 16, color: colors.negative},
  section: {paddingTop: 34, paddingHorizontal: spacing.gutter},
  statusHead: {flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 14},
  statusSub: {marginTop: 4},
  pct: {fontFamily: fonts.extrabold, fontSize: 20, color: colors.white},
  statusCard: {padding: 18},
  track: {height: 6, borderRadius: 3, backgroundColor: colors.borderSoft, overflow: 'hidden'},
  fillWrap: {height: 6, borderRadius: 3, overflow: 'hidden'},
  fillGrad: {height: 6, borderRadius: 3},
  stages: {flexDirection: 'row', gap: 4, marginTop: 18},
  stage: {flex: 1, alignItems: 'center', gap: 6},
  stageDot: {width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.whiteA(0.14), backgroundColor: colors.glassMid},
  stageDone: {backgroundColor: colors.ink, borderColor: colors.ink},
  stageText: {fontFamily: fonts.semibold, fontSize: 10, color: colors.label},
  divider: {borderTopWidth: 1, borderTopColor: colors.hairline},
  doc: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16},
  docIcon: {width: 36, height: 36, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(242,184,92,0.14)'},
  docName: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  sellWrap: {paddingTop: 26, paddingHorizontal: spacing.gutter},
  sell: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16, paddingLeft: 18, paddingRight: 12, borderRadius: 24, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: colors.borderSoft},
  sellLabel: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
});

// Board "B · 13" property detail (the `.pd` view): sticky photo, the sheet
// that slides over it, a mini header once the photo is gone, and the
// Enquire / Book bar. Answers the legacy `Property` route ({details, Id}).
// Book now still opens the legacy `Book` flow (BookFrac is Phase 3C).
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, StyleSheet, View, useWindowDimensions} from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg, {Path} from 'react-native-svg';
import {useNavigation, useRoute} from '@react-navigation/native';
import {BackIcon, Button, E, IconButton, Pill, RevealScope, Text, colors, fonts, ls, radii, useToast} from '@ui';
import {trackEvent} from '@legacy/index';
import {useSaved} from '@features/home';
import {HERO_H, Hero} from '../components/Hero';
import {Badge, HeartButton} from '../components/ListingCard';
import {EnquireSheet} from '../components/EnquireSheet';
import {Amenities, Availability, Breakdown, Description, Highlights, LocationRow, PlanDetails, PropertyStatus, Reviews, SpecRow, WhyCoOwn} from '../components/DetailSections';
import {useProperty, useRates, useShareProperty} from '../hooks';
import {toDetail} from '../logic';

const SHEET = E.soft; // cubic-bezier(.2,.9,.25,1) ≈ soft-out

function ShareIcon({color = colors.white}) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Rises into place once on mount (`sheetRise`). */
function useRise(delay, dy = 60, duration = 700) {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) {
      p.value = withDelay(delay, withTiming(1, {duration, easing: SHEET}));
    }
  }, [p, reduced, delay, duration]);
  return useAnimatedStyle(() => ({opacity: p.value, transform: [{translateY: (1 - p.value) * dy}]}));
}

export function PropertyScreen() {
  const nav = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const {height: viewportH} = useWindowDimensions();
  const toast = useToast();
  const initial = route.params?.details;
  const id = route.params?.Id || initial?._id;
  const {raw, failed, reload} = useProperty(id, initial);
  const d = useMemo(() => (raw ? toDetail(raw) : null), [raw]);
  const saved = useSaved();
  const share = useShareProperty();
  const [currency, setCurrency] = useState('INR');
  const {rates, stale: ratesStale, failed: ratesFailed} = useRates(currency === 'USD');
  const enquire = useRef(null);
  const contentRef = useRef(null);
  const scrollY = useSharedValue(0);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (id) {
      trackEvent('view_property', {property_id: id});
    }
  }, [id]);

  // Site visits' "Book visit again" opens straight on the visit picker (once the property has loaded).
  const openVisit = !!route.params?.openVisit;
  const visitOpened = useRef(false);
  useEffect(() => {
    if (openVisit && d && !visitOpened.current) {
      visitOpened.current = true;
      enquire.current?.open('visit');
    }
  }, [openVisit, d]);

  useEffect(() => {
    if (ratesFailed && currency === 'USD') {
      setCurrency('INR');
      toast('Couldn’t load exchange rates. Showing INR.');
    }
  }, [ratesFailed, currency, toast]);

  const onScroll = useAnimatedScrollHandler(e => {
    scrollY.value = e.contentOffset.y;
  });
  // Top buttons stop taking touches once they've faded (the mini header takes over).
  useAnimatedReaction(
    () => scrollY.value > 340,
    (now, was) => {
      if (now !== was) {
        runOnJS(setCollapsed)(now);
      }
    },
  );
  const topFade = useAnimatedStyle(() => ({opacity: interpolate(scrollY.value, [300, 380], [1, 0], Extrapolation.CLAMP)}));
  const mini = useAnimatedStyle(() => {
    const p = interpolate(scrollY.value, [360, 420], [0, 1], Extrapolation.CLAMP);
    return {opacity: p, transform: [{translateY: (1 - p) * -8}]};
  });
  const sheetRise = useRise(150);
  const barRise = useRise(300);

  const back = () => nav.goBack();

  if (!d) {
    return (
      <View style={[styles.root, styles.center, {paddingTop: insets.top}]}>
        {failed ? (
          <>
            <Text style={styles.failTitle}>Couldn’t load this property</Text>
            <View style={styles.failBtns}>
              <Button title="Go back" variant="ghost" onPress={back} />
              <Button title="Try again" onPress={reload} />
            </View>
          </>
        ) : (
          <ActivityIndicator color={colors.text} />
        )}
      </View>
    );
  }

  const left = d.left;
  // The board's kicker says COMING SOON instead of the fracs left (backend badge coming_soon).
  const soon = d.badges.some(b => b.key === 'coming_soon');
  const hot = d.badges.find(b => b.key === 'hot');
  const kicker = [d.city.toUpperCase(), d.soldOut ? 'SOLD OUT' : soon ? 'COMING SOON' : d.showAvailability ? `${left} ${d.unit.toUpperCase()} LEFT` : '']
    .filter(Boolean)
    .join(' · ');
  const liked = saved.liked.has(d.id);
  const openPhoto = i => nav.navigate('PhotoViewer', {images: d.images, index: i, title: d.name});
  const book = () => {
    // Same as the old screen: non-INR properties enquire instead of booking.
    if (d.currency !== 'INR') {
      enquire.current?.open('book');
      return;
    }
    nav.navigate('Book', {property: d.raw, Id: id || d.id});
  };

  return (
    <View style={styles.root}>
      <RevealScope scrollY={scrollY} contentRef={contentRef} viewportH={viewportH}>
        <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} bounces={false}>
          <View ref={contentRef} collapsable={false}>
            <Hero images={d.images} video={d.video} city={d.city} scrollY={scrollY} onOpenPhoto={openPhoto} />
            <Animated.View style={[styles.sheet, {paddingBottom: 120 + insets.bottom}, sheetRise]}>
              <View style={styles.grab} />
              <View style={styles.titleRow}>
                <View style={styles.flex}>
                  {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
                  {hot && !d.soldOut ? <Badge badge={hot} style={styles.hotBadge} /> : null}
                  <Text style={styles.name} accessibilityRole="header">
                    {d.name}
                  </Text>
                </View>
                {saved.canSave ? (
                  <HeartButton on={liked} name={d.name} size={44} onPress={() => saved.toggle(d.id)} style={styles.heart} />
                ) : null}
              </View>
              <LocationRow d={d} />
              <Description text={d.description} />
              <PropertyStatus d={d} />
              <SpecRow d={d} />
              <Breakdown d={d} currency={currency} onCurrency={setCurrency} rates={rates} ratesStale={ratesStale} />
              <Availability d={d} />
              <WhyCoOwn d={d} />
              <Amenities d={d} />
              <PlanDetails d={d} />
              <Highlights d={d} />
              <Reviews d={d} />
            </Animated.View>
          </View>
        </Animated.ScrollView>
      </RevealScope>

      {/* Over the photo: back and share (fade out as the sheet covers it). */}
      <Animated.View style={[styles.ptop, {top: insets.top + 18}, topFade]} pointerEvents={collapsed ? 'none' : 'box-none'}>
        <IconButton overPhoto accessibilityLabel="Back" onPress={back}>
          <BackIcon />
        </IconButton>
        <IconButton overPhoto accessibilityLabel="Share property" onPress={() => share(d.id)}>
          <ShareIcon />
        </IconButton>
      </Animated.View>

      {/* `.pmh`: mini header once the photo has scrolled away. */}
      <Animated.View style={[styles.pmh, {paddingTop: insets.top, height: 62 + insets.top}, mini]} pointerEvents={collapsed ? 'auto' : 'none'}>
        <IconButton size={40} accessibilityLabel="Back" onPress={back}>
          <BackIcon />
        </IconButton>
        <Text style={styles.pmhName} numberOfLines={1}>
          {d.name}
        </Text>
        {d.showAvailability ? <Pill variant="tag" label={d.soldOut ? 'Sold out' : `${left} ${d.unit} left`} style={styles.pmhPill} /> : null}
      </Animated.View>

      {/* `.pbar2`: Enquire / Book. */}
      <Animated.View style={[styles.pbar, {bottom: 12 + insets.bottom}, barRise]}>
        <Button title="Enquire now" variant="ghost" size="lg" style={styles.enq} onPress={() => enquire.current?.open('main')} />
        <Button title={d.soldOut ? 'Not available' : 'Book now'} disabled={d.soldOut} size="lg" style={styles.bookBtn} onPress={book} />
      </Animated.View>

      <EnquireSheet ref={enquire} d={d} />
    </View>
  );
}

const styles = StyleSheet.create({
  hotBadge: {alignSelf: 'flex-start', marginTop: 8},
  root: {flex: 1, backgroundColor: colors.bg},
  center: {alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32},
  flex: {flex: 1, minWidth: 0},
  failTitle: {fontFamily: fonts.bold, fontSize: 16, color: colors.text, textAlign: 'center'},
  failBtns: {flexDirection: 'row', gap: 10, marginTop: 18},
  sheet: {
    marginTop: -44,
    paddingTop: 12,
    paddingHorizontal: 20,
    minHeight: HERO_H,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.bgRaised,
    borderTopWidth: 1,
    borderColor: colors.borderSoft,
    zIndex: 3,
    elevation: 3,
  },
  grab: {alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.whiteA(0.2), marginBottom: 16},
  titleRow: {flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12},
  kicker: {fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: ls(0.14, 10.5), color: colors.ink},
  name: {fontFamily: fonts.serif, fontSize: 32, lineHeight: 34, color: colors.white, marginTop: 6},
  heart: {backgroundColor: colors.glassMid, borderColor: colors.whiteA(0.1)},
  ptop: {position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', zIndex: 6, elevation: 6},
  pmh: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
    zIndex: 7,
    elevation: 7,
  },
  pmhPill: {alignSelf: 'center'},
  pmhName: {flex: 1, fontFamily: fonts.bold, fontSize: 15, color: colors.white},
  pbar: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    gap: 10,
    padding: 10,
    borderRadius: radii.lg,
    backgroundColor: '#161519',
    borderWidth: 1,
    borderColor: colors.whiteA(0.09),
    zIndex: 8,
    elevation: 8,
  },
  enq: {flex: 1},
  bookBtn: {flex: 1.2},
});

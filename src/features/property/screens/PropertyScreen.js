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
  useSharedValue,
} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation, useRoute} from '@react-navigation/native';
import {BackIcon, Button, IconButton, Pill, RevealScope, Text, colors, fonts} from '@ui';
import {trackEvent} from '@legacy/index';
import {useSaved} from '@features/home';
import {HERO_H, Hero} from '../components/Hero';
import {EnquireSheet} from '../components/EnquireSheet';
import {DetailBody, ShareIcon, barStyle, bookProperty, sheetStyle, useRise} from '../components/DetailBody';
import {useCurrency, useProperty, useShareProperty} from '../hooks';
import {toDetail} from '../logic';

export function PropertyScreen() {
  const nav = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const {height: viewportH} = useWindowDimensions();
  const initial = route.params?.details;
  const id = route.params?.Id || initial?._id;
  const {raw, failed, reload} = useProperty(id, initial);
  const d = useMemo(() => (raw ? toDetail(raw) : null), [raw]);
  const saved = useSaved();
  const share = useShareProperty();
  const {currency, setCurrency, rates, ratesStale} = useCurrency();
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
  const openPhoto = i => nav.navigate('PhotoViewer', {images: d.images, index: i, title: d.name});
  const book = () => bookProperty(nav, d, id, enquire);

  return (
    <View style={styles.root}>
      <RevealScope scrollY={scrollY} contentRef={contentRef} viewportH={viewportH}>
        <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} bounces={false}>
          <View ref={contentRef} collapsable={false}>
            <Hero images={d.images} video={d.video} city={d.city} scrollY={scrollY} onOpenPhoto={openPhoto} />
            <Animated.View style={[styles.sheet, {paddingBottom: 120 + insets.bottom}, sheetRise]}>
              <DetailBody d={d} saved={saved} currency={currency} onCurrency={setCurrency} rates={rates} ratesStale={ratesStale} />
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
  root: {flex: 1, backgroundColor: colors.bg},
  center: {alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32},
  flex: {flex: 1, minWidth: 0},
  failTitle: {fontFamily: fonts.bold, fontSize: 16, color: colors.text, textAlign: 'center'},
  failBtns: {flexDirection: 'row', gap: 10, marginTop: 18},
  sheet: {...sheetStyle, minHeight: HERO_H},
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
  pbar: {...barStyle, left: 12, right: 12},
  enq: {flex: 1},
  bookBtn: {flex: 1.2},
});

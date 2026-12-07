// Home's property detail overlay (board HomeV3B `.pd`). It opens as a peek
// card (`.pd.peek`) over a dark scrim, with the previous / next property
// peeking at the sides (`.pdnb`): swipe the card left / right to move between
// the recommended properties. Scrolling the card down (> 24) turns it into the
// full property page (`.pd.full`); scrolling back to the top (≤ 4) turns it
// back into the card. Hosted by the app-wide overlay host (@ui useOverlay), so
// it covers the tab bar while sheets and toasts still draw above it.
//
// RN can't reflow the page per frame cheaply, so peek is the full-width page
// scaled down to the board's card width ((W - 28) / W) and moved down; full is
// scale 1. Only transforms, radius and opacity animate on the page itself.
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {BackHandler, StyleSheet, View, useWindowDimensions} from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  interpolateColor,
  runOnJS,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import LinearGradient from 'react-native-linear-gradient';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useIsFocused, useNavigation} from '@react-navigation/native';
import {Button, Icon, IconButton, Pill, RevealScope, Text, colors, fonts, useLoop} from '@ui';
import {trackEvent} from '@legacy/index';
import {useSaved} from '@features/home';
import {HERO_H, Hero} from './Hero';
import {EnquireSheet} from './EnquireSheet';
import {DetailBody, ShareIcon, barStyle, bookProperty, sheetStyle, useRise} from './DetailBody';
import {fetchProperty} from '../api';
import {useCurrency, useShareProperty} from '../hooks';
import {toDetail} from '../logic';

const PD = Easing.bezierFn(0.2, 0.9, 0.25, 1); // cubic-bezier(.2,.9,.25,1)
const PD_OUT = Easing.bezierFn(0.4, 0, 0.2, 1);
const MODE_MS = 450; // top/left/right/border-radius .45s
const IN_MS = 600; // pdIn
const OUT_MS = 380; // pdOut
const SWIPE_MIN = 60; // pdUp: |dx| ≥ 60 and |dx| ≥ 1.4 |dy|
const NB_W = 300; // .pdnb
const NB_H = 420;

/** The list item straight away, then getPropertyById (kept per id while the overlay is open). */
function useDetailRaw(item) {
  const [got, setGot] = useState({});
  const asked = useRef(new Set());
  const id = item?._id;
  useEffect(() => {
    if (!id || asked.current.has(id)) {
      return;
    }
    asked.current.add(id);
    fetchProperty(id)
      .then(r => r && setGot(g => ({...g, [id]: r})))
      .catch(() => {});
  }, [id]);
  return (id && got[id]) || item;
}

/** `.rxsk`: a skeleton block with the moving sheen. */
function Sk({style, p, w}) {
  const a = useAnimatedStyle(() => ({transform: [{translateX: -w + p.value * 2 * w}]}));
  return (
    <View style={[styles.sk, style]}>
      <Animated.View style={[styles.skBand, {width: w}, a]}>
        <LinearGradient colors={['#1E1E22', '#2A2A30', '#1E1E22']} start={{x: 0, y: 0}} end={{x: 1, y: 0}} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

const SK_LINES = [
  {width: '62%', height: 22},
  {width: '42%', height: 12},
  {width: '100%', height: 44, marginTop: 8},
  {width: '100%', height: 12, marginTop: 8},
  {width: '88%', height: 12},
  {width: '70%', height: 12},
];

/** `.pdsk`: covers the card while a property "loads" (on open and after each swipe). */
function Skeleton({width}) {
  const p = useLoop(1100);
  return (
    <View style={styles.pdsk} pointerEvents="none">
      <Sk p={p} w={width} style={styles.skHero} />
      <View style={styles.skBody}>
        {SK_LINES.map((st, i) => (
          <Sk key={i} p={p} w={width} style={st} />
        ))}
        <View style={styles.skRow}>
          <Sk p={p} w={width} style={styles.skTile} />
          <Sk p={p} w={width} style={styles.skTile} />
        </View>
      </View>
    </View>
  );
}

/** One property's page inside the card (remounted per property, so it starts at the top). */
function Page({d, m, fullSV, setFull, full, extraBottom, onClose, onPhoto, onShare, saved, currency}) {
  const insets = useSafeAreaInsets();
  const {height: viewportH} = useWindowDimensions();
  const scrollY = useSharedValue(0);
  const contentRef = useRef(null);
  const [collapsed, setCollapsed] = useState(false);
  const sheetRise = useRise(150);

  const onScroll = useAnimatedScrollHandler(e => {
    const y = e.contentOffset.y;
    scrollY.value = y;
    // pdScroll: past 24 → full page, back at the top (≤ 4) → peek card.
    if (y > 24 && !fullSV.value) {
      fullSV.value = true;
      m.value = withTiming(1, {duration: MODE_MS, easing: PD});
      runOnJS(setFull)(true);
    } else if (y <= 4 && fullSV.value) {
      fullSV.value = false;
      m.value = withTiming(0, {duration: MODE_MS, easing: PD});
      runOnJS(setFull)(false);
    }
  });
  useAnimatedReaction(
    () => scrollY.value > 340,
    (now, was) => {
      if (now !== was) {
        runOnJS(setCollapsed)(now);
      }
    },
  );
  const top = insets.top;
  const ptop = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [300, 380], [1, 0], Extrapolation.CLAMP),
    transform: [{translateY: 18 + top * m.value}],
  }));
  // `.pmh` only on the full page (.pd.peek .pmh{opacity:0}).
  const mini = useAnimatedStyle(() => {
    const p = interpolate(scrollY.value, [360, 420], [0, 1], Extrapolation.CLAMP) * m.value;
    return {opacity: p, transform: [{translateY: (1 - p) * -8}]};
  });

  return (
    <View style={StyleSheet.absoluteFill}>
      <RevealScope scrollY={scrollY} contentRef={contentRef} viewportH={viewportH}>
        <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} bounces={false} overScrollMode="never">
          <View ref={contentRef} collapsable={false}>
            <Hero images={d.images} video={d.video} city={d.city} scrollY={scrollY} onOpenPhoto={onPhoto} swipe={full} />
            <Animated.View style={[styles.sheet, {paddingBottom: 120 + insets.bottom + extraBottom}, sheetRise]}>
              <DetailBody d={d} saved={saved} {...currency} />
            </Animated.View>
          </View>
        </Animated.ScrollView>
      </RevealScope>

      <Animated.View style={[styles.ptop, ptop]} pointerEvents={collapsed ? 'none' : 'box-none'}>
        <IconButton overPhoto accessibilityLabel="Close property" onPress={onClose}>
          <Icon name="chevronDown" size={20} color={colors.white} />
        </IconButton>
        <IconButton overPhoto accessibilityLabel="Share property" onPress={onShare}>
          <ShareIcon />
        </IconButton>
      </Animated.View>

      <Animated.View style={[styles.pmh, {paddingTop: insets.top, height: 62 + insets.top}, mini]} pointerEvents={collapsed && full ? 'auto' : 'none'}>
        <IconButton size={40} accessibilityLabel="Close property" onPress={onClose}>
          <Icon name="chevronDown" size={20} color={colors.white} />
        </IconButton>
        <Text style={styles.pmhName} numberOfLines={1}>
          {d.name}
        </Text>
        {d.showAvailability ? <Pill variant="tag" label={d.soldOut ? 'Sold out' : `${d.left} ${d.unit} left`} style={styles.pmhPill} /> : null}
      </Animated.View>
    </View>
  );
}

/**
 * `list`: raw properties (getPropertyDetails items) to swipe through;
 * `index`: the one to open. `onClose` (from the overlay host) unmounts it.
 */
export function PropertyPeek({list, index: start = 0, onClose}) {
  const nav = useNavigation();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const {width: W, height: H} = useWindowDimensions();
  const reduced = useReducedMotion();
  const saved = useSaved();
  const share = useShareProperty();
  const currency = useCurrency();
  const enquire = useRef(null);

  const n = list.length;
  const [index, setIndex] = useState(Math.min(Math.max(0, start), Math.max(0, n - 1)));
  const [full, setFull] = useState(false);
  const [skel, setSkel] = useState(true);
  const closing = useRef(false);

  const item = list[index];
  const raw = useDetailRaw(item);
  const d = useMemo(() => (raw ? toDetail(raw) : null), [raw]);
  const prevImg = n > 1 ? list[(index - 1 + n) % n]?.image?.Image1 : null;
  const nextImg = n > 1 ? list[(index + 1) % n]?.image?.Image1 : null;

  // Peek geometry (.pd.peek .pds{top:46px;left:14px;right:14px;border-radius:26px 26px 0 0}).
  const S = (W - 28) / W;
  const T = Math.max(46, insets.top + 8);
  const cardH = Math.ceil(H / S); // scaled down it still reaches the bottom edge
  const radius = 26 / S;

  const enter = useSharedValue(reduced ? 1 : 0); // pdIn / pdOut
  const fade = useSharedValue(1);
  const m = useSharedValue(0); // 0 peek → 1 full
  const fullSV = useSharedValue(false);
  const drag = useSharedValue(0);
  const slide = useSharedValue(1); // new property sliding in (pdsl / pdsr)
  const dir = useSharedValue(1);
  const skelOp = useSharedValue(1);

  // pdSk: the skeleton covers the card for `ms`, then fades (timed on the UI thread).
  const hideSkel = useCallback(
    ms => {
      setSkel(true);
      skelOp.value = 1;
      skelOp.value = withDelay(
        ms,
        withTiming(0, {duration: 180}, done => {
          if (done) {
            runOnJS(setSkel)(false);
          }
        }),
      );
    },
    [skelOp],
  );

  useEffect(() => {
    if (!reduced) {
      enter.value = withTiming(1, {duration: IN_MS, easing: PD});
    }
    hideSkel(750);
  }, [enter, reduced, hideSkel]);

  useEffect(() => {
    if (item?._id) {
      trackEvent('view_property', {property_id: item._id});
    }
  }, [item?._id]);

  const close = useCallback(() => {
    if (closing.current) {
      return;
    }
    closing.current = true;
    if (reduced) {
      onClose?.();
      return;
    }
    fade.value = withTiming(0.4, {duration: OUT_MS, easing: PD_OUT});
    enter.value = withTiming(0, {duration: OUT_MS, easing: PD_OUT}, done => {
      if (done && onClose) {
        runOnJS(onClose)();
      }
    });
  }, [enter, fade, onClose, reduced]);

  useEffect(() => {
    if (!focused) {
      return undefined;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [focused, close]);

  const go = useCallback(
    step => {
      setIndex(i => (i + step + n) % n);
      dir.value = step;
      slide.value = 0;
      drag.value = 0;
      slide.value = withTiming(1, {duration: reduced ? 0 : MODE_MS, easing: PD});
      hideSkel(650);
    },
    [n, dir, slide, drag, reduced, hideSkel],
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!full && n > 1)
        .activeOffsetX([-12, 12])
        .failOffsetY([-10, 10])
        .onUpdate(e => {
          drag.value = e.translationX;
        })
        .onEnd(e => {
          const dx = e.translationX;
          if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(e.translationY) * 1.4) {
            drag.value = withTiming(0, {duration: 300, easing: PD});
            return;
          }
          runOnJS(go)(dx < 0 ? 1 : -1);
        }),
    [full, n, drag, go],
  );

  // pdIn: clip-path inset(34% 15% 18% 15% round 28px) → inset(0 round 0).
  const clip = useAnimatedStyle(() => {
    const k = 1 - enter.value;
    return {
      top: H * 0.34 * k,
      bottom: H * 0.18 * k,
      left: W * 0.15 * k,
      right: W * 0.15 * k,
      borderRadius: 28 * k,
      opacity: fade.value,
    };
  });
  const unclip = useAnimatedStyle(() => {
    const k = 1 - enter.value;
    return {top: -H * 0.34 * k, left: -W * 0.15 * k};
  });
  // .pd.peek{background:rgba(0,0,0,.82)} → .pd{background:#111113}
  const scrim = useAnimatedStyle(() => ({backgroundColor: interpolateColor(m.value, [0, 1], ['rgba(0,0,0,0.82)', colors.bg])}));
  const card = useAnimatedStyle(() => {
    const k = m.value;
    return {
      transform: [{translateY: T * (1 - k)}, {scale: S + (1 - S) * k}],
      borderTopLeftRadius: radius * (1 - k),
      borderTopRightRadius: radius * (1 - k),
    };
  });
  const content = useAnimatedStyle(() => ({
    opacity: 0.4 + 0.6 * slide.value,
    transform: [{translateX: drag.value + (1 - slide.value) * 0.7 * W * dir.value}],
  }));
  const sides = useAnimatedStyle(() => ({opacity: 0.55 * (1 - m.value)}));
  const bar = useAnimatedStyle(() => ({left: 24 - 12 * m.value, right: 24 - 12 * m.value}));
  const barRise = useRise(300, 60, 600);
  const skelStyle = useAnimatedStyle(() => ({opacity: skelOp.value}));

  if (!d) {
    return null;
  }

  const book = () => bookProperty(nav, d, d.id, enquire);
  const openPhoto = i => nav.navigate('PhotoViewer', {images: d.images, index: i, title: d.name});

  return (
    <Animated.View style={[styles.clip, clip]} accessibilityViewIsModal>
      <Animated.View style={[styles.stage, {width: W, height: H}, unclip, scrim]}>
        {prevImg ? <Animated.Image source={{uri: prevImg}} style={[styles.nb, {top: T + 24, left: 8 - NB_W}, sides]} resizeMethod="resize" /> : null}
        {nextImg ? <Animated.Image source={{uri: nextImg}} style={[styles.nb, {top: T + 24, left: W - 8}, sides]} resizeMethod="resize" /> : null}

        <Animated.View style={[styles.card, {width: W, height: cardH}, card]}>
          <GestureDetector gesture={pan}>
            <Animated.View style={[StyleSheet.absoluteFill, content]}>
              <Page
                key={d.id || index}
                d={d}
                m={m}
                fullSV={fullSV}
                setFull={setFull}
                full={full}
                extraBottom={cardH - H}
                onClose={close}
                onPhoto={openPhoto}
                onShare={() => share(d.id)}
                saved={saved}
                currency={{currency: currency.currency, onCurrency: currency.setCurrency, rates: currency.rates, ratesStale: currency.ratesStale}}
              />
              {skel ? (
                <Animated.View style={[StyleSheet.absoluteFill, skelStyle]} pointerEvents="none">
                  <Skeleton width={W} />
                </Animated.View>
              ) : null}
            </Animated.View>
          </GestureDetector>
        </Animated.View>

        {/* `.pbar2`: Enquire / Book (left/right 24 on the card, 12 on the page). */}
        <Animated.View style={[styles.pbar, {bottom: 12 + insets.bottom}, bar, barRise]}>
          <Button title="Enquire now" variant="ghost" size="lg" style={styles.enq} onPress={() => enquire.current?.open('main')} />
          <Button title={d.soldOut ? 'Not available' : 'Book now'} disabled={d.soldOut} size="lg" style={styles.bookBtn} onPress={book} />
        </Animated.View>
      </Animated.View>
      <EnquireSheet ref={enquire} d={d} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: {position: 'absolute', overflow: 'hidden'},
  stage: {position: 'absolute'},
  nb: {position: 'absolute', width: NB_W, height: NB_H, borderRadius: 22},
  card: {
    position: 'absolute',
    left: 0,
    top: 0,
    overflow: 'hidden',
    backgroundColor: colors.bg,
    transformOrigin: 'center top',
  },
  sheet: {...sheetStyle, minHeight: HERO_H},
  ptop: {position: 'absolute', left: 16, right: 16, top: 0, flexDirection: 'row', justifyContent: 'space-between', zIndex: 6, elevation: 6},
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
  pbar: barStyle,
  enq: {flex: 1},
  bookBtn: {flex: 1.2},
  pdsk: {...StyleSheet.absoluteFillObject, backgroundColor: colors.bg, overflow: 'hidden', zIndex: 20, elevation: 20},
  sk: {borderRadius: 10, backgroundColor: '#1E1E22', overflow: 'hidden'},
  skBand: {position: 'absolute', top: 0, bottom: 0, left: 0},
  skHero: {height: 330, borderRadius: 0, borderBottomLeftRadius: 24, borderBottomRightRadius: 24},
  skBody: {paddingVertical: 18, paddingHorizontal: 20, gap: 12},
  skRow: {flexDirection: 'row', gap: 10, marginTop: 10},
  skTile: {flex: 1, height: 120, borderRadius: 18},
});

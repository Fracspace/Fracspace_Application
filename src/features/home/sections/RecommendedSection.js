// `recommended`: HomeV3B's coverflow of property cards (`.car` / `.cc.pqcard`).
// Swipe or tap a side card to move; tap the front card to open the board's
// property overlay (`.pd`): a peek card that swipes between these properties
// and becomes the full property page when scrolled (features/property PropertyPeek).
// Props: title (≤32), limit (3–10, default 6), variant carousel | grid.
import React, {forwardRef, useCallback, useImperativeHandle, useMemo, useRef} from 'react';
import {Image, Pressable, StyleSheet, View} from 'react-native';
import Animated, {Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming} from 'react-native-reanimated';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import {useNavigation} from '@react-navigation/native';
import {Icon, PressScale, Reveal, Text, colors, fonts, ls, spacing, useOverlay} from '@ui';
import {SectionHead} from '../components/SectionHead';
import {BrandTag} from '../components/BrandTag';
import {ComingSoon} from '../components/ComingSoon';
import {useHomeNav, useProperties, useSaved} from '../hooks';
import {propertyTarget, recommendedOf} from '../logic';

const CARD_W = 272;
const CARD_H = 376;
const GAP = 286; // distance between card centres
const SLIDE = Easing.bezierFn(0.22, 1.2, 0.36, 1); // .cc transition
const HEART_ON = '#FF5A6E';

function Heart({on, onPress, name}) {
  return (
    <PressScale to={0.85} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${on ? 'Unsave' : 'Save'} ${name}`} hitSlop={6} style={[styles.heart, on && styles.heartOn]}>
      <Icon name={on ? 'heartFilled' : 'heart'} size={18} color={on ? HEART_ON : '#B6B6B6'} />
    </PressScale>
  );
}

function CardBody({card, saved}) {
  return (
    <>
      <View style={styles.pqi}>
        {card.image ? <Image source={{uri: card.image}} style={styles.img} resizeMode="cover" /> : <View style={[styles.img, styles.noImg]} />}
        {card.city ? (
          <View style={styles.city}>
            <Icon name="pin" size={11} color={colors.white} />
            <Text style={styles.cityText} numberOfLines={1}>
              {card.city}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.pqb}>
        <View style={styles.flex}>
          <Text style={styles.name} numberOfLines={1}>
            {card.name}
          </Text>
          {card.meta ? (
            <Text style={styles.meta} numberOfLines={1}>
              {card.meta}
            </Text>
          ) : null}
          {card.leftLabel ? <Text style={styles.left}>{card.leftLabel}</Text> : null}
        </View>
        {saved.canSave ? <Heart on={saved.liked.has(card.id)} name={card.name} onPress={() => saved.toggle(card.id)} /> : null}
      </View>
    </>
  );
}

/** One coverflow card; its place comes from the shared `pos` (float index) and `drag`. */
function CoverCard({card, k, n, pos, drag, onPress, saved}) {
  const a = useAnimatedStyle(() => {
    let d = (((k - pos.value) % n) + n) % n;
    if (d > n / 2) {
      d -= n;
    }
    const ad = Math.min(2, Math.abs(d));
    return {
      transform: [{translateX: d * GAP + drag.value}, {scale: 1 - 0.14 * Math.min(1, ad)}],
      opacity: Math.max(0, Math.min(1, 2 - ad)),
      zIndex: Math.round(10 - ad * 4),
      elevation: Math.max(1, Math.round(12 - ad * 4)),
    };
  });
  const dim = useAnimatedStyle(() => {
    let d = (((k - pos.value) % n) + n) % n;
    if (d > n / 2) {
      d -= n;
    }
    return {opacity: 0.45 * Math.min(1, Math.abs(d))};
  });
  // The brand tag sticks out above the card, so it fades with the side cards itself.
  const tagFade = useAnimatedStyle(() => {
    let d = (((k - pos.value) % n) + n) % n;
    if (d > n / 2) {
      d -= n;
    }
    return {opacity: 1 - 0.45 * Math.min(1, Math.abs(d))};
  });
  return (
    <Animated.View style={[styles.cc, a]}>
      <View style={styles.clip}>
        <Pressable style={styles.flex} onPress={() => onPress(k)} accessibilityRole="button" accessibilityLabel={card.brand ? `${card.name}, ${card.brand}` : card.name}>
          <CardBody card={card} saved={saved} />
        </Pressable>
        <Animated.View style={[styles.dim, dim]} pointerEvents="none" />
      </View>
      {card.brand ? (
        <Animated.View style={[styles.tag, tagFade]} pointerEvents="none">
          <BrandTag brand={card.brand} />
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const Coverflow = forwardRef(function Coverflow({cards, onOpen, saved}, ref) {
  const reduced = useReducedMotion();
  const n = cards.length;
  const pos = useSharedValue(0);
  const drag = useSharedValue(0);

  const settle = useCallback(
    target => {
      pos.value = withTiming(target, {duration: reduced ? 0 : 600, easing: SLIDE});
    },
    [pos, reduced],
  );

  // Turn straight to card k (the property the overlay closed on), the short way round.
  useImperativeHandle(ref, () => ({
    show: k => {
      const cur = Math.round(pos.value);
      let d = (((k - cur) % n) + n) % n;
      if (d > n / 2) {
        d -= n;
      }
      pos.value = cur + d;
    },
  }));

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-10, 10])
        .failOffsetY([-12, 12])
        .onUpdate(e => {
          drag.value = e.translationX;
        })
        .onEnd(e => {
          const from = pos.value - drag.value / GAP;
          const base = Math.round(pos.value);
          const target = e.translationX < -50 ? base + 1 : e.translationX > 50 ? base - 1 : base;
          pos.value = from;
          drag.value = 0;
          pos.value = withTiming(target, {duration: reduced ? 0 : 600, easing: SLIDE});
        }),
    [drag, pos, reduced],
  );

  const onPress = k => {
    const cur = Math.round(pos.value);
    const front = (((cur % n) + n) % n);
    if (k === front) {
      onOpen(cards[k]);
      return;
    }
    let d = (((k - cur) % n) + n) % n;
    if (d > n / 2) {
      d -= n;
    }
    settle(cur + d);
  };

  return (
    <GestureDetector gesture={pan}>
      <View style={styles.car}>
        {cards.map((c, k) => (
          <CoverCard key={c.id || k} card={c} k={k} n={n} pos={pos} drag={drag} onPress={onPress} saved={saved} />
        ))}
      </View>
    </GestureDetector>
  );
});

function Grid({cards, onOpen, saved}) {
  return (
    <View style={styles.grid}>
      {cards.map(c => (
        <PressScale key={c.id} to={0.97} onPress={() => onOpen(c)} style={styles.rgc} accessibilityRole="button" accessibilityLabel={c.name}>
          <CardBody card={c} saved={saved} />
        </PressScale>
      ))}
    </View>
  );
}

export function RecommendedSection({props, state, onTap}) {
  const {forSale} = useProperties();
  const {openProperty, openListing} = useHomeNav();
  const saved = useSaved();
  const nav = useNavigation();
  const overlay = useOverlay();
  const flow = useRef(null);
  const cards = useMemo(() => recommendedOf(forSale, props.limit), [forSale, props.limit]);
  // Altaira keeps its own flagship screen, so it isn't one of the swipeable pages.
  const pages = useMemo(() => cards.filter(c => propertyTarget(c.raw).name === 'Property').map(c => c.raw), [cards]);
  const title = props.title || 'Recommended';

  if (state === 'coming_soon') {
    return <ComingSoon title={title} />;
  }
  if (!cards.length) {
    return null;
  }
  const open = c => {
    onTap?.(`property:${c.id}`);
    const at = pages.indexOf(c.raw);
    if (at < 0) {
      openProperty(c.raw);
      return;
    }
    // On close, the carousel shows the property the user ended on.
    const onExit = i => {
      const k = cards.findIndex(x => x.raw === pages[i]);
      if (k >= 0) {
        flow.current?.show(k);
      }
    };
    overlay.open('PropertyPeek', {list: pages, index: at, onExit}, nav);
  };
  const all = () => {
    onTap?.('listing');
    openListing();
  };
  const grid = props.variant === 'grid';
  return (
    <View>
      <SectionHead title={title} sub={grid ? null : 'Swipe to explore more properties'} action="View all" onAction={all} pill />
      <Reveal style={grid ? styles.pad : null}>
        {grid ? <Grid cards={cards} onOpen={open} saved={saved} /> : <Coverflow ref={flow} cards={cards} onOpen={open} saved={saved} />}
      </Reveal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  pad: {paddingHorizontal: spacing.gutter},
  car: {height: 404, overflow: 'hidden'}, // 12 more than the board's card row: room for the brand tag above the cards
  cc: {
    position: 'absolute',
    left: '50%',
    top: 18,
    width: CARD_W,
    height: CARD_H,
    marginLeft: -CARD_W / 2,
    borderRadius: 28,
    backgroundColor: '#19191C',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    shadowColor: '#000',
    shadowOpacity: 0.55,
    shadowRadius: 25,
    shadowOffset: {width: 0, height: 24},
  },
  clip: {flex: 1, borderRadius: 27, overflow: 'hidden'},
  tag: {position: 'absolute', right: 34, top: -11, zIndex: 5}, // `.pqt`
  dim: {...StyleSheet.absoluteFillObject, backgroundColor: '#000'},
  pqi: {flex: 1, minHeight: 0, overflow: 'hidden'},
  img: {width: '100%', height: '100%'},
  noImg: {backgroundColor: '#1E1E22'},
  city: {
    position: 'absolute',
    left: 12,
    top: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: colors.pillGlass,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    maxWidth: 200,
  },
  cityText: {fontFamily: fonts.bold, fontSize: 11, color: colors.white, includeFontPadding: false},
  pqb: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingTop: 14,
    paddingRight: 14,
    paddingBottom: 16,
    paddingLeft: 16,
    backgroundColor: '#19191C',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  name: {fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 22, letterSpacing: ls(-0.01, 18), color: colors.white, includeFontPadding: false},
  meta: {marginTop: 5, fontFamily: fonts.regular, fontSize: 11.5, color: '#8E8E93'},
  left: {marginTop: 6, fontFamily: fonts.bold, fontSize: 13, color: colors.periwinkle},
  heart: {width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2A2930'},
  heartOn: {backgroundColor: 'rgba(255,90,110,0.16)'},
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: 14},
  rgc: {
    width: '47%',
    flexGrow: 1,
    aspectRatio: 0.62,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#19191C',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
});

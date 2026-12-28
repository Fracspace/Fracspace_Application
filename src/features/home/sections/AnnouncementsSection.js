// `announcements`: the full-bleed header carousel (HomeV3B `.anx`). Slides
// come from GET /app/announcements (bundled launch slides until it answers).
// The app owns the frame: 470pt area, counter, progress ring, swipe, timer,
// text styles and CTA. Props: autoAdvanceSec (4–10, default 6).
//
// While the customer has a purchase in progress (switch `account.purchase`
// live and a case from GET /onboarding/me), the carousel gives way to one
// journey slide (board "B · Home · v3 · new customer (journey in progress)").
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Circle} from 'react-native-svg';
import {E, Icon, PressScale, Text, ViewportGate, colors, enterUp, fonts, ls} from '@ui';
import {slideSeconds, useAnnouncements} from '@sdui';
import {trackEvent} from '@services/analytics';
import {useHomeChrome} from '../components/HomeChrome';
import {SlideMedia} from '../components/SlideMedia';
import {Seal} from '../components/Seal';
import {useHomeNav, useProperties} from '../hooks';
import {findProperty} from '../logic';
import {useJourney} from '@features/journey';

const HERO_H = 458; // `.anx` height, header included (470 on the board; header moved up 12)
const BLEED = 140; // the art runs on under the next section and fades out
const RING_R = 22;
const RING_C = 2 * Math.PI * RING_R; // 138.2

const ACCENT = {periwinkle: '#A9B6E6', gold: colors.gold, coral: colors.negative, green: colors.positiveBright};

const ACircle = Animated.createAnimatedComponent(Circle);

// `.anxsh` + `.anx::after`: readable text over any media, fading into the page.
const SHADE = {
  dark: {
    colors: [colors.bgA(0.35), colors.bgA(0), colors.bgA(0), colors.bgA(0.5), colors.bgA(0.85), colors.bg, colors.bg],
    text: colors.white,
    sub: '#E4E4E7',
  },
  light: {
    colors: ['rgba(245,245,247,0.35)', 'rgba(245,245,247,0)', 'rgba(245,245,247,0)', 'rgba(245,245,247,0.55)', 'rgba(245,245,247,0.9)', colors.bg, colors.bg],
    text: colors.onInk,
    sub: '#3F3F46',
  },
};
const SHADE_AT = [0, 0.2, 0.4, 0.66, 0.84, 0.97, 1];
// The purchase header carries more text (kicker, title, three lines, next
// step, CTA) over the property's own photo, often bright: its dark band
// starts higher so all of it stays readable.
const JOURNEY_SHADE = [colors.bgA(0.35), colors.bgA(0), colors.bgA(0.15), colors.bgA(0.6), colors.bgA(0.82), colors.bgA(0.94), colors.bg, colors.bg];
const JOURNEY_SHADE_AT = [0, 0.16, 0.3, 0.44, 0.58, 0.74, 0.92, 1];

/**
 * One slide's media. The current slide fades in over .9s while the previous
 * one fades out (`.hs` opacity transition); the previous is then unmounted.
 * (Layout-animation `exiting` was not used: it can stall while the app is in
 * the background and leave the old slide on top.)
 */
function Layer({slide, on, durationMs, onFail}) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withTiming(on ? 1 : 0, {duration: 900, easing: E.ease});
  }, [on, v]);
  const a = useAnimatedStyle(() => ({opacity: v.value}));
  return (
    <Animated.View collapsable={false} style={[StyleSheet.absoluteFill, a]} pointerEvents="none">
      <SlideMedia media={slide.media} motion={slide.motion} active={on} durationMs={durationMs} onFail={onFail} />
    </Animated.View>
  );
}

/** `.anxk i`: the kicker's dot with a pulse ring (`anxp` 1.8s). */
function Pulse({color}) {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!reduced) {
      p.value = withRepeat(withTiming(1, {duration: 1800, easing: E.easeOut}), -1);
    }
    return () => cancelAnimation(p);
  }, [reduced, p]);
  const ring = useAnimatedStyle(() => ({opacity: 0.7 * (1 - p.value), transform: [{scale: 1 + (8 / 3.5) * p.value}]}));
  return (
    <View style={styles.dotWrap}>
      <Animated.View style={[styles.dot, {backgroundColor: color}, ring]} />
      <View style={[styles.dot, {backgroundColor: color}]} />
    </View>
  );
}

/** `.anxnext`: next button with the progress ring that times the slide. */
function NextButton({progress, color, onPress, label = 'Next announcement'}) {
  const props = useAnimatedProps(() => ({strokeDashoffset: RING_C * (1 - progress.value)}));
  return (
    <PressScale to={0.9} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.next}>
      <Svg width={48} height={48} style={StyleSheet.absoluteFill}>
        <Circle cx={24} cy={24} r={RING_R} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={2} />
        <ACircle
          cx={24}
          cy={24}
          r={RING_R}
          fill="none"
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeDasharray={[RING_C, RING_C]}
          animatedProps={props}
          transform="rotate(-90 24 24)"
        />
      </Svg>
      <Icon name="chevronRight" size={16} color={colors.white} />
    </PressScale>
  );
}

// Longest Home waits (first launch only) to learn whether to show the journey
// before it falls back to the announcements.
const HOLD_MS = 1500;

export function AnnouncementsSection(p) {
  const {hero, settled} = useJourney({whenLive: true});
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (settled) {
      return;
    }
    const t = setTimeout(() => setWaited(true), HOLD_MS);
    return () => clearTimeout(t);
  }, [settled]);
  if (hero) {
    return <JourneyHero hero={hero} />;
  }
  // Not known yet: keep the header's space empty rather than showing the
  // announcements and then swapping them for the journey.
  return settled || waited ? <AnnouncementsCarousel {...p} /> : <HeroHold />;
}

/** The header area, empty, while Home finds out what goes in it. */
function HeroHold() {
  const {setHero, topInset} = useHomeChrome();
  useEffect(() => {
    setHero(true);
    return () => setHero(false);
  }, [setHero]);
  return <View style={[styles.anx, {height: HERO_H + topInset}]} />;
}

/** `.jsteps i`: one step bar; the current one pulses periwinkle. */
function StepBar({kind}) {
  const reduced = useReducedMotion();
  const v = useSharedValue(1);
  useEffect(() => {
    if (kind === 'now' && !reduced) {
      v.value = withRepeat(withTiming(0.35, {duration: 800, easing: E.ease}), -1, true);
    }
    return () => cancelAnimation(v);
  }, [kind, reduced, v]);
  const a = useAnimatedStyle(() => ({opacity: v.value}));
  return (
    <View style={styles.seg}>
      {kind === 'done' ? <View style={[StyleSheet.absoluteFill, styles.segDone]} /> : null}
      {kind === 'now' ? <Animated.View style={[StyleSheet.absoluteFill, styles.segNow, a]} /> : null}
    </View>
  );
}

/** The journey slide: one case, its next step and what to do about it. */
function JourneyHero({hero}) {
  const {setHero, topInset} = useHomeChrome();
  const {navigate} = useHomeNav();
  const {all, forSale} = useProperties();
  const progress = useSharedValue(hero.progress);

  useEffect(() => {
    setHero(true);
    return () => setHero(false);
  }, [setHero]);
  useEffect(() => {
    progress.value = withTiming(hero.progress, {duration: 900, easing: E.out});
  }, [hero.progress, progress]);

  // The property's own photo, from the listing Home already loads.
  const image = useMemo(() => {
    const list = [...all, ...forSale];
    const p = (hero.propertyId && list.find(x => x?._id === hero.propertyId)) || findProperty(list, hero.title) || findProperty(list, hero.title.replace(/^fracspace\s+/i, ''));
    const url = p?.image?.Image1;
    return typeof url === 'string' && url ? {type: 'image', url, fallbackImage: null, focalPoint: null} : null;
  }, [all, forSale, hero.propertyId, hero.title]);

  const open = () => navigate(hero.open.name, hero.open.params);
  const onCta = () => {
    trackEvent('journey_home_cta_tap', {step: hero.current, target: hero.cta.to.name});
    navigate(hero.cta.to.name, hero.cta.to.params);
  };
  const amber = colors.goldDeep;

  return (
    <View style={[styles.anx, {height: HERO_H + topInset}]} accessibilityLabel="Your purchase">
      <ViewportGate style={[styles.media, {bottom: -BLEED}]}>
        {image ? <SlideMedia media={image} motion="ken-burns" active durationMs={12000} /> : null}
        <LinearGradient colors={JOURNEY_SHADE} locations={JOURNEY_SHADE_AT} style={StyleSheet.absoluteFill} pointerEvents="none" />
      </ViewportGate>

      <View style={styles.copy} pointerEvents="box-none">
        <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={`${hero.title}. ${hero.meta}. Next: ${hero.nextLabel}`} style={styles.jbody}>
          <Animated.View entering={enterUp(0, {dy: 16, duration: 900})} style={styles.text}>
            <View style={styles.kicker}>
              <Pulse color={amber} />
              <Text style={[styles.kickerText, {color: SHADE.dark.text}]} numberOfLines={1}>
                {hero.kicker}
              </Text>
            </View>
            <Text style={[styles.title, {color: SHADE.dark.text}]} numberOfLines={2}>
              {hero.title}
            </Text>
            <Text style={[styles.sub, styles.lift, {color: SHADE.dark.sub}]} numberOfLines={3}>
              {hero.meta}
            </Text>
          </Animated.View>
          <View style={styles.jnowWrap}>
            <Text style={[styles.jnow, styles.lift]} numberOfLines={1}>
              {'Next · '}
              <Text style={styles.jnowB}>{hero.nextLabel}</Text>
            </Text>
            <View style={styles.segs}>
              {hero.segs.map((k, i) => (
                <StepBar key={i} kind={k} />
              ))}
            </View>
          </View>
        </Pressable>
        <View style={styles.foot}>
          <PressScale to={0.95} onPress={onCta} accessibilityRole="button" style={styles.cta}>
            <Text style={styles.ctaText} numberOfLines={1}>
              {hero.cta.label}
            </Text>
            <Icon name="arrowRight" size={16} color={colors.onInk} />
          </PressScale>
          <View style={styles.pager}>
            <Text style={styles.count}>
              <Text style={[styles.countNow, {color: colors.white}]}>{String(hero.current).padStart(2, '0')}</Text>
              {`/ ${String(hero.total).padStart(2, '0')}`}
            </Text>
            <NextButton progress={progress} color={colors.white} onPress={open} label="Open my purchase" />
          </View>
        </View>
      </View>
    </View>
  );
}

function AnnouncementsCarousel({props, onTap}) {
  const {slides, version} = useAnnouncements();
  const {setHero, topInset, focused} = useHomeChrome();
  const {go} = useHomeNav();
  const [i, setI] = useState(0);
  const n = slides.length;
  const idx = n ? i % n : 0;
  const slide = slides[idx];
  const secs = slideSeconds(slide, props.autoAdvanceSec);
  const durationMs = secs * 1000;
  const progress = useSharedValue(0);
  const seen = useRef(new Set());

  // Tell Home the header now floats over the carousel (or not, when empty).
  useEffect(() => {
    setHero(n > 0);
    return () => setHero(false);
  }, [n, setHero]);

  // Keep the index valid when the slide list changes.
  useEffect(() => {
    if (i >= n && n) {
      setI(0);
    }
  }, [i, n]);

  // The slide we just left, kept for its fade-out, then dropped.
  const [leaving, setLeaving] = useState(null);
  const shownRef = useRef(null);
  useEffect(() => {
    const was = shownRef.current;
    shownRef.current = slide || null;
    if (!was || !slide || was.id === slide.id) {
      return;
    }
    setLeaving(was);
    const t = setTimeout(() => setLeaving(null), 950);
    return () => clearTimeout(t);
  }, [slide]);

  const step = useCallback(d => setI(k => (n ? (((k + d) % n) + n) % n : 0)), [n]);
  const next = useCallback(() => step(1), [step]);
  const prev = useCallback(() => step(-1), [step]);

  // The timer: the ring fills over the slide's duration, then the next slide.
  // Paused (and resumed) while Home isn't the visible screen. Time is kept on
  // the JS side: reading progress.value here right after a write returns a
  // stale UI-thread value and made slides skip.
  const clock = useRef({slideId: null, elapsed: 0});
  useEffect(() => {
    const c = clock.current;
    if (c.slideId !== slide?.id) {
      c.slideId = slide?.id;
      c.elapsed = 0;
    }
    if (!n || !focused) {
      cancelAnimation(progress);
      return;
    }
    const startedAt = Date.now();
    const left = Math.max(0, durationMs - c.elapsed);
    progress.value = c.elapsed / durationMs;
    progress.value = withTiming(1, {duration: left, easing: E.linear});
    const t = n > 1 ? setTimeout(next, left) : null;
    return () => {
      clearTimeout(t);
      cancelAnimation(progress);
      c.elapsed += Date.now() - startedAt;
    };
  }, [idx, slide?.id, n, focused, durationMs, next, progress]);

  // announcement_view, once per slide per visit.
  useEffect(() => {
    if (slide && focused && !seen.current.has(slide.id)) {
      seen.current.add(slide.id);
      trackEvent('announcement_view', {slide_id: slide.id, position: idx + 1, media_type: slide.media.type, announcements_version: version});
    }
  }, [slide, idx, focused, version]);

  const swipe = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-16, 16])
        .failOffsetY([-12, 12])
        .onEnd(e => {
          if (e.translationX < -50) {
            runOnJS(next)();
          } else if (e.translationX > 50) {
            runOnJS(prev)();
          }
        }),
    [next, prev],
  );

  if (!slide) {
    return null;
  }

  const tone = SHADE[slide.tone] || SHADE.dark;
  const accent = ACCENT[slide.accent] || ACCENT.periwinkle;
  const heroH = HERO_H + topInset;
  const light = slide.tone === 'light';

  const onCta = () => {
    trackEvent('announcement_cta_tap', {slide_id: slide.id, action: slide.cta.action});
    onTap?.(slide.cta.action);
    go(slide.cta.action);
  };
  const onFail = s => reason => trackEvent('announcement_media_fail', {slide_id: s.id, media_type: s.media.type, reason});

  return (
    <GestureDetector gesture={swipe}>
      <View style={[styles.anx, {height: heroH}]} accessibilityLabel="Announcements">
        <ViewportGate style={[styles.media, {bottom: -BLEED}]}>
          {leaving && leaving.id !== slide.id ? <Layer key={leaving.id} slide={leaving} on={false} durationMs={durationMs} /> : null}
          <Layer key={slide.id} slide={slide} on durationMs={durationMs} onFail={onFail(slide)} />
          <LinearGradient colors={tone.colors} locations={SHADE_AT} style={StyleSheet.absoluteFill} pointerEvents="none" />
        </ViewportGate>

        {slide.badge ? <Seal key={`seal-${slide.id}`} badge={slide.badge} active style={{top: 96 + topInset * 0.5}} /> : null}

        {/* `.hz`: tap the left / right of the art to step */}
        <Pressable style={[styles.hz, styles.hzL, {top: 80 + topInset}]} onPress={prev} accessibilityLabel="Previous announcement" />
        <Pressable style={[styles.hz, styles.hzR, {top: 80 + topInset}]} onPress={next} accessibilityLabel="Next announcement" />

        <View style={styles.copy} pointerEvents="box-none">
          <Animated.View key={slide.id} entering={enterUp(0, {dy: 16, duration: 900})} style={styles.text}>
            {slide.kicker ? (
              <View style={[styles.kicker, light && styles.kickerLight]}>
                <Pulse color={accent} />
                <Text style={[styles.kickerText, {color: tone.text}]} numberOfLines={1}>
                  {slide.kicker}
                </Text>
              </View>
            ) : null}
            <Text style={[styles.title, {color: tone.text}, light && styles.noShadow]} numberOfLines={2}>
              {slide.title}
            </Text>
            {slide.subtitle ? (
              <Text style={[styles.sub, {color: tone.sub}]} numberOfLines={3}>
                {slide.subtitle}
              </Text>
            ) : null}
          </Animated.View>
          <View style={styles.foot}>
            {slide.cta ? (
              <PressScale to={0.95} onPress={onCta} accessibilityRole="button" style={[styles.cta, light && styles.ctaLight]}>
                <Text style={[styles.ctaText, light && styles.ctaTextLight]} numberOfLines={1}>
                  {slide.cta.label}
                </Text>
                <Icon name="arrowRight" size={16} color={light ? colors.white : colors.onInk} />
              </PressScale>
            ) : (
              <View />
            )}
            {n > 1 ? (
              <View style={styles.pager}>
                <Text style={styles.count}>
                  <Text style={[styles.countNow, {color: tone.text}]}>{String(idx + 1).padStart(2, '0')}</Text>
                  {`/ ${String(n).padStart(2, '0')}`}
                </Text>
                <NextButton progress={progress} color={accent} onPress={next} />
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  anx: {backgroundColor: colors.bg, zIndex: 0},
  media: {position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden'},
  hz: {position: 'absolute', bottom: 180, width: '40%', zIndex: 2},
  hzL: {left: 0},
  hzR: {right: 0},
  copy: {position: 'absolute', left: 24, right: 24, bottom: 4, zIndex: 3, gap: 14},
  text: {alignItems: 'flex-start', gap: 10},
  kicker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 25,
    paddingLeft: 10,
    paddingRight: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    maxWidth: '100%',
  },
  kickerLight: {backgroundColor: 'rgba(17,17,19,0.08)', borderColor: 'rgba(17,17,19,0.2)'},
  kickerText: {fontFamily: fonts.extrabold, fontSize: 9.5, letterSpacing: ls(0.14, 9.5), textTransform: 'uppercase', includeFontPadding: false},
  dotWrap: {width: 7, height: 7},
  dot: {position: 'absolute', width: 7, height: 7, borderRadius: 3.5},
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 25,
    lineHeight: 27,
    letterSpacing: ls(-0.025, 25),
    maxWidth: 320,
    includeFontPadding: false,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowRadius: 24,
    textShadowOffset: {width: 0, height: 2},
  },
  noShadow: {textShadowRadius: 0},
  sub: {fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, maxWidth: 310},
  lift: {textShadowColor: 'rgba(0,0,0,0.55)', textShadowOffset: {width: 0, height: 1}, textShadowRadius: 6},
  jbody: {gap: 14},
  jnowWrap: {gap: 8},
  jnow: {fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: ls(0.14, 10), textTransform: 'uppercase', color: 'rgba(255,255,255,0.82)'},
  jnowB: {fontFamily: fonts.extrabold, fontSize: 10, color: colors.white, letterSpacing: ls(0.06, 10)},
  segs: {flexDirection: 'row', gap: 6, marginTop: 2},
  seg: {flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden'},
  segDone: {backgroundColor: colors.white},
  segNow: {backgroundColor: colors.periwinkle},
  foot: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12},
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: colors.ink,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 15,
    shadowOffset: {width: 0, height: 12},
    elevation: 6,
    flexShrink: 1,
  },
  ctaLight: {backgroundColor: colors.onInk},
  ctaText: {fontFamily: fonts.extrabold, fontSize: 13.5, color: colors.onInk, includeFontPadding: false},
  ctaTextLight: {color: colors.white},
  pager: {flexDirection: 'row', alignItems: 'center', gap: 12},
  count: {fontFamily: fonts.bold, fontSize: 11, letterSpacing: ls(0.08, 11), color: 'rgba(255,255,255,0.6)'},
  countNow: {fontFamily: fonts.extrabold, fontSize: 20, letterSpacing: ls(-0.01, 20)},
  next: {width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)'},
});

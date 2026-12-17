// `announcements`: the full-bleed header carousel (HomeV3B `.anx`). Slides
// come from GET /app/announcements (bundled launch slides until it answers).
// The app owns the frame: 470pt area, counter, progress ring, swipe, timer,
// text styles and CTA. Props: autoAdvanceSec (4–10, default 6).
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
import {useHomeNav} from '../hooks';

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
function NextButton({progress, color, onPress}) {
  const props = useAnimatedProps(() => ({strokeDashoffset: RING_C * (1 - progress.value)}));
  return (
    <PressScale to={0.9} onPress={onPress} accessibilityRole="button" accessibilityLabel="Next announcement" style={styles.next}>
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

export function AnnouncementsSection({props, onTap}) {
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

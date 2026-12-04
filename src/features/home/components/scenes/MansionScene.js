// Announcement scene "mansion" (HomeV3B `.anxv` slide 1): a night sky, the
// mansion drawn in light lines, windows warming up, a glowing pool.
import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import {Circle, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop} from 'react-native-svg';
import LinearGradient from 'react-native-linear-gradient';
import {E, kf, useLoop} from '@ui';
import {VbSvg, sliceFit, toPx} from './sceneFrame';

// [cx, cy, r, delay s] — the board's 34 `.g2tw` stars, split into 4 twinkle phases.
const STARS = [
  [129.8, 65.1, 1.2, 0.1], [313.9, 59.4, 1.2, 0.2], [197.8, 53.7, 0.9, 1.3], [99, 105.1, 0.7, 2.5], [55.8, 72.3, 1.2, 1.7],
  [32.9, 108.6, 0.7, 2.9], [27.2, 135.8, 0.9, 1.3], [210.1, 107.1, 1.2, 2.4], [76.9, 108.2, 1.2, 0.6], [46, 121.2, 1.2, 0.2],
  [86.2, 118, 0.9, 2.3], [182.3, 142.3, 0.9, 0.9], [303.9, 119.9, 0.7, 0.2], [121.1, 99.5, 0.9, 2.2], [116.5, 148, 0.7, 1.5],
  [71, 84.2, 0.9, 1.3], [365.9, 57.8, 1.2, 1.7], [333.9, 81.4, 1.2, 1.1], [193.8, 129.7, 0.7, 2.5], [359.5, 97.4, 1.2, 0.2],
  [280.5, 81, 1.2, 3], [314.1, 78.5, 0.9, 2.7], [138.4, 144.1, 0.9, 0.5], [53.3, 55.9, 0.9, 0.4], [101.6, 89.1, 0.9, 0.2],
  [176.2, 104.9, 0.7, 2.5], [329.7, 77.8, 0.9, 3], [262.6, 88, 0.7, 0.5], [75.2, 73.2, 0.7, 0], [317.5, 68.2, 0.9, 0],
  [165, 86.9, 1.2, 1], [56.4, 135.9, 1.2, 2], [283.7, 95.7, 1.2, 2.4], [155.2, 89.9, 0.7, 1.4],
];
const PHASES = [0, 0.75, 1.5, 2.25];
const starsFor = p => STARS.filter(([, , , d]) => Math.min(3, Math.floor(d / 0.75)) === PHASES.indexOf(p));

// `.g2ln` line drawing: [d, delay s]; each draws over 2.2s.
const LINES = [
  ['M20 292 H370', 0],
  ['M48 292 V222 H262 V292', 0.1],
  ['M118 222 V170 H340 V222 H262', 0.5],
  ['M104 168 H354', 0.8],
  ['M118 222 H48', 0.9],
  ['M150 170 V222 M190 170 V222 M230 170 V222 M300 170 V222', 1],
  ['M90 222 V292 M136 222 V292 M182 222 V292 M222 222 V292', 1.1],
  ['M262 292 H370 V250 H262', 1.2],
];
// `.g2win`: [x, y, w, h, delay s]; fade to .82 over 1.1s.
const WINDOWS = [
  [52, 226, 36, 62, 1.5], [94, 226, 40, 62, 1.6], [140, 226, 40, 62, 1.7], [186, 226, 34, 62, 1.9],
  [122, 174, 26, 46, 2], [154, 174, 34, 46, 2.1], [194, 174, 34, 46, 2.2], [234, 174, 64, 46, 2.3], [304, 174, 34, 46, 2.5],
];
const INTRO_MS = 3600; // last window (2.5s + 1.1s)

/** Length of an M/H/V path (the board used pathLength="1"; RN SVG needs real lengths). */
export function hvLength(d) {
  return hvSubpaths(d).reduce((n, sp) => n + sp.len, 0);
}

/**
 * An M/H/V path split into subpaths of straight segments, in viewBox units:
 * [{len, segs: [{x1, y1, x2, y2, len, at}]}] where `at` is the length drawn
 * before that segment within its subpath. Each subpath draws on its own, as a
 * dashed stroke restarts at every M.
 */
export function hvSubpaths(d) {
  const out = [];
  let cur = null;
  let x = 0;
  let y = 0;
  const re = /([MHV])\s*(-?[\d.]+)(?:\s+(-?[\d.]+))?/g;
  let m;
  while ((m = re.exec(d))) {
    const a = Number(m[2]);
    if (m[1] === 'M') {
      x = a;
      y = Number(m[3]);
      cur = {len: 0, segs: []};
      out.push(cur);
      continue;
    }
    const [x2, y2] = m[1] === 'H' ? [a, y] : [x, a];
    const len = Math.abs(x2 - x) + Math.abs(y2 - y);
    cur.segs.push({x1: x, y1: y, x2, y2, len, at: cur.len});
    cur.len += len;
    x = x2;
    y = y2;
  }
  return out;
}

const DY = -52; // the art's `translate(0 -52)`
const STROKE = 1.5;

/**
 * One straight segment of the line drawing, as a plain view that grows from
 * its start point. Animating the SVG's dash offset instead made Android redraw
 * the full-screen SVG bitmap every frame, which ran the app out of memory.
 */
function Seg({fit, seg, total, delay, t}) {
  const horiz = seg.y1 === seg.y2;
  const a = toPx(fit, Math.min(seg.x1, seg.x2), Math.min(seg.y1, seg.y2) + DY);
  const th = STROKE * fit.s;
  const span = seg.len * fit.s;
  const forward = horiz ? seg.x2 >= seg.x1 : seg.y2 >= seg.y1;
  const box = horiz
    ? {left: a.x - th / 2, top: a.y - th / 2, width: span + th, height: th}
    : {left: a.x - th / 2, top: a.y - th / 2, width: th, height: span + th};
  const origin = horiz ? (forward ? 'left' : 'right') : forward ? 'top' : 'bottom';
  const st = useAnimatedStyle(() => {
    const p = E.snap(Math.min(1, Math.max(0, (t.value - delay * 1000) / 2200)));
    const f = Math.min(1, Math.max(0, (p * total - seg.at) / seg.len));
    return {opacity: f > 0 ? 1 : 0, transform: [horiz ? {scaleX: f} : {scaleY: f}]};
  });
  return <Animated.View style={[styles.abs, styles.line, box, {borderRadius: th / 2, transformOrigin: origin}, st]} />;
}

function Win({fit, x, y, w, h, delay, t, mirror}) {
  const p0 = toPx(fit, x, (mirror ? 292 : y) + DY);
  const box = {left: p0.x, top: p0.y, width: w * fit.s, height: h * fit.s};
  const st = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (t.value - delay * 1000) / 1100));
    return {opacity: (mirror ? 0.08 : 0.82) * p};
  });
  return (
    <Animated.View style={[styles.abs, box, mirror && styles.mirror, st]}>
      {mirror ? null : <LinearGradient colors={['#FFE6B0', '#E6A35A']} style={StyleSheet.absoluteFill} />}
    </Animated.View>
  );
}

function Stars({fit, phase}) {
  const p = useLoop(3000, {delay: -phase * 1000});
  const a = useAnimatedStyle(() => ({opacity: kf(p.value, [[0, 0.25], [0.5, 1], [1, 0.25]], E.easeInOut)}));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, a]} pointerEvents="none">
      <VbSvg fit={fit} x={25} y={51} w={344} h={99}>
        {starsFor(phase).map(([cx, cy, r]) => (
          <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="#DDE3FF" />
        ))}
      </VbSvg>
    </Animated.View>
  );
}

/** The sky (the board's `g2sky` rect) and the moon. */
function Sky({fit}) {
  const top = toPx(fit, 0, 0);
  return (
    <>
      <LinearGradient
        colors={['#070A1C', '#151C44', '#111113']}
        locations={[0, 0.55, 1]}
        style={[styles.abs, {left: top.x, top: top.y, width: 390 * fit.s, height: 610 * fit.s}]}
      />
      <VbSvg fit={fit} x={299} y={48} w={45} h={43}>
        <Circle cx="318" cy="72" r="17" fill="#E8ECFF" />
        <Circle cx="326" cy="66" r="16" fill="#0B1029" />
      </VbSvg>
    </>
  );
}

function Pulse({duration, from, children}) {
  const p = useLoop(duration);
  const a = useAnimatedStyle(() => ({opacity: kf(p.value, [[0, 1], [0.5, from], [1, 1]], E.easeInOut)}));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, a]} pointerEvents="none">
      {children}
    </Animated.View>
  );
}

/** `active`: the slide is showing (replays the line drawing each time). */
export function MansionScene({active}) {
  const reduced = useReducedMotion();
  const [box, setBox] = useState(null);
  const fit = box ? sliceFit(box.w, box.h) : null;
  const t = useSharedValue(reduced ? INTRO_MS : 0);
  useEffect(() => {
    if (reduced) {
      t.value = INTRO_MS;
      return;
    }
    if (active) {
      t.value = 0;
      t.value = withTiming(INTRO_MS, {duration: INTRO_MS, easing: E.linear});
    }
    return () => cancelAnimation(t);
  }, [active, reduced, t]);

  return (
    <View
      style={[StyleSheet.absoluteFill, styles.clip]}
      pointerEvents="none"
      onLayout={e => setBox({w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height})}>
      {fit && <Sky fit={fit} />}
      {fit && PHASES.map(ph => <Stars key={ph} fit={fit} phase={ph} />)}
      {fit && (
        <Pulse duration={4000} from={0.6}>
          <VbSvg fit={fit} x={10} y={98} w={380} h={180}>
            <Defs>
              <RadialGradient id="g2glow" cx="0.5" cy="0.5" r="0.5">
                <Stop offset="0" stopColor="#FFD28A" stopOpacity={0.35} />
                <Stop offset="1" stopColor="#FFD28A" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Ellipse cx="200" cy="188" rx="190" ry="90" fill="url(#g2glow)" />
          </VbSvg>
        </Pulse>
      )}
      {/* the trees stay static SVG; windows and lines are animated views */}
      {fit && (
        <VbSvg fit={fit} x={21} y={147} w={26} h={94}>
          <G transform="translate(0 -52)">
            <Path d="M22 292 C26 240 30 214 34 200 C38 214 42 240 46 292 Z" fill="#0A0D1F" />
          </G>
        </VbSvg>
      )}
      {fit && (
        <VbSvg fit={fit} x={351} y={161} w={24} h={80}>
          <G transform="translate(0 -52)">
            <Path d="M352 292 C355 248 359 226 363 214 C367 226 371 248 374 292 Z" fill="#0A0D1F" />
          </G>
        </VbSvg>
      )}
      {fit && WINDOWS.map(([x, y, w, h, d]) => <Win key={`${x}-${y}`} fit={fit} x={x} y={y} w={w} h={h} delay={d} t={t} />)}
      {/* reflections (board: mirrored + blurred; RN: a faint flat glow) */}
      {fit && WINDOWS.slice(0, 4).map(([x, y, w, h, d]) => <Win key={`m${x}`} fit={fit} x={x} y={y} w={w} h={h} delay={d + 0.3} t={t} mirror />)}
      {fit &&
        LINES.map(([d, delay]) =>
          hvSubpaths(d).map((sp, i) =>
            sp.segs.map((seg, j) => <Seg key={`${d}-${i}-${j}`} fit={fit} seg={seg} total={sp.len} delay={delay} t={t} />),
          ),
        )}
      {fit && (
        <Pulse duration={3000} from={0.55 / 0.85}>
          <VbSvg fit={fit} x={261} y={243} w={110} h={11}>
            <Rect x="262" y="244" width="108" height="9" rx="2" fill="#9FB4FF" opacity={0.85} />
          </VbSvg>
        </Pulse>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  abs: {position: 'absolute'},
  clip: {overflow: 'hidden'},
  line: {backgroundColor: '#DDE3FF'},
  mirror: {backgroundColor: '#FFD28A'},
});

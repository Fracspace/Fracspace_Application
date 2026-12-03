// Announcement scene "mansion" (HomeV3B `.anxv` slide 1): a night sky, the
// mansion drawn in light lines, windows warming up, a glowing pool.
import React, {useEffect} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, {Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop} from 'react-native-svg';
import {E, kf, useLoop} from '@ui';

const APath = Animated.createAnimatedComponent(Path);
const ARect = Animated.createAnimatedComponent(Rect);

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
  let x = 0;
  let y = 0;
  let len = 0;
  const re = /([MHV])\s*(-?[\d.]+)(?:\s+(-?[\d.]+))?/g;
  let m;
  while ((m = re.exec(d))) {
    const a = Number(m[2]);
    if (m[1] === 'M') {
      x = a;
      y = Number(m[3]);
    } else if (m[1] === 'H') {
      len += Math.abs(a - x);
      x = a;
    } else {
      len += Math.abs(a - y);
      y = a;
    }
  }
  return len;
}

function Line({d, delay, t}) {
  const len = hvLength(d);
  const props = useAnimatedProps(() => {
    const p = Math.min(1, Math.max(0, (t.value - delay * 1000) / 2200));
    return {strokeDashoffset: len * (1 - E.snap(p))};
  });
  return (
    <APath d={d} stroke="#DDE3FF" strokeWidth={1.5} fill="none" strokeLinecap="round" strokeDasharray={[len, len]} animatedProps={props} />
  );
}

function Win({x, y, w, h, delay, t, mirror}) {
  const props = useAnimatedProps(() => {
    const p = Math.min(1, Math.max(0, (t.value - delay * 1000) / 1100));
    return {opacity: (mirror ? 0.08 : 0.82) * p};
  });
  return mirror ? (
    <ARect x={x} y={292} width={w} height={h} fill="#FFD28A" animatedProps={props} />
  ) : (
    <ARect x={x} y={y} width={w} height={h} fill="url(#g2wf)" animatedProps={props} />
  );
}

function Stars({phase}) {
  const p = useLoop(3000, {delay: -phase * 1000});
  const a = useAnimatedStyle(() => ({opacity: kf(p.value, [[0, 0.25], [0.5, 1], [1, 0.25]], E.easeInOut)}));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, a]} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 610" preserveAspectRatio="xMidYMid slice">
        {starsFor(phase).map(([cx, cy, r]) => (
          <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="#DDE3FF" />
        ))}
      </Svg>
    </Animated.View>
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
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 610" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="g2sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#070A1C" />
            <Stop offset="0.55" stopColor="#151C44" />
            <Stop offset="1" stopColor="#111113" />
          </LinearGradient>
          <LinearGradient id="g2wf" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFE6B0" />
            <Stop offset="1" stopColor="#E6A35A" />
          </LinearGradient>
        </Defs>
        <Rect width="390" height="610" fill="url(#g2sky)" />
        <Circle cx="318" cy="72" r="17" fill="#E8ECFF" />
        <Circle cx="326" cy="66" r="16" fill="#0B1029" />
      </Svg>
      {PHASES.map(ph => (
        <Stars key={ph} phase={ph} />
      ))}
      <Pulse duration={4000} from={0.6}>
        <Svg width="100%" height="100%" viewBox="0 0 390 610" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <RadialGradient id="g2glow" cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0" stopColor="#FFD28A" stopOpacity={0.35} />
              <Stop offset="1" stopColor="#FFD28A" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx="200" cy="188" rx="190" ry="90" fill="url(#g2glow)" />
        </Svg>
      </Pulse>
      <Svg width="100%" height="100%" viewBox="0 0 390 610" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="g2wf" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFE6B0" />
            <Stop offset="1" stopColor="#E6A35A" />
          </LinearGradient>
        </Defs>
        <G transform="translate(0 -52)">
          <Path d="M22 292 C26 240 30 214 34 200 C38 214 42 240 46 292 Z" fill="#0A0D1F" />
          <Path d="M352 292 C355 248 359 226 363 214 C367 226 371 248 374 292 Z" fill="#0A0D1F" />
          {WINDOWS.map(([x, y, w, h, d]) => (
            <Win key={`${x}-${y}`} x={x} y={y} w={w} h={h} delay={d} t={t} />
          ))}
          {/* reflections (board: mirrored + blurred; RN: a faint flat glow) */}
          {WINDOWS.slice(0, 4).map(([x, y, w, h, d]) => (
            <Win key={`m${x}`} x={x} y={y} w={w} h={h} delay={d + 0.3} t={t} mirror />
          ))}
          {LINES.map(([d, delay]) => (
            <Line key={d} d={d} delay={delay} t={t} />
          ))}
        </G>
      </Svg>
      <Pulse duration={3000} from={0.55 / 0.85}>
        <Svg width="100%" height="100%" viewBox="0 0 390 610" preserveAspectRatio="xMidYMid slice">
          <Rect x="262" y="244" width="108" height="9" rx="2" fill="#9FB4FF" opacity={0.85} />
        </Svg>
      </Pulse>
    </View>
  );
}

// The passport booklet at the top of PassportV2B: navy cover with guilloche
// rings, a holographic spine, a moving shine and a gold globe medallion.
// Left out (no backend source, product decision 3 Dec 2026): the tier pill
// ("VOYAGER"), the stamp target ("/ 5") and the passport number ("FS-[ID]").
import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import MaskedView from '@react-native-masked-view/masked-view';
import Svg, {Circle, Defs, Ellipse, G, Path, Polyline, RadialGradient, Rect, Stop} from 'react-native-svg';
import {Sheen, Text, fonts, kf, ls, useLoop} from '@ui';

const H = 258;
const GOLD = ['#B8903F', '#F5F5F7', '#C9A24A', '#FFFFFF', '#B8903F'];
const GOLD_AT = [0, 0.32, 0.52, 0.72, 1];
const HOLO = ['#F6C7E8', '#BFE3FF', '#CFF5D8', '#FFE7B0', '#F6C7E8', '#BFE3FF', '#CFF5D8', '#FFE7B0', '#F6C7E8'];

/** `background-clip: text` gold: the text is a mask over a gradient. */
function GoldText({style, children}) {
  const label = <Text style={style}>{children}</Text>;
  return (
    <MaskedView maskElement={label}>
      <LinearGradient colors={GOLD} locations={GOLD_AT} start={{x: 0, y: 0.4}} end={{x: 1, y: 0.6}}>
        <Text style={[style, styles.invisible]}>{children}</Text>
      </LinearGradient>
    </MaskedView>
  );
}

/** Sine guide lines near the bottom (the board's polylines). */
function waves(w) {
  return [211, 222, 233].map((base, k) => {
    const pts = [];
    for (let x = 0; x <= w; x += 4) {
      pts.push(`${x},${(base + 3 * Math.sin(x / 9.5 + k * 1.3)).toFixed(1)}`);
    }
    return pts.join(' ');
  });
}

function Guilloche({w}) {
  const cx = w - 82;
  return (
    <Svg width={w} height={H} style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id="pcov" cx="22%" cy="12%" rx="120%" ry="90%">
          <Stop offset="0" stopColor="#1A2152" />
          <Stop offset="0.32" stopColor="#121842" />
          <Stop offset="0.6" stopColor="#0C1033" />
          <Stop offset="1" stopColor="#07091C" />
        </RadialGradient>
      </Defs>
      <Rect width={w} height={H} fill="url(#pcov)" />
      <G fill="none" stroke="#DEDEDE" strokeWidth={0.6} strokeOpacity={0.32}>
        {Array.from({length: 15}, (_, i) => (
          <Ellipse key={i} cx={cx} cy={112} rx={96} ry={30} transform={`rotate(${i * 12} ${cx} 112)`} />
        ))}
      </G>
      <G fill="none" stroke="#DEDEDE" strokeWidth={0.6} strokeOpacity={0.45}>
        {Array.from({length: 12}, (_, i) => (
          <Ellipse key={i} cx={cx} cy={112} rx={58} ry={20} transform={`rotate(${7 + i * 15} ${cx} 112)`} />
        ))}
      </G>
      <Circle cx={cx} cy={112} r={104} fill="none" stroke="#DEDEDE" strokeOpacity={0.35} strokeWidth={0.8} strokeDasharray="1 4" />
      <G fill="none" stroke="#DEDEDE" strokeWidth={0.5} strokeOpacity={0.18}>
        {waves(w).map((p, i) => (
          <Polyline key={i} points={p} />
        ))}
      </G>
      <Rect x={24} y={10} width={w - 34} height={238} rx={16} fill="none" stroke="#DEDEDE" strokeOpacity={0.55} strokeWidth={1} />
      <Rect x={28} y={14} width={w - 42} height={230} rx={13} fill="none" stroke="#DEDEDE" strokeOpacity={0.25} strokeWidth={0.6} />
    </Svg>
  );
}

/** `.holo`: the spine's rainbow foil, scrolling (6s linear). */
function Holo() {
  const p = useLoop(6000);
  const a = useAnimatedStyle(() => ({transform: [{translateY: kf(p.value, [[0, 0], [1, -H * 2]])}]}));
  return (
    <View style={styles.holo} pointerEvents="none">
      <Animated.View style={[styles.holoTrack, a]}>
        <LinearGradient colors={HOLO} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.35)']} start={{x: 0.5, y: 0.5}} end={{x: 1, y: 0.5}} style={StyleSheet.absoluteFill} />
    </View>
  );
}

function Medallion() {
  return (
    <View style={styles.medal}>
      <Svg width={80} height={80} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="pmed" cx="35%" cy="30%" r="70%">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.45" stopColor="#D8B76A" />
            <Stop offset="1" stopColor="#9C7A35" />
          </RadialGradient>
        </Defs>
        <Circle cx={40} cy={40} r={40} fill="url(#pmed)" />
      </Svg>
      <Svg width={50} height={50} viewBox="0 0 40 40">
        <G fill="none" stroke="#7F95FF" strokeWidth={1.3}>
          <Circle cx={20} cy={20} r={16} />
          <Ellipse cx={20} cy={20} rx={7} ry={16} />
          <Path d="M4 20h32M6.5 12h27M6.5 28h27M20 4v32" />
        </G>
      </Svg>
    </View>
  );
}

export function PassportCover({holder, stampCount}) {
  const [w, setW] = useState(0);
  return (
    <View style={styles.wrap} accessible accessibilityLabel={`Co-own Passport${holder ? `, ${holder}` : ''}, ${stampCount} stamp${stampCount === 1 ? '' : 's'}`}>
      <View style={styles.page2} />
      <View style={styles.page1} />
      <View style={styles.cover} onLayout={e => setW(e.nativeEvent.layout.width)}>
        {w > 0 ? <Guilloche w={w} /> : null}
        <Holo />
        <Sheen duration={3600} delay={400} rgb="255,255,255" alpha={0.14} band={[0.4, 0.5, 0.6]} angle={108} from={-1.2} to={1.2} />
        <Medallion />
        <View style={styles.body}>
          <GoldText style={styles.brand}>FRACSPACE</GoldText>
          <View style={styles.titleBlock}>
            <Text style={styles.kicker}>CO-OWNER</Text>
            <GoldText style={styles.title}>Passport</GoldText>
            <Text style={styles.sub}>Your journey across every home you co-own</Text>
          </View>
          <View style={styles.stats}>
            {holder ? (
              <View style={styles.statWide}>
                <Text style={styles.statLabel}>HOLDER</Text>
                <Text style={styles.statValue} numberOfLines={1}>
                  {holder}
                </Text>
              </View>
            ) : null}
            <View style={styles.stat}>
              <Text style={styles.statLabel}>STAMPS</Text>
              <Text style={styles.statValue}>{stampCount}</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  invisible: {opacity: 0},
  wrap: {paddingBottom: 14},
  page2: {position: 'absolute', left: 18, right: 18, bottom: 0, height: 40, borderBottomLeftRadius: 18, borderBottomRightRadius: 18, backgroundColor: '#141829'},
  page1: {position: 'absolute', left: 9, right: 9, bottom: 7, height: 40, borderBottomLeftRadius: 20, borderBottomRightRadius: 20, backgroundColor: '#181D35'},
  cover: {
    height: H,
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
    borderTopRightRadius: 26,
    borderBottomRightRadius: 26,
    overflow: 'hidden',
    backgroundColor: '#0C1033',
    shadowColor: '#000',
    shadowOpacity: 0.42,
    shadowRadius: 23,
    shadowOffset: {width: 0, height: 26},
    elevation: 14,
    zIndex: 14,
  },
  holo: {position: 'absolute', left: 0, top: 0, bottom: 0, width: 14, opacity: 0.55, overflow: 'hidden'},
  holoTrack: {position: 'absolute', left: 0, right: 0, top: 0, height: H * 3},
  medal: {
    position: 'absolute',
    right: 42,
    top: 72,
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 9,
    shadowOffset: {width: 0, height: 6},
    elevation: 6,
  },
  body: {flex: 1, paddingTop: 24, paddingRight: 26, paddingBottom: 18, paddingLeft: 40, justifyContent: 'space-between'},
  brand: {fontFamily: fonts.semibold, fontSize: 10, lineHeight: 13, letterSpacing: ls(0.34, 10), includeFontPadding: false},
  titleBlock: {maxWidth: 180},
  kicker: {fontFamily: fonts.medium, fontSize: 10, letterSpacing: ls(0.2, 10), color: 'rgba(243,222,158,0.75)'},
  title: {fontFamily: fonts.semibold, fontSize: 34, lineHeight: 38, letterSpacing: ls(-0.03, 34), marginTop: 4, includeFontPadding: false},
  sub: {fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: 'rgba(255,255,255,0.72)', marginTop: 6},
  stats: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  statWide: {flex: 1.3},
  stat: {flex: 1},
  statLabel: {fontFamily: fonts.regular, fontSize: 8, letterSpacing: ls(0.16, 8), color: 'rgba(243,222,158,0.75)'},
  statValue: {fontFamily: fonts.semibold, fontSize: 12, letterSpacing: ls(0.04, 12), color: '#FFFFFF', marginTop: 3},
});

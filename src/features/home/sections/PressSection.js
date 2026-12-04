// `press`: "Recognised by" logo marquee (HomeV3B `.mq`), scrolling left in a
// 26s loop with faded edges. No props. Names come from GET /app/press (the
// bundled list until it is published); logos are not drawn yet.
import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import {Text, ViewportGate, colors, fonts, ls, spacing, useLoop} from '@ui';
import {usePress} from '../stores';

function Track({names}) {
  const [w, setW] = useState(0);
  const p = useLoop(26000, {active: w > 0});
  const a = useAnimatedStyle(() => ({transform: [{translateX: -w * p.value}]}));
  const row = key => (
    <View key={key} style={styles.set} onLayout={key === 'a' ? e => setW(e.nativeEvent.layout.width) : undefined}>
      {names.map(n => (
        <View key={n} style={styles.rg}>
          <Text style={styles.rgText} numberOfLines={1}>
            {n}
          </Text>
        </View>
      ))}
    </View>
  );
  return <Animated.View style={[styles.track, a]}>{[row('a'), row('b')]}</Animated.View>;
}

export function PressSection() {
  const names = usePress().map(p => p.name);
  if (!names.length) {
    return null;
  }
  return (
    <View>
      <Text style={styles.label}>Recognised by</Text>
      <ViewportGate style={styles.mq}>
        <Track names={names} />
        <LinearGradient colors={[colors.bg, colors.bgA(0)]} start={{x: 0, y: 0}} end={{x: 1, y: 0}} style={[styles.edge, styles.left]} pointerEvents="none" />
        <LinearGradient colors={[colors.bgA(0), colors.bg]} start={{x: 0, y: 0}} end={{x: 1, y: 0}} style={[styles.edge, styles.right]} pointerEvents="none" />
      </ViewportGate>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    paddingHorizontal: spacing.gutter,
    fontFamily: fonts.semibold,
    fontSize: 10.5,
    letterSpacing: ls(0.08, 10.5),
    color: colors.label,
    textTransform: 'uppercase',
  },
  mq: {marginTop: 12, overflow: 'hidden'},
  track: {flexDirection: 'row', paddingVertical: 2},
  set: {flexDirection: 'row', gap: 10, paddingRight: 10},
  rg: {
    height: 46,
    paddingHorizontal: 18,
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#1E1E22',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  rgText: {fontFamily: fonts.extrabold, fontSize: 13.5, letterSpacing: ls(0.01, 13.5), color: colors.navText, includeFontPadding: false},
  edge: {position: 'absolute', top: 0, bottom: 0, width: '8%'},
  left: {left: 0},
  right: {right: 0},
});

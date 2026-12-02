import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {FadeInUp, useAnimatedStyle} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import {E, Text, colors, fonts, kf, useLoop} from '@ui';
import {inr} from '@utils/money';
import {WINDOW_MS, clock} from '../logic';

const GREY = '#A7A7A7';

function PulseDot() {
  const p = useLoop(1600);
  const ring = useAnimatedStyle(() => ({opacity: kf(p.value, [[0, 0.6], [1, 0]], E.easeOut), transform: [{scale: kf(p.value, [[0, 1], [1, 3.2]], E.easeOut)}]}));
  return (
    <View style={styles.dotWrap}>
      <Animated.View style={[styles.dot, styles.ring, ring]} />
      <View style={styles.dot} />
    </View>
  );
}

/**
 * `.prog`: a withdrawal is inside its 48-hour window. Shows how much is left
 * and a live countdown; calls `onEnd` when the window closes.
 */
export function LimitBanner({win, onEnd}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const ms = Math.max(0, win.endsAt - now);
  useEffect(() => {
    if (ms === 0) {
      onEnd?.();
    }
  }, [ms, onEnd]);
  const [hh, mm, ss] = clock(ms);
  const pct = Math.max(0, Math.min(1, ms / WINDOW_MS));

  return (
    <Animated.View entering={FadeInUp.duration(450)} style={styles.card} accessibilityRole="summary" accessibilityLabel={`Withdrawal in progress. ${inr(win.left)} left. ${hh} hours ${mm} minutes left.`}>
      <View style={styles.row}>
        <View style={styles.status}>
          <PulseDot />
          <Text style={styles.kicker}>IN PROGRESS</Text>
        </View>
        <Text variant="caption">{inr(win.requested)} requested</Text>
      </View>
      <Text style={styles.copy}>
        You can withdraw <Text style={styles.strong}>{inr(win.left)}</Text> more in the next 48 hrs
      </Text>
      <View style={[styles.row, styles.mt12]}>
        <Text variant="label">Time left</Text>
        <View style={styles.clock}>
          {[hh, mm, ss].map((v, i) => (
            <React.Fragment key={i}>
              {i > 0 && <Text style={styles.colon}>:</Text>}
              <View style={styles.seg}>
                <Text style={styles.segText}>{v}</Text>
              </View>
            </React.Fragment>
          ))}
        </View>
      </View>
      <View style={styles.bar}>
        <LinearGradient colors={[GREY, colors.white]} start={{x: 0, y: 0}} end={{x: 1, y: 0}} style={[styles.fill, {width: `${pct * 100}%`}]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {marginHorizontal: 20, marginTop: 18, padding: 16, borderRadius: 22, backgroundColor: '#121212', borderWidth: 1, borderColor: 'rgba(167,167,167,0.25)'},
  row: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  mt12: {marginTop: 12},
  status: {flexDirection: 'row', alignItems: 'center', gap: 8},
  dotWrap: {width: 7, height: 7},
  dot: {position: 'absolute', width: 7, height: 7, borderRadius: 4, backgroundColor: GREY},
  ring: {backgroundColor: 'rgba(167,167,167,0.6)'},
  kicker: {fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: 1.47, color: GREY},
  copy: {fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 20, color: colors.textSoft, marginTop: 10},
  strong: {fontFamily: fonts.bold, color: colors.white},
  clock: {flexDirection: 'row', alignItems: 'center', gap: 4},
  seg: {minWidth: 40, height: 36, paddingHorizontal: 6, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1D1D20', borderWidth: 1, borderColor: 'rgba(167,167,167,0.2)'},
  segText: {fontFamily: fonts.extrabold, fontSize: 18, color: colors.white, fontVariant: ['tabular-nums']},
  colon: {fontFamily: fonts.extrabold, fontSize: 16, color: GREY},
  bar: {height: 4, borderRadius: 2, backgroundColor: colors.whiteA(0.08), marginTop: 14, overflow: 'hidden'},
  fill: {height: 4, borderRadius: 2},
});

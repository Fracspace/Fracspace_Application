import React, {useEffect, useState} from 'react';
import {Image, Pressable, StyleSheet, View} from 'react-native';
import Animated, {FadeIn, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {E, GlassCard, Icon, Text, colors, fonts, radii} from '@ui';
import {inr} from '@utils/money';

const SHOWN = 2;

/** `.qcard`: one quarter's total earnings and the properties that paid out. */
export function QuarterCard({q}) {
  const [open, setOpen] = useState(false);
  const r = useSharedValue(0);
  useEffect(() => {
    r.value = withTiming(open ? 1 : 0, {duration: 400, easing: E.spring});
  }, [open, r]);
  const chev = useAnimatedStyle(() => ({transform: [{rotate: `${r.value * 180}deg`}]}));
  const rows = open ? q.properties : q.properties.slice(0, SHOWN);

  return (
    <GlassCard radius={22} inset>
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text variant="label">Quarter</Text>
          <Text style={styles.qname}>{q.name}</Text>
        </View>
        <View style={styles.right}>
          <Text variant="label">Total earnings</Text>
          <Text style={styles.total}>{inr(q.total)}</Text>
        </View>
      </View>
      {rows.map(p => (
        <Animated.View key={p.key} entering={FadeIn.duration(300)} style={styles.row}>
          <View style={styles.img}>{p.image ? <Image source={{uri: p.image}} style={StyleSheet.absoluteFill} /> : null}</View>
          <Text style={styles.pname} numberOfLines={2}>
            {p.name}
          </Text>
          <View style={[styles.state, q.withdrawn && styles.stateDone]}>
            <Text style={[styles.stateText, q.withdrawn && styles.stateTextDone]}>{q.withdrawn ? 'Withdrawn' : 'Yet to withdraw'}</Text>
          </View>
        </Animated.View>
      ))}
      {q.properties.length > SHOWN && (
        <Pressable style={styles.vm} onPress={() => setOpen(o => !o)} accessibilityRole="button" accessibilityState={{expanded: open}}>
          <Text style={styles.vmText}>{open ? 'Show less' : 'View more'}</Text>
          <Animated.View style={chev}>
            <Icon name="chevronDown" size={16} color={colors.white} strokeWidth={2.4} />
          </Animated.View>
        </Pressable>
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingTop: 16, paddingHorizontal: 16, paddingBottom: 12},
  qname: {fontFamily: fonts.bold, fontSize: 15, color: colors.text, marginTop: 3},
  right: {alignItems: 'flex-end'},
  total: {fontFamily: fonts.extrabold, fontSize: 18, color: colors.positive, marginTop: 3},
  row: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: colors.hairline},
  img: {width: 48, height: 48, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.bgRaised},
  pname: {flex: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.text},
  state: {height: 22, paddingHorizontal: 8, borderRadius: radii.pill, justifyContent: 'center', backgroundColor: 'rgba(167,167,167,0.12)', borderWidth: 1, borderColor: 'rgba(167,167,167,0.3)'},
  stateDone: {backgroundColor: 'rgba(110,231,160,0.1)', borderColor: 'rgba(110,231,160,0.3)'},
  stateText: {fontFamily: fonts.bold, fontSize: 10, color: '#A7A7A7'},
  stateTextDone: {color: colors.positiveBright},
  vm: {height: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderTopWidth: 1, borderTopColor: colors.hairline},
  vmText: {fontFamily: fonts.bold, fontSize: 13, color: colors.white},
});

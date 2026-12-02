import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {E} from '../motion';
import {colors, fonts, radii} from '../theme';
import {Text} from '../primitives/Text';

/**
 * `.mtab`: 2+ equal tabs in a rounded track with a light pill that slides to
 * the selected one (spring). `options` = [{key, label}].
 */
export function SegmentedTabs({options, value, onChange, style}) {
  const [w, setW] = useState(0);
  const index = Math.max(0, options.findIndex(o => o.key === value));
  const x = useSharedValue(index);
  useEffect(() => {
    x.value = withTiming(index, {duration: 550, easing: E.spring});
  }, [index, x]);
  const seg = w ? (w - 8) / options.length : 0;
  const pill = useAnimatedStyle(() => ({transform: [{translateX: x.value * seg}]}));

  return (
    <View style={[styles.track, style]} onLayout={e => setW(e.nativeEvent.layout.width)} accessibilityRole="tablist">
      {seg > 0 && <Animated.View style={[styles.pill, {width: seg}, pill]} />}
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            style={styles.tab}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityState={{selected: on}}>
            <Text style={[styles.label, {color: on ? colors.onInk : colors.navText}]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {flexDirection: 'row', padding: 4, borderRadius: radii.md, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: colors.borderSoft},
  pill: {position: 'absolute', top: 4, left: 4, bottom: 4, borderRadius: 14, backgroundColor: colors.ink},
  tab: {flex: 1, height: 44, alignItems: 'center', justifyContent: 'center'},
  label: {fontFamily: fonts.bold, fontSize: 13},
});

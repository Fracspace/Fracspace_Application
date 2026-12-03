import React, {useEffect} from 'react';
import {Pressable, StyleSheet} from 'react-native';
import Animated, {interpolateColor, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {E} from '../motion';
import {colors} from '../theme';

// Plain strings: worklets run on the UI thread and can't call colors.whiteA().
const TRACK_OFF = colors.whiteA(0.14);
const TRACK_ON = colors.periwinkle;

/** `.sw`: 44×26 toggle, periwinkle when on, springy knob. */
export function Switch({value, onValueChange, disabled, accessibilityLabel}) {
  const p = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(value ? 1 : 0, {duration: 350, easing: E.spring});
  }, [value, p]);
  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(Math.min(Math.max(p.value, 0), 1), [0, 1], [TRACK_OFF, TRACK_ON]),
  }));
  const knob = useAnimatedStyle(() => ({transform: [{translateX: p.value * 18}]}));
  return (
    <Pressable
      onPress={() => !disabled && onValueChange?.(!value)}
      accessibilityRole="switch"
      accessibilityState={{checked: value, disabled}}
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}>
      <Animated.View style={[styles.track, track, disabled && styles.off]}>
        <Animated.View style={[styles.knob, knob]} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {width: 44, height: 26, borderRadius: 13},
  knob: {
    position: 'absolute',
    top: 3,
    left: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.white,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 3,
    shadowOffset: {width: 0, height: 2},
    elevation: 2,
  },
  off: {opacity: 0.4},
});

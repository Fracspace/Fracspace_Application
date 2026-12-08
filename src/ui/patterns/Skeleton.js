import React, {createContext, useContext} from 'react';
import {StyleSheet, View, useWindowDimensions} from 'react-native';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import {useLoop} from '../motion';

// Loading placeholders in the shape of the content (`.rxsk`): dark blocks
// with one sheen sweeping across them all together.
//   <Skeleton>
//     <Bone style={{width: '60%', height: 14}} />
//   </Skeleton>
// Every Bone inside one Skeleton shares a single loop, so the sheen lines up.

const Sweep = createContext(null);
const BASE = '#1E1E22';
const BAND = ['#1E1E22', '#2A2A30', '#1E1E22'];

export function Skeleton({style, children, accessibilityLabel = 'Loading'}) {
  const p = useLoop(1100);
  return (
    <Sweep.Provider value={p}>
      <View style={style} accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel} pointerEvents="none">
        {children}
      </View>
    </Sweep.Provider>
  );
}

/** One placeholder block. Size and shape come from `style` (width, height, borderRadius). */
export function Bone({style}) {
  const p = useContext(Sweep);
  const {width: w} = useWindowDimensions();
  const band = useAnimatedStyle(() => ({transform: [{translateX: -w + (p ? p.value : 0) * 2 * w}]}));
  return (
    <View style={[styles.bone, style]}>
      <Animated.View style={[styles.band, {width: w}, band]}>
        <LinearGradient colors={BAND} start={{x: 0, y: 0}} end={{x: 1, y: 0}} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  bone: {borderRadius: 8, backgroundColor: BASE, overflow: 'hidden'},
  band: {position: 'absolute', top: 0, bottom: 0, left: 0},
});

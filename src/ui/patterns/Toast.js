import React, {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {E} from '../motion';
import {colors, fonts, radii} from '../theme';
import {Text} from '../primitives/Text';

// `.toast`: light pill that drops in near the top. Optional action (Undo).
//   const toast = useToast();
//   toast('All marked as read');
//   toast('Removed from saved', {action: {label: 'Undo', onPress: undo}, duration: 3500});

const ToastCtx = createContext(() => {});

export const useToast = () => useContext(ToastCtx);

export function ToastProvider({children}) {
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState(null);
  const timer = useRef(null);
  const p = useSharedValue(0);

  const hide = useCallback(() => {
    p.value = withTiming(0, {duration: 250});
    timer.current = setTimeout(() => setMsg(null), 260);
  }, [p]);

  const show = useCallback(
    (text, {action, duration = 1500} = {}) => {
      clearTimeout(timer.current);
      setMsg({text, action});
      p.value = withTiming(1, {duration: 500, easing: E.spring});
      timer.current = setTimeout(hide, duration);
    },
    [p, hide],
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  const a = useAnimatedStyle(() => ({opacity: Math.min(1, p.value * 1.5), transform: [{translateY: (1 - p.value) * -20}]}));
  const value = useMemo(() => show, [show]);

  return (
    <ToastCtx.Provider value={value}>
      {children}
      {msg && (
        <View style={[styles.wrap, {top: insets.top + 64}]} pointerEvents="box-none">
          <Animated.View style={[styles.toast, a]} accessibilityLiveRegion="polite" accessibilityRole="alert">
            <Text style={styles.text}>{msg.text}</Text>
            {msg.action && (
              <Pressable
                hitSlop={8}
                onPress={() => {
                  msg.action.onPress();
                  hide();
                }}
                accessibilityRole="button">
                <Text style={[styles.text, styles.action]}>{msg.action.label}</Text>
              </Pressable>
            )}
          </Animated.View>
        </View>
      )}
    </ToastCtx.Provider>
  );
}

const styles = StyleSheet.create({
  wrap: {position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 55},
  toast: {flexDirection: 'row', alignItems: 'center', gap: 12, height: 40, paddingHorizontal: 16, borderRadius: radii.pill, backgroundColor: colors.ink},
  text: {fontFamily: fonts.bold, fontSize: 13, color: colors.onInk},
  action: {textDecorationLine: 'underline'},
});

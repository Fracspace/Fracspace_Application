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
// `paused` (the app passes "offline": its offline screen covers toasts): the
// latest toast waits, and shows for its full time once `paused` ends.

const ToastCtx = createContext(() => {});

export const useToast = () => useContext(ToastCtx);

export function ToastProvider({children, paused = false}) {
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState(null);
  const timer = useRef(null);
  const last = useRef(null); // [text, opts] on screen now
  const pending = useRef(null); // [text, opts] held while paused
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const p = useSharedValue(0);

  const hide = useCallback(() => {
    p.value = withTiming(0, {duration: 250});
    timer.current = setTimeout(() => {
      last.current = null;
      setMsg(null);
    }, 260);
  }, [p]);

  const show = useCallback(
    (text, opts = {}) => {
      const {action, duration = 1500} = opts;
      if (pausedRef.current) {
        pending.current = [text, opts];
        return;
      }
      clearTimeout(timer.current);
      last.current = [text, opts];
      setMsg({text, action});
      p.value = withTiming(1, {duration: 500, easing: E.spring});
      timer.current = setTimeout(hide, duration);
    },
    [p, hide],
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (paused) {
      // Paused mid-toast: keep it for later.
      if (last.current) {
        pending.current = last.current;
        last.current = null;
        clearTimeout(timer.current);
        p.value = 0;
        setMsg(null);
      }
    } else if (pending.current) {
      const [text, opts] = pending.current;
      pending.current = null;
      show(text, opts);
    }
  }, [paused, p, show]);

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

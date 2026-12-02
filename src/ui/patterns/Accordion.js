import React, {useEffect} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Animated, {FadeInDown, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {E} from '../motion';
import {colors, fonts} from '../theme';
import {Icon} from '../icons';
import {GlassCard} from '../primitives/GlassCard';
import {Text} from '../primitives/Text';

function Chevron({open}) {
  const r = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    r.value = withTiming(open ? 1 : 0, {duration: 350, easing: E.spring});
  }, [open, r]);
  const a = useAnimatedStyle(() => ({transform: [{rotate: `${r.value * 180}deg`}]}));
  return (
    <Animated.View style={a}>
      <Icon name="chevronDown" size={16} color={open ? colors.ink : '#8E8E93'} />
    </Animated.View>
  );
}

/**
 * `.acc`: numbered, one-open-at-a-time list. `items` = [{title, body}];
 * `open` is the open index (-1 for none), `onToggle(i)` flips it.
 */
export function Accordion({items, open, onToggle, style}) {
  return (
    <GlassCard radius={22} inset style={style}>
      {items.map((it, i) => {
        const isOpen = open === i;
        return (
          <View key={it.title} style={i > 0 && styles.divider}>
            <Pressable
              style={styles.head}
              onPress={() => onToggle(isOpen ? -1 : i)}
              accessibilityRole="button"
              accessibilityState={{expanded: isOpen}}>
              <View style={styles.num}>
                <Text style={styles.numText}>{i + 1}</Text>
              </View>
              <Text variant="bodyStrong" style={styles.title}>
                {it.title}
              </Text>
              <Chevron open={isOpen} />
            </Pressable>
            {isOpen && (
              <Animated.View entering={FadeInDown.duration(350)} style={styles.body}>
                <Text variant="body" style={styles.bodyText}>
                  {it.body}
                </Text>
              </Animated.View>
            )}
          </View>
        );
      })}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  divider: {borderTopWidth: 1, borderTopColor: colors.hairline},
  head: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 15, paddingHorizontal: 16},
  num: {width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245,245,247,0.08)'},
  numText: {fontFamily: fonts.extrabold, fontSize: 11, color: colors.ink},
  title: {flex: 1},
  body: {paddingLeft: 54, paddingRight: 16, paddingBottom: 16},
  bodyText: {fontSize: 13, lineHeight: 21, color: colors.navText},
});

import React from 'react';
import {Image, StyleSheet, View} from 'react-native';
import Animated, {interpolate, useAnimatedStyle} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import {useNavigation} from '@react-navigation/native';
import {Icon, IconButton, colors, spacing} from '@ui';

const WORDMARK = require('@assets/images/fracspace-logo.png');

// `.hdr.hfix` gradient: rgba(17,17,19,.55) → .18 at 65% → 0.
const FADE = [colors.bgA(0.55), colors.bgA(0.18), colors.bgA(0)];
const SOLID = [colors.bgA(0.96), colors.bgA(0.85), colors.bgA(0)];

/**
 * `.hdr.hfix` on HomeV3B: floats over the top of Home. Logo left, Saved +
 * Notifications right. Once the page scrolls past the header carousel the
 * gradient darkens so the logo stays readable over cards.
 */
export function HomeHeader({topInset = 0, scrollY, hasUnread = false}) {
  const nav = useNavigation();
  const solid = useAnimatedStyle(() => ({
    opacity: scrollY ? interpolate(scrollY.value, [260, 420], [0, 1], 'clamp') : 0,
  }));
  return (
    <View pointerEvents="box-none" style={[styles.wrap, {paddingTop: topInset + 16}]}>
      <LinearGradient colors={FADE} locations={[0, 0.65, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <Animated.View style={[StyleSheet.absoluteFill, solid]} pointerEvents="none">
        <LinearGradient colors={SOLID} locations={[0, 0.7, 1]} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <View style={styles.row} pointerEvents="box-none">
        <Image source={WORDMARK} style={styles.logo} resizeMode="contain" accessibilityLabel="Fracspace" />
        <View style={styles.actions}>
          <IconButton accessibilityLabel="Saved properties" onPress={() => nav.navigate('Like')}>
            <Icon name="heart" size={20} color={colors.white} />
          </IconButton>
          <IconButton
            accessibilityLabel={hasUnread ? 'Notifications, unread' : 'Notifications'}
            onPress={() => nav.navigate('NotificationsScreen')}>
            <Icon name="bell" size={20} color={colors.white} />
            {hasUnread && <View style={styles.dot} />}
          </IconButton>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {position: 'absolute', left: 0, right: 0, top: 0, zIndex: 40, elevation: 40, paddingBottom: 22},
  row: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.gutter},
  logo: {height: 26, width: 104},
  actions: {flexDirection: 'row', gap: 8},
  dot: {position: 'absolute', top: 11, right: 12, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.periwinkle, borderWidth: 2, borderColor: colors.glassBottom},
});

import React from 'react';
import {Image, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Icon, IconButton, colors, spacing} from '@ui';

const WORDMARK = require('@assets/images/fracspace-wordmark.png');

/** `.hdr.hfix` on HomeV3B: logo left, Saved + Notifications glass buttons right. */
export function HomeHeader({hasUnread = false}) {
  const nav = useNavigation();
  return (
    <View style={styles.hdr}>
      <Image source={WORDMARK} style={styles.logo} resizeMode="contain" accessibilityLabel="Fracspace" />
      <View style={styles.actions}>
        <IconButton accessibilityLabel="Saved properties" onPress={() => nav.navigate('Like')}>
          <Icon name="heart" size={20} color={colors.white} />
        </IconButton>
        <IconButton accessibilityLabel={hasUnread ? 'Notifications, unread' : 'Notifications'} onPress={() => nav.navigate('NotificationsScreen')}>
          <Icon name="bell" size={20} color={colors.white} />
          {hasUnread && <View style={styles.dot} />}
        </IconButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hdr: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.gutter, paddingTop: 16, paddingBottom: 10},
  logo: {height: 26, width: 155, tintColor: colors.white},
  actions: {flexDirection: 'row', gap: 8},
  dot: {position: 'absolute', top: 11, right: 12, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.periwinkle, borderWidth: 2, borderColor: colors.glassBottom},
});

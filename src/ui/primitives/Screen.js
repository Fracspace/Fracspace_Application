import React from 'react';
import {ScrollView, StatusBar, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, spacing} from '../theme';

/**
 * Root of every new screen: dark ground, light status bar, safe-area top.
 * `scroll` wraps children in a ScrollView whose bottom clears the floating
 * tab bar (`withTabBar`, on by default for tab screens).
 */
export function Screen({scroll = false, withTabBar = true, header, contentStyle, style, children, scrollProps}) {
  const insets = useSafeAreaInsets();
  const bottom = withTabBar ? spacing.tabBarClearance : insets.bottom + spacing.lg;
  return (
    <View style={[styles.root, {paddingTop: insets.top}, style]}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
      {header}
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[{paddingBottom: bottom}, contentStyle]}
          showsVerticalScrollIndicator={false}
          {...scrollProps}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, contentStyle]}>{children}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.bg},
  flex: {flex: 1},
});

// `.nav`: the Variant B floating glass tab bar. 5 columns: Home, Wallet (KYC
// until the profile is verified), the gold centre button, Portfolio, Profile. Blurred, translucent pill 16pt
// from the edges; the active tab is white with a small dot under its label.
import React from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {getFocusedRouteNameFromRoute} from '@react-navigation/native';
import {BlurView} from '@react-native-community/blur';
import Svg, {Circle, Path, Rect} from 'react-native-svg';
import {PressScale, Text, colors, fonts, shadows} from '@ui';
import {useSession} from '@hooks/useSession';
import {NavCore} from './NavCore';
import {TABS} from './routes';

// Icons from the boards (24pt, stroke 1.7).
const ICONS = {
  home: c => <Path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" stroke={c} strokeWidth={1.7} strokeLinejoin="round" fill="none" />,
  wallet: c => (
    <>
      <Path d="M19 7V5.5A1.5 1.5 0 0 0 17.5 4h-12A2.5 2.5 0 0 0 3 6.5v11A2.5 2.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V9a2 2 0 0 0-2-2H5.5" stroke={c} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M16.5 13.5h.01" stroke={c} strokeWidth={2.6} strokeLinecap="round" />
    </>
  ),
  portfolio: c => (
    <>
      <Rect x={5} y={3.5} width={14} height={17} rx={2.5} stroke={c} strokeWidth={1.7} fill="none" />
      <Path d="M8.5 8h7M8.5 12h7M8.5 16h4" stroke={c} strokeWidth={1.7} strokeLinecap="round" />
    </>
  ),
  // Shield with a tick: the Wallet tab while the profile isn't verified (KYC).
  kyc: c => (
    <>
      <Path d="M12 3.5 5 6.3v5.4c0 4.3 2.9 7.4 7 8.8 4.1-1.4 7-4.5 7-8.8V6.3Z" stroke={c} strokeWidth={1.7} strokeLinejoin="round" fill="none" />
      <Path d="m9 12 2.2 2.2L15.3 10" stroke={c} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  profile: c => (
    <>
      <Circle cx={12} cy={8.5} r={3.8} stroke={c} strokeWidth={1.7} fill="none" />
      <Path d="M4.5 20c1.3-3.6 4.1-5.4 7.5-5.4s6.2 1.8 7.5 5.4" stroke={c} strokeWidth={1.7} strokeLinecap="round" fill="none" />
    </>
  ),
};

function NavItem({tab, active, onPress}) {
  const c = active ? colors.white : colors.navText;
  return (
    <PressScale
      to={0.88}
      duration={400}
      onPress={onPress}
      style={styles.ni}
      accessibilityRole="tab"
      accessibilityState={{selected: active}}
      accessibilityLabel={tab.label}>
      <Svg width={24} height={24} viewBox="0 0 24 24">
        {ICONS[tab.icon](c)}
      </Svg>
      <Text style={[styles.niText, {color: c}]} numberOfLines={1}>
        {tab.label}
      </Text>
      <View style={[styles.dot, !active && styles.dotOff]} />
    </PressScale>
  );
}

/** Distance from the screen bottom (`.nav{bottom:16px}`, clear of the home indicator). */
export const tabBarBottom = insets => Math.max(16, insets.bottom - 18);

/** True when the focused tab is showing its root screen (the bar hides on pushed screens). */
function onTabRoot(route, tab) {
  const nested = getFocusedRouteNameFromRoute(route);
  return nested == null || tab.roots.includes(nested);
}

// Until the profile is verified the Wallet tab holds verification (the new
// KYC, or the old ProfileVerification), so it's labelled KYC.
const KYC_TAB = {label: 'KYC', icon: 'kyc'};

export function TabBar({state, navigation}) {
  const insets = useSafeAreaInsets();
  const {verified} = useSession();
  const route = state.routes[state.index];
  const current = TABS.find(t => t.name === route.name);
  if (current && !onTabRoot(route, current)) {
    return null;
  }

  const go = (tab, i) => {
    const r = state.routes[i];
    const event = navigation.emit({type: 'tabPress', target: r.key, canPreventDefault: true});
    if (state.index !== i && !event.defaultPrevented) {
      navigation.navigate(tab.name, tab.screen ? {screen: tab.screen} : undefined);
    }
  };

  return (
    <View style={[styles.nav, shadows.nav, {bottom: tabBarBottom(insets)}]} accessibilityRole="tablist">
      <View style={styles.clip} pointerEvents="none">
        {Platform.OS === 'ios' ? (
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={22} reducedTransparencyFallbackColor={colors.glassMid} />
        ) : null}
        <View style={[StyleSheet.absoluteFill, styles.tint]} />
      </View>
      {TABS.map((tab, i) => (
        <View key={tab.name} style={styles.col}>
          {tab.centre ? (
            <NavCore onPress={() => go(tab, i)} style={styles.coreRaised} />
          ) : (
            <NavItem
              tab={tab.name === 'VerificationOrWallet' && !verified ? {...tab, ...KYC_TAB} : tab}
              active={state.index === i}
              onPress={() => go(tab, i)}
            />
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: 74,
    borderRadius: 37,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.whiteA(0.09),
  },
  // Blur on Android (BlurView there is slow and can flicker over lists), so it gets a solid tint instead.
  clip: {...StyleSheet.absoluteFillObject, borderRadius: 37, overflow: 'hidden'},
  tint: {backgroundColor: Platform.OS === 'ios' ? colors.navGlass : 'rgba(26,26,30,0.96)'},
  col: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  coreRaised: {marginTop: -22},
  ni: {alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 56},
  niText: {fontFamily: fonts.semibold, fontSize: 11},
  dot: {width: 4, height: 4, borderRadius: 2, backgroundColor: colors.ink, marginTop: -2},
  dotOff: {opacity: 0},
});

import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {RefreshControl, StatusBar, StyleSheet, View} from 'react-native';
import Animated, {useAnimatedScrollHandler, useSharedValue} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useIsFocused, useNavigation} from '@react-navigation/native';
import {LoopGate, RevealScope, Row, RowGroup, Text, colors, spacing} from '@ui';
import {SectionRenderer, refreshAnnouncements, refreshLayout} from '@sdui';
import {fetchNotifications} from '@features/notifications';
import {useSession} from '@hooks/useSession';
import {HomeHeader} from '../components/HomeHeader';
import {HEADER_H, HomeChrome} from '../components/HomeChrome';
import {useHomeNav, useProperties} from '../hooks';
import {HomePopup} from '../components/HomePopup';
import {useHomePopup} from '../popupHooks';
import {fetchUnreadCount} from '../api';
import {unreadOf} from '../logic';
import {pressStore, storiesStore} from '../stores';
import '../sections'; // registers the Home sections
import {refreshJourneyIfLive} from '@features/journey';
import {usePushToken} from '../usePushToken';

// Dev builds only, until Profile (Phase 4) links to these: quick way to open
// the new screens on a device with NEW_UI on. Never shown in release builds.
const PREVIEW = [
  ['About Fracspace', 'Aboutus', undefined],
  ['Policies', 'Policies', undefined],
  ['Privacy & data', 'PrivacyData', undefined],
  ['Purchase history', 'BookingHistory', undefined],
  ['Postcard · Varanasi', 'Postcard', {id: 'varanasi'}],
  ['Postcard · Sri Lanka', 'Postcard', {id: 'srilanka'}],
  ['Postcard · South India', 'Postcard', {id: 'south-india'}],
];

function DevPreview() {
  const nav = useNavigation();
  return (
    <View style={styles.dev}>
      <Text variant="label">Dev · new screens</Text>
      <RowGroup style={styles.devGroup}>
        {PREVIEW.map(([label, route, params]) => (
          <Row key={label} title={label} chevron onPress={() => nav.navigate(route, params)} />
        ))}
      </RowGroup>
    </View>
  );
}

/**
 * Unread dot on the bell: any notification not yet opened
 * (the list rule the Notifications screen shows). GET
 * /notifications/unread-count goes first: 0 means no dot without loading the
 * list. A count above 0 is checked against the list (GET
 * /users/me/notifications), because the list also hides Abode-only
 * items. If the count call fails, the list decides.
 */
function useHasUnread(focused) {
  const {email, ownedProperties} = useSession();
  const [unread, setUnread] = useState(false);
  useEffect(() => {
    if (!focused || !email) {
      return;
    }
    let alive = true;
    const fromList = () =>
      fetchNotifications(ownedProperties)
        .then(list => alive && setUnread(list.some(n => n.unread)))
        .catch(() => {});
    fetchUnreadCount()
      .then(d => (unreadOf(d) > 0 ? fromList() : alive && setUnread(false)))
      .catch(fromList);
    return () => {
      alive = false;
    };
  }, [focused, email, ownedProperties]);
  return unread;
}

/**
 * Home (Variant B, board "B · Home · v3"). The header floats over the page;
 * everything below it comes from the layout API (GET /app/layout?screen=home)
 * or its bundled default.
 */
export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const scrollY = useSharedValue(0);
  const contentRef = useRef(null);
  const [viewportH, setViewportH] = useState(800);
  const [hero, setHero] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const {refresh: refreshProperties} = useProperties();
  const hasUnread = useHasUnread(focused);
  usePushToken(useSession().email);
  const popup = useHomePopup(focused);
  const {go} = useHomeNav();

  const onScroll = useAnimatedScrollHandler(e => {
    scrollY.value = e.contentOffset.y;
  });

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    refreshProperties();
    Promise.allSettled([refreshLayout('home'), refreshAnnouncements(), storiesStore.refresh(), pressStore.refresh(), refreshJourneyIfLive()]).finally(() => setRefreshing(false));
  }, [refreshProperties]);

  const padTop = useMemo(() => ({paddingTop: hero ? 0 : insets.top + HEADER_H}), [hero, insets.top]);
  const chrome = useMemo(() => ({setHero, topInset: insets.top, focused}), [insets.top, focused]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <LoopGate active={focused}>
        <HomeChrome.Provider value={chrome}>
          <RevealScope scrollY={scrollY} contentRef={contentRef} viewportH={viewportH}>
            <Animated.ScrollView
              style={styles.flex}
              onScroll={onScroll}
              scrollEventThrottle={16}
              showsVerticalScrollIndicator={false}
              onLayout={e => setViewportH(e.nativeEvent.layout.height)}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={colors.text}
                  progressViewOffset={insets.top + HEADER_H}
                />
              }>
              <View
                ref={contentRef}
                collapsable={false}
                style={[styles.content, padTop]}>
                <SectionRenderer screen="home" />
                {__DEV__ && <DevPreview />}
              </View>
            </Animated.ScrollView>
          </RevealScope>
        </HomeChrome.Provider>
      </LoopGate>
      <HomeHeader topInset={insets.top} scrollY={scrollY} hasUnread={hasUnread} />
      <HomePopup popup={popup.popup} onClose={popup.close} onAction={go} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.bg},
  flex: {flex: 1},
  content: {paddingBottom: spacing.tabBarClearance},
  dev: {paddingHorizontal: spacing.gutter, paddingTop: spacing.section},
  devGroup: {marginTop: 10},
});

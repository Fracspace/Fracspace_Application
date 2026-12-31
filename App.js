import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Linking, Alert, Platform, PermissionsAndroid, View, StatusBar, AppState, BackHandler } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { Provider } from 'react-redux';
import messaging from '@react-native-firebase/messaging';
import Video from 'react-native-video';
import appsFlyer from 'react-native-appsflyer';
import { setUpShareLinks } from './src/services/share';
import NavigationStack from './Screen/Navigation/NavigationStack';
import store from './Screen/redux/store/store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setDeepLinkNav } from './Screen/redux/reducer/homeReducer';
import Toast, { BaseToast } from 'react-native-toast-message';
import analytics from '@react-native-firebase/analytics';
import DeviceInfo from 'react-native-device-info';
import UpdatePopup from './components/UpdatePopup';
import { getAppVersionConfig } from './Screen/Services/versionService';
import { compareVersions } from './Screen/utils/versionUtils';
import { AppProvider } from './Screen/Context/AppContext';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import NoInternet from './Screen/components/NoInternet';
import ErrorBoundary from './Screen/components/ErrorBoundary';
import LaunchSplash from './Screen/components/LaunchSplash';
import { applyStatusBarForRoute } from './Screen/utils/statusBar';
import { trackEvent, trackScreen } from './Screen/utils/analytics';
import { PresenceGate } from './Screen/utils/presence';
import { recoverOpenBookings, watchOpenBookings } from './Screen/Version2_O/SpecialSection/api/recover';
import { fracNewsText, recoverFracBookings } from './src/features/book';
import { getServedPurchaseFlag, isJourneyPush, journeyClosed, journeyPushLink, refreshJourneyIfLive } from './src/features/journey';
import './Screen/flags/flagStore'; // app flags: saved copy now, fresh copy in the background
// New UI (Variant B): sheet + toast hosts, a pass-through while NEW_UI is off.
import UIProviders from './src/app/UIProviders';
import { NEW_UI } from './src/app/config';
import { NEW_UI_ROUTES } from './src/app/screens';
import { OfflineScreen } from './src/app/OfflineScreen';
import { useOnline, recheck } from './src/services/net';
import { noteLinkOpen, setLaunchBlock } from './src/services/launch';

// OTA updates: Stallion on both platforms.
import * as Stallion from 'react-native-stallion';
import { LaunchUpdate } from './src/services/ota/LaunchUpdate';
import { IS_STAGING } from './src/services/env';
import { StagingBadge } from './src/services/env/StagingBadge';

// Splash video on launch. false = skip it and open the app straight away
// (the native launch screen still shows while JS loads).
const SHOW_SPLASH_VIDEO = false;
// Longest the splash may stay up (its video is ~4.6 s).
const SPLASH_MAX_MS = 6000;
const navigationRef = createNavigationContainerRef();

// Toast types: the library defaults plus 'push', the banner shown for a push
// notification that arrives while the app is open (two lines of text).
const toastConfig = {
  push: props => (
    <BaseToast
      {...props}
      style={{ borderLeftColor: '#021265', borderLeftWidth: 6, width: '92%', height: undefined, minHeight: 64, paddingVertical: 8 }}
      contentContainerStyle={{ paddingHorizontal: 14 }}
      text1Style={{ fontFamily: 'WorkSans-SemiBold', fontSize: 14, color: '#0F1130' }}
      text2Style={{ fontFamily: 'WorkSans-Regular', fontSize: 13, color: '#4A4A4A' }}
      text1NumberOfLines={1}
      text2NumberOfLines={2}
    />
  ),
};



const linking = {
  prefixes: ['fracspace://', 'fsapp://', 'https://fracspace.com', 'https://fracspace.onelink.me'],
  config: {
    screens: {
      Property: 'property/:Id/:referralCode',
      NewLogin: 'login',
      NewSigin: 'signup',
      MyPurchase: 'purchase/:caseId?', // customer journey (new UI only): fracspace://purchase[/<caseId>]
      BottomNavigations: {
        screens: {
          HomePage: 'home',
        },
      },
    },
  },
};

// Screens of an in-progress payment. A deep link / push tap must not navigate
// away from them (the PayU page would be destroyed before the payment is
// verified and, for property bookings, recorded); it waits until the user
// leaves this flow.
const PAYMENT_FLOW_ROUTES = new Set([
  'Book',
  'PaymentPage',
  'PaymentSummary',
  'ConcertCheckout',
  'ConcertReviewBooking',
  'ConcertPaymentPage',
  'EscapePaymentPage',
  'StayReview',
]);

// Stays · My bookings (inside the Special Section tab).
const STAY_BOOKINGS = {
  screen: 'BottomNavigations',
  params: { screen: 'SpecialSectionStack', params: { screen: 'Stays', params: { view: 'bookings' } } },
};
// Stays listing, and one stay's detail (shared links).
const STAYS_LIST = {
  screen: 'BottomNavigations',
  params: { screen: 'SpecialSectionStack', params: { screen: 'Stays' } },
};
const stayDetailLink = stayId => ({
  screen: 'BottomNavigations',
  params: { screen: 'SpecialSectionStack', params: { screen: 'StayDetail', params: { stayId: String(stayId) } } },
});
const STAY_NEWS = {
  confirmed: name => ['Booking confirmed', `Your payment for ${name} went through.`],
  pending: name => ['Checking your payment', `We're checking your payment for ${name}. If it didn't go through, the room and any wallet amount are freed automatically.`],
  failed: (name, wallet) => [
    'Payment didn\'t go through',
    wallet
      ? `₹${wallet} is back in your wallet. Reserve ${name} again to book.`
      : `The room at ${name} was released. Reserve again to book.`,
  ],
};

const App = () => {
  const pendingLinkRef = useRef(null);
  const afterPaymentLinkRef = useRef(null);

  const openDeepLinkTarget = redirectData => {
    const current = navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : null;
    if (current && PAYMENT_FLOW_ROUTES.has(current)) {
      afterPaymentLinkRef.current = redirectData;
      Toast.show({
        type: 'info',
        position: 'top',
        text1: 'We\'ll open this after your payment',
        visibilityTime: 3000,
        topOffset: 50,
      });
      return;
    }
    navigationRef.navigate(redirectData.screen, redirectData.params);
  };
  const [showSplash, setShowSplash] = useState(SHOW_SPLASH_VIDEO);
  // Brand-colour launch splash (used when the video is off): stays until the
  // first screen has mounted (navigation ready), then fades over it.
  const [navReady, setNavReady] = useState(false);
  const [launchDone, setLaunchDone] = useState(SHOW_SPLASH_VIDEO);
  const endLaunch = useCallback(() => setLaunchDone(true), []);
  // The Home popup waits for the splash and never shows over the update popup.
  useEffect(() => setLaunchBlock('splash', !launchDone || showSplash), [launchDone, showSplash]);
  const [updateConfig, setUpdateConfig] = useState(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  useEffect(() => setLaunchBlock('update', showUpdateModal), [showUpdateModal]);
  // No internet (or a network without internet), after a 2 s grace period.
  const isConnected = useOnline();
  const routeNameRef = useRef();

  const navigateWithAuthCheck = async (redirectData) => {
    store.dispatch(setDeepLinkNav(true));
    const token = await AsyncStorage.getItem('mytoken');
    if (token) {
      openDeepLinkTarget(redirectData);
    } else {
      // Keep the target so signup can pick it up too.
      await AsyncStorage.setItem(
        'pendingDeepLink',
        JSON.stringify(redirectData),
      ).catch(err => console.log('Save pending error:', err));
      navigationRef.navigate('NewLogin', {
        redirectAfterLogin: redirectData,
      });
    }
  };

  useEffect(() => {
    const sendEvent = async() => {
      try{
        await analytics().logEvent('app_open');
        console.log('Firebase event sent');
      }catch(e){
        console.log('Firebase error: ', e);
      }
    }
    sendEvent();
  }, []);

  const checkConnection = () => recheck();

  // Old UI's offline overlay is a plain view: keep Android back from moving
  // the screens hidden behind it. (The new one is a Modal and does this itself.)
  useEffect(() => {
    if (NEW_UI || isConnected) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [isConnected]);

  // A tapped push (or "View" on the in-app alert) opens the screen in its
  // `data` payload: same keys as AppsFlyer links, routed by tryNavigate below.
  // Keys: deep_link_value (+ deep_link_sub1 for an id), optional campaign.
  // See docs/DEVELOPER-GUIDE.md "Push notification deep links".
  const openFromNotification = (remoteMessage, appState) => {
    const raw = remoteMessage?.data;
    // Stay booking pushes carry {type: 'stay_booking', event, bookingId};
    // purchase pushes {type: 'onboarding_payment_…', caseId} (→ my_purchase).
    // Journey switched off (rollback): a purchase push just opens the app.
    const data = raw?.type === 'stay_booking' ? { ...raw, deep_link_value: 'stay_bookings' } : journeyClosed(getServedPurchaseFlag()) ? raw : journeyPushLink(raw);
    if (!data?.deep_link_value) return;
    // 'notification_open' is reserved by Firebase (logEvent rejects it).
    trackEvent('push_open', {
      target: String(data.deep_link_value).slice(0, 100),
      campaign: String(data.campaign || '').slice(0, 100),
      app_state: appState,
    });
    tryNavigate(data, 'notification');
  };

  // Foreground push: Android/iOS don't show it themselves while the app is open,
  // so slide in a banner at the top (react-native-toast-message) that hides
  // after a few seconds; tapping it opens the push's target. Data-only
  // messages are skipped.
  useEffect(() => {
    const unsubscribe = messaging().onMessage(async remoteMessage => {
      // A purchase push while the app is open: My purchase / Home read again.
      if (NEW_UI && isJourneyPush(remoteMessage?.data)) refreshJourneyIfLive();
      const title = remoteMessage?.notification?.title;
      const body = remoteMessage?.notification?.body;
      if (title || body) {
        Toast.show({
          type: 'push',
          position: 'top',
          text1: title || body,
          text2: title ? body : undefined,
          visibilityTime: 5000,
          topOffset: 50,
          onPress: () => {
            Toast.hide();
            openFromNotification(remoteMessage, 'foreground');
          },
        });
      }
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push tapped while the app was closed (launches it) or in the background.
  // When closed, navigation isn't ready yet (splash): tryNavigate keeps the
  // target and the 'ready' listener opens it.
  useEffect(() => {
    messaging()
      .getInitialNotification()
      .then(message => message && openFromNotification(message, 'closed'))
      .catch(() => {});
    const unsubscribe = messaging().onNotificationOpenedApp(message =>
      openFromNotification(message, 'background'),
    );
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stays: holds and payments left open when the app was closed (killed in the
  // PayU checkout, a release that failed offline) are settled after the splash,
  // on every return to the foreground and when an open payment's hold runs
  // out; the outcome shows as a banner.
  useEffect(() => {
    if (showSplash) return;
    const show = news =>
      news.forEach(n => {
        const [text1, text2] = STAY_NEWS[n.kind](n.name, n.wallet);
        Toast.show({
          type: 'push',
          position: 'top',
          text1,
          text2,
          visibilityTime: 6000,
          topOffset: 50,
          onPress: () => {
            Toast.hide();
            openDeepLinkTarget(STAY_BOOKINGS);
          },
        });
      });
    // In-app frac bookings (new UI): one that settled while the app was
    // closed shows a banner that opens its result.
    const showFrac = news =>
      news.forEach(n => {
        const [text1, text2] = fracNewsText(n.next, n.name);
        Toast.show({
          type: 'push',
          position: 'top',
          text1,
          text2,
          visibilityTime: 6000,
          topOffset: 50,
          onPress: () => {
            Toast.hide();
            openDeepLinkTarget({ screen: 'PaymentSummary', params: { inApp: true, booking: n.booking, next: n.next } });
          },
        });
      });
    const run = () => {
      recoverOpenBookings().then(show).catch(() => {});
      if (NEW_UI) recoverFracBookings().then(showFrac).catch(() => {});
    };
    run();
    const stopWatch = watchOpenBookings(show);
    const sub = AppState.addEventListener('change', state => state === 'active' && run());
    return () => {
      sub.remove();
      stopWatch();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showSplash]);

  useEffect(() => {
    const getDeviceToken = async() => {
      try{
        await messaging().getToken();
      }catch(error){
        console.log("Fcm token error: ",error);
      }
    }
    
    getDeviceToken();
  }, []);

  // const getDeviceToken = async () => {
  //   try{
  //     const data = await messaging().getToken();
  //     console.log("FCM token: ", data);
  //   }catch(error){
  //     console.log("FCM token error: ", error);
  //   }
  // };

  const tryNavigate = (data, source = 'unknown') => {
    console.log(`[${source}] Deep link received:`, data);
    if (!data?.deep_link_value) return;
    noteLinkOpen(source); // no Home popup on a link or push launch
    let redirectData = null;
    if (data.deep_link_value === 'property' || data.deep_link_value === 'property_share') {
      redirectData = {
        screen: 'Property',
        params: {
          Id: data?.af_sub2 || data?.deep_link_sub1 || data?.af_sub1 || 'MISSING',
          // deep_link_sub2 too: af_sub* can be lost on a deferred link (install first).
          referralCode: data.af_sub1 || data.deep_link_sub2 || 'MISSING',
        },
      };
    } else if (data.deep_link_value === 'wallet_section') {
      // New UI: the Wallet tab (KYC there until verified). Old UI: its wallet screen.
      redirectData = NEW_UI
        ? { screen: 'BottomNavigations', params: { screen: 'VerificationOrWallet' } }
        : { screen: 'WalletAmount', params: {} };
    } else if (data.deep_link_value === 'payment_link') {
      redirectData = {
        screen: 'Book',
        params: { Id: data?.deep_link_sub1 || data?.af_sub2 || data?.af_sub1 || 'MISSING' },
      };
    } else if (data.deep_link_value === 'escape_section'){
      redirectData = { screen: 'MembershipHome', params: {}};
    } else if (data.deep_link_value === 'concert_section') {
      redirectData = {
        screen: 'ConcertDetails',
        params: { concertId: data?.deep_link_sub1 || data?.af_sub2 || data?.af_sub1 || null },
      };
    // Tabs are opened inside BottomNavigations so the tab bar stays visible.
    } else if (data.deep_link_value === 'portfolio_section') {
      redirectData = {
        screen: 'BottomNavigations',
        params: { screen: 'DashboardStack', params: { screen: 'Owned' } },
      };
    } else if (data.deep_link_value === 'profile_section') {
      redirectData = {
        screen: 'BottomNavigations',
        params: { screen: 'ProfileStack', params: { screen: 'Profile' } },
      };
    } else if (data.deep_link_value === 'stay_bookings') {
      redirectData = STAY_BOOKINGS;
    } else if (data.deep_link_value === 'stay_detail') {
      // A stay shared from Stay Detail; deep_link_sub1 is its slug (or id).
      const stayId = data?.deep_link_sub1 || data?.af_sub1 || null;
      redirectData = stayId ? stayDetailLink(stayId) : STAYS_LIST;
    } else if (data.deep_link_value === 'my_purchase' && NEW_UI && !journeyClosed(getServedPurchaseFlag())) {
      // Customer journey (new UI only): a payment link from sales, a transfer
      // verified … deep_link_sub1 = the case id (cases[].id), optional.
      // deep_link_sub2 'pay' (payWith "app" pushes): open the pay screen.
      const caseId = data?.deep_link_sub1 || null;
      redirectData = { screen: 'MyPurchase', params: caseId ? { caseId, ...(data?.deep_link_sub2 === 'pay' ? { pay: true } : {}) } : {} };
    } else if (data.deep_link_value === 'dreamscape_section') {
      redirectData = {
        screen: 'BottomNavigations',
        params: { screen: 'HomeStack', params: { screen: 'DreamscapeHome' } },
      };
    } else {
      return;
    }

    const isFirstLaunch = data?.is_first_launch === true || data?.is_first_launch === 'true';
    if (isFirstLaunch || source === 'onInstallConversionData') {
      AsyncStorage.setItem('pendingDeepLink', JSON.stringify(redirectData))
        .catch(err => console.log('Save pending error:', err));
    }
    AsyncStorage.getItem('mytoken').then((token) => {
      if (!token) {
        // Logged out: keep the target so it survives NewLogin -> NewSigin
        // and an app restart in the middle of logging in.
        AsyncStorage.setItem('pendingDeepLink', JSON.stringify(redirectData))
          .catch(err => console.log('Save pending error:', err));
      }
      if (navigationRef.isReady()) {
        if (token) {
          openDeepLinkTarget(redirectData);
        } else {
          navigationRef.navigate('NewLogin', { redirectAfterLogin: redirectData });
        }
      } else {
        pendingLinkRef.current = redirectData;
      }
    });
  };

  useEffect(() => {
    const deepLinkUnsub = appsFlyer.onDeepLink((res) => {
      if (res?.deepLinkStatus === 'FOUND') tryNavigate(res.data, 'onDeepLink');
    });

    // Conversion data is re-delivered on later launches; only act on the first launch.
    const installUnsub = appsFlyer.onInstallConversionData((res) => {
      const data = res?.data || {};
      const isFirstLaunch = data?.is_first_launch === true || data?.is_first_launch === 'true';
      if (isFirstLaunch) tryNavigate(data, 'onInstallConversionData');
    });

    const attributionUnsub = appsFlyer.onAppOpenAttribution((res) => {
      tryNavigate(res?.data || {}, 'onAppOpenAttribution');
    });

    // Staging: no AppsFlyer, so test installs and events stay out of the live numbers.
    if (IS_STAGING) {
      return () => {
        deepLinkUnsub?.();
        installUnsub?.();
        attributionUnsub?.();
      };
    }
    // Template for the short share links (src/services/share).
    setUpShareLinks();
    appsFlyer.initSdk(
      {
        devKey: 'z9iokP3YwU3z6uxEkKgJfn',
        appId: '6498551006',
        isDebug: __DEV__,
        onInstallConversionDataListener: true,
        onDeepLinkListener: true,
      },
      () => console.log(' AppsFlyer init success'),
      (err) => console.log('AppsFlyer init failed:', err)
    );

    return () => {
      deepLinkUnsub?.();
      installUnsub?.();
      attributionUnsub?.();
    };
  }, []);

  useEffect(() => {
    const unsubscribe = navigationRef.addListener('ready', () => {
      if (pendingLinkRef.current) {
        navigateWithAuthCheck(pendingLinkRef.current);
        pendingLinkRef.current = null;
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const requestPermission = async () => {
      try {
        if (Platform.OS === 'android') {
          if (Platform.Version >= 33) {
            await PermissionsAndroid.request(
              PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
            );
          }
          await messaging().getToken();
          return;
        }
        const authStatus = await messaging().requestPermission();
        const enabled =
          authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
          authStatus === messaging.AuthorizationStatus.PROVISIONAL;
        if (enabled) await messaging().getToken();
      } catch (err) {
        console.log('Firebase permission error:', err);
      }
    };
    requestPermission();
    // The splash ends when its video does (onEnd); this is only a fallback
    // for a slow network or a video that never starts.
    const timer = setTimeout(() => setShowSplash(false), SPLASH_MAX_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const checkPendingAfterSplash = async () => {
      if (!showSplash) {
        const pending = await AsyncStorage.getItem('pendingDeepLink');
        if (pending && navigationRef.isReady()) {
          try {
            const data = JSON.parse(pending);
            navigateWithAuthCheck(data);
            await AsyncStorage.removeItem('pendingDeepLink');
          } catch (e) {}
        }
      }
    };
    checkPendingAfterSplash();
  }, [showSplash]);

  useEffect(() => {
    const parseAndNavigate = (url) => {
      if (url.includes('property/')) {
        const match = url.match(/property\/([^\/]+)\/([^\/\?]+)/);
        if (match) {
          noteLinkOpen('url'); // no Home popup on a link launch
          const [, id, referralCode] = match;
          const redirectData = {
            screen: 'Property',
            params: { Id: id, referralCode: referralCode },
          };
          AsyncStorage.getItem('mytoken').then((token) => {
            if (navigationRef.isReady()) {
              if (token) {
                openDeepLinkTarget(redirectData);
              } else {
                navigationRef.navigate('NewLogin', { redirectAfterLogin: redirectData });
              }
            } else {
              pendingLinkRef.current = redirectData;
            }
          });
        }
      }
    };

    const handleInitialURL = async () => {
      const url = await Linking.getInitialURL();
      if (url) parseAndNavigate(url);
    };

    handleInitialURL();
    const subscription = Linking.addEventListener('url', ({ url }) => parseAndNavigate(url));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!showSplash) {
      const checkVersion = async () => {
        try {
          const config = await getAppVersionConfig();
          if (!config) return;

          const installedVersion = DeviceInfo.getVersion();
          const targetVersion =
            Platform.OS === 'ios'
              ? config.iosCurrentVersion
              : config.androidCurrentVersion;

          if (
            config.showPopup &&
            targetVersion &&
            compareVersions(installedVersion, targetVersion) < 0
          ) {
            setUpdateConfig(config);
            setShowUpdateModal(true);
          }
        } catch (error) {
          console.log('Error checking app update:', error);
        }
      };

      checkVersion();
    }
  }, [showSplash]);

  const handleUpdatePress = async () => {
    if (!updateConfig) return;
    const url =
      Platform.OS === 'ios'
        ? updateConfig.appStoreUrl
        : updateConfig.playStoreUrl;

    if (url) {
      try {
        const supported = await Linking.canOpenURL(url);
        if (supported) {
          await Linking.openURL(url);
        } else {
          await Linking.openURL(url);
        }
      } catch (err) {
        console.log('Error opening store URL:', err);
      }
    }
  };

  const handleLaterPress = () => {
    setShowUpdateModal(false);
  };

  return (
    <>
      {showSplash ? (
        <View style={styles.splash}>
          <StatusBar hidden />
          {/* cover: fills the whole screen and crops the sides (no stretching);
              the logo is centred so nothing important is cut. */}
          <Video
            source={{uri: "https://duixj37yn5405.cloudfront.net/videos/fracspace_splash.mp4"}}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            hideShutterView
            muted
            onEnd={() => setShowSplash(false)}
            onError={(e) => {
              console.log('Video error:', e);
              setShowSplash(false);
            }}
          />
        </View>
      ) : (
        <GestureHandlerRootView style={styles.root}>
          <Provider store={store}>
            <AppProvider>
              <ErrorBoundary>
              {/* Live status for the admin dashboard, while logged in. */}
              <PresenceGate />
              <NavigationContainer
                ref={navigationRef}
                linking={linking}
                onReady={() => {
                  setNavReady(true);
                  routeNameRef.current = navigationRef.getCurrentRoute()?.name;
                  applyStatusBarForRoute(routeNameRef.current, NEW_UI_ROUTES.has(routeNameRef.current));
                  // The first screen (Home or Login) never triggers onStateChange.
                  trackScreen(routeNameRef.current);
                }}
                onStateChange={async () => {
                  const previousRouteName = routeNameRef.current;
                  const currentRouteName = navigationRef.getCurrentRoute()?.name;
                  // Status bar icons follow the screen's top colour (iOS, Android 15+).
                  applyStatusBarForRoute(currentRouteName, NEW_UI_ROUTES.has(currentRouteName));
                  if (currentRouteName && previousRouteName !== currentRouteName) {
                    trackScreen(currentRouteName);
                  }
                  routeNameRef.current = currentRouteName;
                  // A link tapped during a payment opens once the user has left it.
                  if (
                    afterPaymentLinkRef.current &&
                    currentRouteName &&
                    !PAYMENT_FLOW_ROUTES.has(currentRouteName)
                  ) {
                    const target = afterPaymentLinkRef.current;
                    afterPaymentLinkRef.current = null;
                    openDeepLinkTarget(target);
                  }
                }}
              >
                <UIProviders>
                  <NavigationStack />
                </UIProviders>
              </NavigationContainer>
              </ErrorBoundary>
              {!NEW_UI && !isConnected && (
                <View style={styles.offlineOverlay}>
                  <NoInternet onRetry={checkConnection} />
                </View>
              )}
            </AppProvider>
          </Provider>
        </GestureHandlerRootView>
      )}
      {launchDone ? null : <LaunchSplash ready={navReady} onDone={endLaunch} />}
      <Toast config={toastConfig} />
      {NEW_UI ? <OfflineScreen visible={!isConnected && !showSplash} /> : null}
      <UpdatePopup
        visible={showUpdateModal && isConnected}
        title={updateConfig?.title}
        message={updateConfig?.message}
        forceUpdate={updateConfig?.forceUpdate}
        onLater={handleLaterPress}
        onUpdate={handleUpdatePress}
      />
      {/* OTA: an update found at launch is downloaded and applied now (src/services/ota). Last, so it covers everything. */}
      {IS_STAGING ? null : <LaunchUpdate />}
      <StagingBadge />
    </>
  );
};

const styles = StyleSheet.create({
  // White behind every screen: the native window / root view is the launch
  // navy (so launch has no white flash), and screens without their own
  // background must still sit on white.
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  splash: {
    flex: 1,
    // Matches the video's dark background, so no white shows while it loads.
    backgroundColor: '#000',
  },
  offlineOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
    elevation: 1000,
  },
});

// No OTA in the staging app: a live update would put the live code in it.
export default IS_STAGING ? App : Stallion.withStallion(App);
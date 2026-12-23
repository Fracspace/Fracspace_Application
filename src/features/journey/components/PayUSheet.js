// The sales PayU link (payNow.url) in a full-screen in-app browser
// (react-native-webview, as DigiLocker in KYC). PayU sends the app no
// callback: closing the sheet in any way counts as "came back", and the
// screen re-reads /onboarding/me.
import React, {useRef, useState} from 'react';
import {ActivityIndicator, Linking, Modal, Pressable, StyleSheet, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {WebView} from 'react-native-webview';
import {Icon, Text, colors, fonts} from '@ui';
import {JOURNEY_MOCK, MOCK_PAYU_HTML, MOCK_PAYU_RETURN, mockPaid} from '../api';
import {J} from './parts';
import {appUrl} from '../logic';

const hostOf = u => (/^https?:\/\/([^/?#]+)/i.exec(u || '') || [])[1] || '';

/** `open` = {caseId, url}; `onClose()` runs once whichever way the sheet closes. */
export function PayUSheet({open, onClose}) {
  const [pageUrl, setPageUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const web = useRef(null);
  const canGoBack = useRef(false);
  const closed = useRef(false);

  if (!open) {
    closed.current = false;
    return null;
  }

  const close = () => {
    if (!closed.current) {
      closed.current = true;
      onClose();
    }
  };

  const onMockReturn = url => {
    if (/[?&]paid=1/.test(url)) {
      mockPaid(open.caseId);
    }
    close();
  };

  // Android back walks back through PayU's pages first.
  const onAndroidBack = () => (canGoBack.current ? web.current?.goBack() : close());

  return (
    <Modal visible animationType="slide" onRequestClose={onAndroidBack} presentationStyle="fullScreen">
      <SafeAreaView style={st.sheet} edges={['top', 'bottom']}>
        <View style={st.bar}>
          <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close payment page">
            <Icon name="close" size={20} color={colors.ink} />
          </Pressable>
          <View style={st.urlPill}>
            <Icon name="lock" size={12} color={J.green} />
            <Text style={st.urlText} numberOfLines={1}>
              {JOURNEY_MOCK.on ? 'payu.in (mock)' : hostOf(pageUrl || open.url)}
            </Text>
          </View>
          <View style={st.spin}>{loading ? <ActivityIndicator size="small" color={colors.ink} /> : null}</View>
        </View>
        <WebView
          ref={web}
          source={JOURNEY_MOCK.on ? {html: MOCK_PAYU_HTML} : {uri: open.url}}
          originWhitelist={['*']}
          onShouldStartLoadWithRequest={req => {
            if (JOURNEY_MOCK.on && req.url.startsWith(MOCK_PAYU_RETURN)) {
              onMockReturn(req.url);
              return false;
            }
            if (/^(https?|about|data|blob):/i.test(req.url)) {
              return true;
            }
            // upi://, intent://, tez:// … : PayU handing the payment to a UPI
            // app. The phone opens it; the sheet stays for when they return.
            Linking.openURL(appUrl(req.url)).catch(() => {});
            return false;
          }}
          onNavigationStateChange={nav => {
            canGoBack.current = nav.canGoBack;
            if (nav.url && /^https?:/i.test(nav.url)) {
              setPageUrl(nav.url);
            }
          }}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          startInLoadingState
          renderLoading={() => (
            <View style={st.webLoading}>
              <ActivityIndicator color={colors.ink} />
            </View>
          )}
          javaScriptEnabled
          domStorageEnabled
          setSupportMultipleWindows={false}
        />
      </SafeAreaView>
    </Modal>
  );
}

const st = StyleSheet.create({
  sheet: {flex: 1, backgroundColor: colors.bg},
  bar: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10},
  urlPill: {flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 32, borderRadius: 16, backgroundColor: colors.whiteA(0.06)},
  urlText: {fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted, maxWidth: 220},
  spin: {width: 20, alignItems: 'center'},
  webLoading: {...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg},
});

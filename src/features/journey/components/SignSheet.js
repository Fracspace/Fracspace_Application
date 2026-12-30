// Leegality's signing page (signings[].url) in a full-screen in-app browser,
// built like PayUSheet. The page sends the customer no way back to the app:
// they close it with our button, and the screen then reads the signings
// again. The url is personal: loaded as it is, with none of our headers,
// never stored or logged. The Aadhaar step may move to another company's
// https page, so any https address is allowed, not only leegality.com.
import React, {useRef, useState} from 'react';
import {ActivityIndicator, Modal, Pressable, StyleSheet, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {WebView} from 'react-native-webview';
import {Icon, Text, colors, fonts} from '@ui';
import {JOURNEY_MOCK, MOCK_SIGN_HTML, MOCK_SIGN_RETURN, mockSigned} from '../api';
import {J} from './parts';

export const SIGN_SHEET_TEXT = {back: 'Back to Fracspace', close: 'Close signing page'};

const hostOf = u => (/^https?:\/\/([^/?#]+)/i.exec(u || '') || [])[1] || '';

/** `open` = {id, caseId, url}; `onClose()` runs once whichever way the sheet closes. */
export function SignSheet({open, onClose}) {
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
      setPageUrl(null);
      onClose();
    }
  };

  // Android back walks back through the signing pages first.
  const onAndroidBack = () => (canGoBack.current ? web.current?.goBack() : close());

  return (
    <Modal visible animationType="slide" onRequestClose={onAndroidBack} presentationStyle="fullScreen">
      <SafeAreaView style={st.sheet} edges={['top', 'bottom']}>
        <View style={st.bar}>
          <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel={SIGN_SHEET_TEXT.close}>
            <Icon name="close" size={20} color={colors.ink} />
          </Pressable>
          <View style={st.urlPill}>
            <Icon name="lock" size={12} color={J.green} />
            <Text style={st.urlText} numberOfLines={1}>
              {JOURNEY_MOCK.on ? 'leegality.com (mock)' : hostOf(pageUrl || open.url)}
            </Text>
          </View>
          <View style={st.spin}>{loading ? <ActivityIndicator size="small" color={colors.ink} /> : null}</View>
        </View>
        <WebView
          ref={web}
          source={JOURNEY_MOCK.on ? {html: MOCK_SIGN_HTML} : {uri: open.url}}
          originWhitelist={['*']}
          onShouldStartLoadWithRequest={req => {
            if (JOURNEY_MOCK.on && req.url.startsWith(MOCK_SIGN_RETURN)) {
              if (/[?&]signed=1/.test(req.url)) {
                mockSigned(open.caseId);
              }
              close();
              return false;
            }
            // https pages (Leegality and the Aadhaar step), and the page's own blobs.
            return /^(https|about|data|blob):/i.test(req.url);
          }}
          onNavigationStateChange={nav => {
            canGoBack.current = nav.canGoBack;
            if (nav.url && /^https:/i.test(nav.url)) {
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
          cacheEnabled={false}
          incognito
        />
        <View style={st.foot}>
          <Pressable onPress={close} style={st.back} accessibilityRole="button" accessibilityLabel={SIGN_SHEET_TEXT.back}>
            <Text style={st.backT}>{SIGN_SHEET_TEXT.back}</Text>
          </Pressable>
        </View>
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
  foot: {paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6, borderTopWidth: 1, borderTopColor: colors.hairline, backgroundColor: colors.bg},
  back: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 24, backgroundColor: colors.ink},
  backT: {fontFamily: fonts.bold, fontSize: 14, color: colors.onInk},
  webLoading: {...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg},
});

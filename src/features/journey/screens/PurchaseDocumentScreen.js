// One ownership document (guide, Stage 6). Route `PurchaseDocument`, params
// {documentId, title}. Every open asks for a fresh signed link (it works for
// about 5 minutes and is never stored), then shows the PDF or the image.
// The file is fetched with no headers of ours. Asking for the link marks the
// document as opened, so My purchase is read again.
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Image, ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Button, Header, Screen, Text, colors, fonts, spacing} from '@ui';
import {getDocumentLink} from '../api';
import {documentError} from '../logic';
import {refreshJourney} from '../store';
import {SignInAgain} from '../components/SignInAgain';

export const VIEWER_TEXT = {
  failed: 'We couldn’t open this document.',
  retry: 'Try again',
  back: 'Back to my purchase',
};

// react-native-pdf is loaded when a PDF is shown, not at app start (same
// reason as the clipboard in parts.js).
const pdfView = () => {
  const mod = require('react-native-pdf');
  return mod.default || mod;
};

export function PurchaseDocumentScreen({route}) {
  const nav = useNavigation();
  const {documentId, title} = route?.params || {};
  const [link, setLink] = useState(null); // {url, fileType}
  const [err, setErr] = useState(null); // documentError(...)
  const [attempt, setAttempt] = useState(0);
  const alive = useRef(true);
  useEffect(() => () => (alive.current = false), []);

  useEffect(() => {
    if (!documentId) {
      setErr({message: VIEWER_TEXT.failed, gone: true});
      return;
    }
    setLink(null);
    setErr(null);
    getDocumentLink(documentId)
      .then(data => {
        refreshJourney(); // now opened: the "new" dot goes
        if (!alive.current) {
          return;
        }
        const url = typeof data?.url === 'string' && /^https:\/\//i.test(data.url) ? data.url : null;
        const fileType = String(data?.fileType || '').toLowerCase();
        if (!url) {
          setErr({message: VIEWER_TEXT.failed});
          return;
        }
        setLink({url, fileType});
      })
      .catch(e => {
        const x = documentError(e);
        if (x.reread) {
          refreshJourney();
        }
        if (alive.current) {
          setErr(x);
        }
      });
  }, [documentId, attempt]);

  const retry = useCallback(() => setAttempt(n => n + 1), []);

  const body = () => {
    if (err?.signIn) {
      return <SignInAgain message={err.message} style={s.pad} />;
    }
    if (err) {
      return (
        <View style={s.center}>
          <Text style={s.muted}>{err.message}</Text>
          {err.gone ? (
            <Button title={VIEWER_TEXT.back} variant="ghost" onPress={() => nav.goBack()} style={s.btn} />
          ) : (
            <Button title={VIEWER_TEXT.retry} variant="ghost" onPress={retry} style={s.btn} />
          )}
        </View>
      );
    }
    if (!link) {
      return (
        <View style={s.center}>
          <ActivityIndicator color={colors.ink} />
        </View>
      );
    }
    if (link.fileType === 'jpg' || link.fileType === 'jpeg' || link.fileType === 'png') {
      return (
        <ScrollView style={s.flex} contentContainerStyle={s.imgWrap} maximumZoomScale={4} minimumZoomScale={1} centerContent>
          <Image source={{uri: link.url}} style={s.img} resizeMode="contain" onError={() => setErr({message: VIEWER_TEXT.failed})} accessibilityLabel={title} />
        </ScrollView>
      );
    }
    const Pdf = pdfView();
    return (
      <Pdf
        source={{uri: link.url, cache: false}}
        trustAllCerts={false}
        style={s.pdf}
        renderActivityIndicator={() => <ActivityIndicator color={colors.ink} />}
        onError={() => alive.current && setErr({message: VIEWER_TEXT.failed})}
      />
    );
  };

  return (
    <Screen withTabBar={false} header={<Header title={title || ''} back />}>
      {body()}
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: {flex: 1},
  pad: {marginHorizontal: spacing.gutter, marginTop: 8},
  center: {flex: 1, paddingTop: 80, paddingHorizontal: spacing.gutter, alignItems: 'center'},
  muted: {fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.label, textAlign: 'center'},
  btn: {marginTop: 16},
  pdf: {flex: 1, backgroundColor: 'transparent'},
  imgWrap: {flexGrow: 1, justifyContent: 'center', padding: 12},
  img: {width: '100%', aspectRatio: 0.75},
});

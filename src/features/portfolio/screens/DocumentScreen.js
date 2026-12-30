// A property document (agreement, deed …) in the dark theme. Answers the legacy
// `DisplayDoc` route (params {Link, title?}) when NEW_UI is on; the old viewer
// had a white page and a navy bar.
import React, {useState} from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {Header, Screen, Text, colors, fonts, spacing} from '@ui';

// react-native-pdf is loaded when a PDF is shown, not at app start.
const pdfView = () => {
  const mod = require('react-native-pdf');
  return mod.default || mod;
};

export function DocumentScreen({route}) {
  const {Link: link, title} = route?.params || {};
  const [failed, setFailed] = useState(false);
  const Pdf = link && !failed ? pdfView() : null;
  return (
    <Screen withTabBar={false} header={<Header title={title || ''} back />}>
      {Pdf ? (
        <Pdf
          source={{uri: link, cache: true}}
          trustAllCerts={false}
          style={s.pdf}
          renderActivityIndicator={() => <ActivityIndicator color={colors.ink} />}
          onError={() => setFailed(true)}
        />
      ) : (
        <View style={s.center}>
          <Text style={s.muted}>We couldn’t open this document.</Text>
        </View>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  pdf: {flex: 1, backgroundColor: 'transparent'},
  center: {flex: 1, paddingTop: 80, paddingHorizontal: spacing.gutter, alignItems: 'center'},
  muted: {fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.label, textAlign: 'center'},
});

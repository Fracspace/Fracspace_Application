// `.done`: "Property submitted" with the board's summary, "Back to profile"
// and "Submit another property".
import React from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import Animated, {FadeIn, ZoomIn} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Button, Icon, PressScale, Text, colors, fonts} from '@ui';

export function Done({rows, reference, onBack, onAgain}) {
  const insets = useSafeAreaInsets();
  return (
    <Animated.View entering={FadeIn.duration(400)} style={styles.done} accessibilityLiveRegion="polite">
      {/* Padding inside the scroll content, so the last button isn't cut off on short screens. */}
      <ScrollView contentContainerStyle={[styles.body, {paddingTop: insets.top + 28, paddingBottom: insets.bottom + 20}]} showsVerticalScrollIndicator={false}>
        <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.ck}>
          <Icon name="check" size={34} color={colors.positiveBright} strokeWidth={2.6} />
        </Animated.View>
        <Text style={styles.t} accessibilityRole="header">
          Property submitted
        </Text>
        <Text style={styles.s}>Thank you! Our team will review your property and call you within 2–3 working days.</Text>
        <View style={styles.sum}>
          {reference ? <Row k="Reference" v={reference} /> : null}
          {rows.map(([k, v]) => (
            <Row key={k} k={k} v={v} />
          ))}
        </View>
        <Button title="Back to profile" size="lg" onPress={onBack} style={styles.cta} />
        <PressScale to={0.97} onPress={onAgain} accessibilityRole="button" style={styles.ghost}>
          <Text style={styles.ghostT}>Submit another property</Text>
        </PressScale>
      </ScrollView>
    </Animated.View>
  );
}

function Row({k, v}) {
  return (
    <View style={styles.row}>
      <Text style={styles.k}>{k}</Text>
      <Text style={styles.v} numberOfLines={k === 'Message' ? 3 : 1}>
        {v}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  done: {...StyleSheet.absoluteFillObject, zIndex: 40, elevation: 40, backgroundColor: colors.bg},
  body: {flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28},
  ck: {width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(110,231,160,0.14)', borderWidth: 10, borderColor: 'rgba(110,231,160,0.06)'},
  t: {marginTop: 22, fontFamily: fonts.extrabold, fontSize: 22, color: colors.white, textAlign: 'center'},
  s: {marginTop: 8, maxWidth: 290, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19.5, color: colors.label, textAlign: 'center'},
  sum: {alignSelf: 'stretch', marginTop: 22, paddingVertical: 14, paddingHorizontal: 16, gap: 9, borderRadius: 18, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)'},
  row: {flexDirection: 'row', justifyContent: 'space-between', gap: 12},
  k: {fontFamily: fonts.regular, fontSize: 12.5, color: colors.label},
  v: {flex: 1, minWidth: 0, textAlign: 'right', fontFamily: fonts.bold, fontSize: 12.5, color: colors.white},
  cta: {alignSelf: 'stretch', marginTop: 22},
  ghost: {alignSelf: 'stretch', height: 50, marginTop: 10, borderRadius: 999, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.borderStrong},
  ghostT: {fontFamily: fonts.bold, fontSize: 14, color: colors.text},
});

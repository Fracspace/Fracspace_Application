// "Paid successfully": one withdrawal's detail, opened from Wallet → History.
// The old PaidSuccessfully.js in the dark theme, same content and step rules
// (withdrawalDetailOf). Takes over the legacy `PaidSuccessfully` route,
// params {tranDetail}.
import React from 'react';
import {Image, Linking, Pressable, StyleSheet, View} from 'react-native';
import Animated, {FadeInDown} from 'react-native-reanimated';
import {useRoute} from '@react-navigation/native';
import {GlassCard, Header, Icon, Screen, Text, colors, fonts, spacing} from '@ui';
import {inr} from '@utils/money';
import {withdrawalDetailOf} from '../logic';

const LOGO = require('@assets/images/fracspace-logo.png');
const SUPPORT_EMAIL = 'support@fracspace.com';
const SUPPORT_PHONE = '+919880626111';

function Step({step, last}) {
  return (
    <View style={styles.step}>
      <View style={styles.rail}>
        <View style={[styles.dot, step.done && styles.dotOn]}>{step.done ? <Icon name="check" size={12} color={colors.onInk} strokeWidth={3} /> : null}</View>
        {last ? null : <View style={[styles.line, step.done && styles.lineOn]} />}
      </View>
      <View style={[styles.stepBody, !last && styles.stepGap]}>
        <Text style={styles.stepTitle}>{step.title}</Text>
        {step.note ? <Text variant="caption" style={styles.stepNote}>{step.note}</Text> : null}
      </View>
    </View>
  );
}

export function WithdrawalDetailScreen() {
  const route = useRoute();
  const d = withdrawalDetailOf(route.params?.tranDetail);

  return (
    <Screen scroll header={<Header back title="Paid successfully" />}>
      <Animated.View entering={FadeInDown.duration(500)} style={styles.wrap}>
        <GlassCard padding={20}>
          <Text style={styles.amount}>{inr(d.amount)}</Text>
          {d.withdrawnOn ? <Text variant="caption">Withdrawn on {d.withdrawnOn}</Text> : null}
          {d.account ? <Text variant="caption" style={styles.mt2}>To {d.account}</Text> : null}

          <View style={styles.rule} />

          <Text variant="label" style={styles.label}>
            Payment details
          </Text>
          {d.steps.map((s, i) => (
            <Step key={s.key} step={s} last={i === d.steps.length - 1} />
          ))}

          <View style={styles.rule} />

          <Text style={styles.helpTitle}>Need help?</Text>
          <Text variant="small" color="muted" style={styles.helpText}>
            For any payment-related issues, please contact your sales representative.
          </Text>
          <View style={styles.contact}>
            <View style={styles.logoBox}>
              <Image source={LOGO} resizeMode="contain" style={styles.logo} />
            </View>
            <View style={styles.flex}>
              <Pressable onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() => {})} accessibilityRole="link">
                <Text style={styles.contactLine}>{SUPPORT_EMAIL}</Text>
              </Pressable>
              <Pressable onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`).catch(() => {})} accessibilityRole="link">
                <Text variant="caption" style={styles.mt2}>
                  {SUPPORT_PHONE}
                </Text>
              </Pressable>
            </View>
          </View>
        </GlassCard>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: {paddingHorizontal: spacing.gutter, paddingTop: 12, paddingBottom: 40},
  amount: {fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 38, letterSpacing: -0.6, color: colors.white, includeFontPadding: false, marginBottom: 4},
  mt2: {marginTop: 2},
  rule: {height: 1, backgroundColor: colors.hairline, marginVertical: 18},
  label: {marginBottom: 14},
  step: {flexDirection: 'row', gap: 12},
  rail: {alignItems: 'center', width: 22},
  dot: {width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.whiteA(0.25), alignItems: 'center', justifyContent: 'center'},
  dotOn: {backgroundColor: colors.positiveBright, borderColor: colors.positiveBright},
  line: {flex: 1, width: 1.5, marginVertical: 4, backgroundColor: colors.whiteA(0.14)},
  lineOn: {backgroundColor: 'rgba(110,231,160,0.5)'},
  stepBody: {flex: 1, paddingTop: 1},
  stepGap: {paddingBottom: 18},
  stepTitle: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  stepNote: {marginTop: 3, lineHeight: 16},
  helpTitle: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  helpText: {marginTop: 4, lineHeight: 18},
  contact: {flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14},
  logoBox: {width: 64, height: 64, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bgRaised, alignItems: 'center', justifyContent: 'center'},
  logo: {width: 52, height: 14, tintColor: colors.white},
  flex: {flex: 1},
  contactLine: {fontFamily: fonts.semibold, fontSize: 13, color: colors.periwinkle},
});

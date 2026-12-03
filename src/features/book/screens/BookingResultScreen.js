// The booking result, styled after the success view of the BookFracV2B board
// (`.ok`). Answers the legacy `PaymentSummary` route, which the legacy
// PaymentPage opens with replace() after verifying the payment and recording
// the booking. Behaviour kept from Screen/Version2_O/PaymentSummaryScreen.js:
// the analytics event, the wording, and leaving resets the stack to Home so
// Back can never reach the payment page again.
// Left out from the board: the Passport stamp animation and its "complete
// your full payment to earn this stamp" copy (Passport is Phase 4, and the
// copy is new product wording).
import React, {useCallback, useEffect} from 'react';
import {BackHandler, Image, ScrollView, StatusBar, StyleSheet, View} from 'react-native';
import Animated, {ZoomIn} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation, useRoute} from '@react-navigation/native';
import {Button, GlassCard, Icon, Text, colors, enterUp, fonts, ls} from '@ui';
import {trackPaymentFailed, trackPurchase} from '@legacy/index';
import {amountLabel, resultOf} from '../logic';

function Row({label, value, strong, tone}) {
  if (value == null || value === '') {
    return null;
  }
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, strong && styles.rowStrong]}>{label}</Text>
      <Text style={[styles.rowValue, strong && styles.rowStrong, tone && {color: tone}]} selectable>
        {value}
      </Text>
    </View>
  );
}

export function BookingResultScreen() {
  const nav = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const r = resultOf(route.params);
  const ok = r.success;
  const accent = ok ? colors.positiveBright : colors.negative;

  useEffect(() => {
    if (ok) {
      trackPurchase('property', {value: parseFloat(r.total), transactionId: r.txnId || r.bookingId});
    } else {
      trackPaymentFailed('property', r.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goHome = useCallback(() => nav.reset({index: 0, routes: [{name: 'BottomNavigations'}]}), [nav]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      goHome();
      return true;
    });
    return () => sub.remove();
  }, [goHome]);

  const count = Number(r.count) || 0;

  return (
    <View style={[styles.root, {paddingTop: insets.top}]}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
      <ScrollView contentContainerStyle={[styles.content, {paddingBottom: 24 + insets.bottom}]} showsVerticalScrollIndicator={false}>
        <Animated.View entering={ZoomIn.springify().damping(14)} style={[styles.badge, ok ? styles.badgeOk : styles.badgeBad]}>
          <Icon name={ok ? 'check' : 'close'} size={13} color={accent} />
          <Text style={[styles.badgeText, {color: accent}]}>{ok ? 'PAYMENT SUCCESSFUL' : 'PAYMENT FAILED'}</Text>
        </Animated.View>

        <Animated.View entering={enterUp(1)} style={styles.head}>
          <Text style={styles.amount}>{amountLabel(r.total)}</Text>
          <Text style={styles.sub}>{ok ? 'Congratulations - your frac is now confirmed' : 'The booking was unsuccessful.'}</Text>
          {ok && count ? (
            <Text style={styles.reserved}>
              {count} {count === 1 ? 'frac' : 'fracs'} reserved · {r.name}
            </Text>
          ) : null}
        </Animated.View>

        <Animated.View entering={enterUp(2)}>
          <GlassCard radius={24} style={styles.stay}>
            {r.image ? <Image source={{uri: r.image}} style={styles.img} /> : <View style={[styles.img, styles.noImg]} />}
            <View style={styles.flex}>
              <Text style={styles.name} numberOfLines={2}>
                {r.name}
              </Text>
              {r.location ? (
                <Text style={styles.meta} numberOfLines={1}>
                  {r.location}
                </Text>
              ) : null}
              <View style={[styles.status, ok ? styles.badgeOk : styles.badgeBad]}>
                <Text style={[styles.statusText, {color: accent}]}>{ok ? 'Frac Reserved' : 'Booking Failed'}</Text>
              </View>
            </View>
          </GlassCard>
        </Animated.View>

        <Animated.View entering={enterUp(3)}>
          <GlassCard radius={24} style={styles.card}>
            <Text style={styles.cap}>PRICE DETAILS</Text>
            <Row label="Booking Amount" value={amountLabel(r.base)} />
            <Row label="No of Fracs" value={r.count != null ? String(r.count) : ''} />
            <Row label="Tax & GST Charges" value={amountLabel(r.tax)} />
            <View style={styles.div} />
            <Row label="Total Amount" value={amountLabel(r.total)} strong tone={ok ? undefined : colors.negative} />
          </GlassCard>
        </Animated.View>

        <Animated.View entering={enterUp(4)}>
          <GlassCard radius={24} style={styles.card}>
            <Row label="Booking ID" value={r.bookingId} />
            <Row label="Transaction ID" value={r.txnId} />
            <Row label="Time" value={r.time} />
          </GlassCard>
        </Animated.View>

        {r.message ? <Text style={[styles.msg, {color: accent}]}>{r.message}</Text> : null}
      </ScrollView>
      <View style={[styles.foot, {paddingBottom: 16 + insets.bottom}]}>
        <Button title="Back to Home" variant="block" onPress={goHome} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.bg},
  content: {paddingHorizontal: 20, paddingTop: 40, gap: 14, alignItems: 'stretch'},
  flex: {flex: 1, minWidth: 0},
  badge: {alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, height: 30, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1},
  badgeOk: {backgroundColor: 'rgba(110,231,160,0.1)', borderColor: 'rgba(110,231,160,0.3)'},
  badgeBad: {backgroundColor: 'rgba(255,154,142,0.1)', borderColor: 'rgba(255,154,142,0.3)'},
  badgeText: {fontFamily: fonts.extrabold, fontSize: 11, letterSpacing: ls(0.1, 11), includeFontPadding: false},
  head: {alignItems: 'center', marginTop: 4, marginBottom: 6},
  amount: {fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 36, color: colors.white, includeFontPadding: false},
  sub: {fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginTop: 4, textAlign: 'center'},
  reserved: {fontFamily: fonts.semibold, fontSize: 12, color: colors.white, marginTop: 4, textAlign: 'center'},
  stay: {flexDirection: 'row', gap: 12, padding: 10, alignItems: 'center'},
  img: {width: 72, height: 72, borderRadius: 14},
  noImg: {backgroundColor: colors.glassMid},
  name: {fontFamily: fonts.bold, fontSize: 15, color: colors.white},
  meta: {fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted, marginTop: 2},
  status: {alignSelf: 'flex-start', marginTop: 6, height: 22, paddingHorizontal: 8, borderRadius: 999, borderWidth: 1, justifyContent: 'center'},
  statusText: {fontFamily: fonts.bold, fontSize: 10, includeFontPadding: false},
  card: {padding: 16, gap: 10},
  cap: {fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: ls(0.14, 10.5), color: '#8E887F'},
  row: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12},
  rowLabel: {fontFamily: fonts.regular, fontSize: 13, color: colors.label},
  rowValue: {flexShrink: 1, textAlign: 'right', fontFamily: fonts.bold, fontSize: 13, color: colors.white},
  rowStrong: {fontFamily: fonts.extrabold, fontSize: 15, color: colors.white},
  div: {height: 1, backgroundColor: colors.hairline},
  msg: {fontFamily: fonts.semibold, fontSize: 12.5, lineHeight: 18, textAlign: 'center', paddingHorizontal: 8},
  foot: {paddingHorizontal: 20, paddingTop: 12, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.hairline},
});

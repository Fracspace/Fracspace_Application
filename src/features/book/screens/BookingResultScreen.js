// The booking result. Success follows the board's `.ok` view (BookFracV2B):
// the glow, the "BOOKING AMOUNT PAID" pill, the amount, "NN frac reserved ·
// name", "Paid via payment gateway", Back to home. The board has no failure
// view; this one uses the same dark look with the amount, the reason, the
// legacy refund sentence where the old message carried it (word for word),
// Retry and Contact support.
//
// Answers the legacy `PaymentSummary` route, which the legacy PaymentPage opens
// with replace() after verifying the payment and recording the booking.
// Kept from Screen/Version2_O/PaymentSummaryScreen.js: the analytics events and
// leaving resets the stack, so Back can never reach the payment page again.
// Left out, as the owner decided (3 Dec 2026): the Passport stamp moment.
import React, {useCallback, useEffect} from 'react';
import {BackHandler, Image, Linking, ScrollView, StatusBar, StyleSheet, View} from 'react-native';
import Animated, {FadeIn} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg, {Defs, RadialGradient, Rect, Stop} from 'react-native-svg';
import {useNavigation, useRoute} from '@react-navigation/native';
import {Button, E, GlassCard, Icon, Text, colors, enterUp, fonts, ls} from '@ui';
import {trackPaymentFailed, trackPurchase} from '@legacy/index';
import {OUTCOME_BADGE, amountLabel, reservedLabel, resultOf, supportMailto} from '../logic';

const SUPPORT_EMAIL = 'support@fracspace.com';

// Board `.paid`/`.okh`/`.msg`/`.okbtn`: rise 12 px over .5s, staggered.
const up = (delay, i = 0) => enterUp(i, {delay, step: 100, duration: 500, dy: 12, easing: E.out});

const TONE = {
  ok: {fg: colors.positiveBright, bg: 'rgba(110,231,160,0.1)', line: 'rgba(110,231,160,0.3)', glow: '255,255,255', glowA: 0.12},
  bad: {fg: colors.negative, bg: 'rgba(255,154,142,0.1)', line: 'rgba(255,154,142,0.3)', glow: '255,154,142', glowA: 0.1},
  wait: {fg: '#F1C27A', bg: 'rgba(241,194,122,0.1)', line: 'rgba(241,194,122,0.3)', glow: '241,194,122', glowA: 0.1},
};

/** `.ok` background: radial-gradient(circle at 50% 42%, glow, transparent 55%). Static art. */
function Glow({rgb, alpha}) {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <RadialGradient id="okGlow" cx="50%" cy="42%" r="55%">
          <Stop offset="0" stopColor={`rgb(${rgb})`} stopOpacity={alpha} />
          <Stop offset="1" stopColor={`rgb(${rgb})`} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#okGlow)" />
    </Svg>
  );
}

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
  const ok = r.kind === 'success';
  const tone = ok ? TONE.ok : r.kind === 'paid' ? TONE.wait : TONE.bad;

  useEffect(() => {
    if (ok) {
      trackPurchase('property', {value: parseFloat(r.total), transactionId: r.txnId || r.bookingId});
    } else {
      trackPaymentFailed('property', r.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goHome = useCallback(() => nav.reset({index: 0, routes: [{name: 'BottomNavigations'}]}), [nav]);

  // Retry opens Book again for the same property, on a fresh stack (the old
  // payment page is gone). Without a property there is nothing to reopen.
  const property = route.params?.property;
  const retry = useCallback(() => {
    if (!property?._id) {
      goHome();
      return;
    }
    nav.reset({index: 1, routes: [{name: 'BottomNavigations'}, {name: 'Book', params: {Id: property._id, property}}]});
  }, [nav, property, goHome]);

  const support = useCallback(() => {
    Linking.openURL(supportMailto(SUPPORT_EMAIL, r)).catch(() => {});
  }, [r]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      goHome();
      return true;
    });
    return () => sub.remove();
  }, [goHome]);

  const reserved = reservedLabel(r.count);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
      <Animated.View entering={FadeIn.duration(300)} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Glow rgb={tone.glow} alpha={tone.glowA} />
      </Animated.View>
      <ScrollView contentContainerStyle={[styles.content, {paddingTop: 56 + insets.top}]} showsVerticalScrollIndicator={false}>
        <Animated.View entering={up(100)} style={[styles.badge, {backgroundColor: tone.bg, borderColor: tone.line}]}>
          <Icon name={ok ? 'check' : r.kind === 'paid' ? 'info' : 'close'} size={13} color={tone.fg} />
          <Text style={[styles.badgeText, {color: tone.fg}]}>{OUTCOME_BADGE[r.kind]}</Text>
        </Animated.View>

        <Animated.View entering={up(200)} style={styles.head}>
          <Text style={styles.amount}>{amountLabel(r.total)}</Text>
          {ok ? (
            <>
              <Text style={styles.sub} numberOfLines={2}>
                {[reserved, r.name !== '-' ? r.name : ''].filter(Boolean).join(' · ')}
              </Text>
              <Text style={styles.via}>Paid via payment gateway</Text>
            </>
          ) : (
            <Text style={[styles.reason, {color: tone.fg}]}>{r.reason}</Text>
          )}
        </Animated.View>

        {r.refundNote ? (
          <Animated.View entering={up(300)} style={styles.note}>
            <Icon name="info" size={14} color={colors.textMuted} />
            <Text style={styles.noteText}>{r.refundNote}</Text>
          </Animated.View>
        ) : null}

        <Animated.View entering={up(350)}>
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
              <View style={[styles.status, {backgroundColor: tone.bg, borderColor: tone.line}]}>
                <Text style={[styles.statusText, {color: tone.fg}]}>{ok ? 'Frac Reserved' : r.kind === 'paid' ? 'Awaiting confirmation' : 'Booking Failed'}</Text>
              </View>
            </View>
          </GlassCard>
        </Animated.View>

        <Animated.View entering={up(450)}>
          <GlassCard radius={24} style={styles.card}>
            <Text style={styles.cap}>PRICE DETAILS</Text>
            <Row label="Booking Amount" value={amountLabel(r.base)} />
            <Row label="No of Fracs" value={r.count != null ? String(r.count) : ''} />
            <Row label="Tax & GST Charges" value={amountLabel(r.tax)} />
            <View style={styles.div} />
            <Row label="Total Amount" value={amountLabel(r.total)} strong tone={ok ? undefined : tone.fg} />
          </GlassCard>
        </Animated.View>

        {r.bookingId || r.txnId || r.time ? (
          <Animated.View entering={up(550)}>
            <GlassCard radius={24} style={styles.card}>
              <Row label="Booking ID" value={r.bookingId} />
              <Row label="Transaction ID" value={r.txnId} />
              <Row label="Time" value={r.time} />
            </GlassCard>
          </Animated.View>
        ) : null}
      </ScrollView>

      <Animated.View entering={up(650)} style={[styles.foot, {paddingBottom: 16 + insets.bottom}]}>
        {ok ? (
          <Button title="Back to home" variant="block" onPress={goHome} />
        ) : r.canRetry ? (
          <>
            <Button title="Retry payment" variant="block" onPress={retry} />
            <View style={styles.footRow}>
              <Button title="Contact support" variant="ghost" onPress={support} style={styles.flex} />
              <Button title="Back to home" variant="ghost" onPress={goHome} style={styles.flex} />
            </View>
          </>
        ) : (
          <>
            <Button title="Contact support" variant="block" onPress={support} />
            <Button title="Back to home" variant="ghost" onPress={goHome} style={styles.stretch} />
          </>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.bg},
  content: {paddingHorizontal: 20, paddingBottom: 24, gap: 14, alignItems: 'stretch'},
  flex: {flex: 1, minWidth: 0},
  stretch: {alignSelf: 'stretch'},
  badge: {alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, height: 30, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1},
  badgeText: {fontFamily: fonts.extrabold, fontSize: 11, letterSpacing: ls(0.1, 11), includeFontPadding: false},
  head: {alignItems: 'center', marginTop: 0, marginBottom: 6},
  amount: {fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 36, color: colors.white, includeFontPadding: false},
  sub: {fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginTop: 4, textAlign: 'center'},
  via: {fontFamily: fonts.regular, fontSize: 11, color: colors.white, marginTop: 4, textAlign: 'center'},
  reason: {fontFamily: fonts.semibold, fontSize: 13, lineHeight: 19, marginTop: 6, textAlign: 'center', paddingHorizontal: 8},
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: colors.whiteA(0.04),
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  noteText: {flex: 1, fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.textMuted},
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
  foot: {gap: 10, paddingHorizontal: 20, paddingTop: 12, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.hairline},
  footRow: {flexDirection: 'row', gap: 10},
});

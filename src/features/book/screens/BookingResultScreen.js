// The booking result. Success follows the board's `.ok` view (BookFracV2B):
// the glow, the "BOOKING AMOUNT PAID" pill, the amount, "NN frac reserved ·
// name", "Paid via payment gateway", Back to home. The board has no failure
// view; this one uses the same dark look with the amount, the reason, the
// legacy refund sentence where the old message carried it (word for word),
// Retry and Contact support.
//
// Answers the legacy `PaymentSummary` route, which the legacy PaymentPage opens
// with replace() after verifying the payment and recording the booking.
// In-app PayU (params.inApp, from Book or a relaunch banner) shows the
// server's outcome instead: confirmed, pending (asks again every
// pollAfterMs), failed (Pay again while the hold lasts), expired (Book
// again) or review (support only), each with the server's message as is.
// Kept from Screen/Version2_O/PaymentSummaryScreen.js: the analytics events and
// leaving resets the stack, so Back can never reach the payment page again.
// The Passport stamp moment (board `.stage`/`.msg`) plays on success, with the
// board's wording (owner's OK, 9 Dec 2026; left out until then).
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Alert, AppState, BackHandler, Image, Linking, ScrollView, StatusBar, StyleSheet, View} from 'react-native';
import Animated, {FadeIn} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg, {Defs, RadialGradient, Rect, Stop} from 'react-native-svg';
import {useNavigation, useRoute} from '@react-navigation/native';
import {Button, E, GlassCard, Icon, Text, colors, enterUp, fonts, ls} from '@ui';
import {trackPaymentFailed, trackPurchase} from '@legacy/index';
import {OUTCOME_BADGE, amountLabel, fracResultOf, holdLeftLabel, payErrorOf, reservedLabel, resultOf, supportMailto} from '../logic';
import {checkout, forget, getPaymentStatus, own, payAgain} from '../inApp';
import {StampMoment} from '../components/StampMoment';

const SUPPORT_EMAIL = 'support@fracspace.com';
// How long this screen keeps asking while a payment is pending; after that
// the launch check (inApp.recoverFracBookings) picks it up.
const POLL_FOR_MS = 120000;

/**
 * In-app outcome, kept fresh: asks the server again while pending, and runs
 * Pay again. A no-op for the legacy params.
 */
function useInAppOutcome(params) {
  const inApp = params?.inApp === true;
  const [state, setState] = useState(() => ({booking: params?.booking || null, next: params?.next || 'pending', wait: params?.pollAfterMs || 3000}));
  const [slow, setSlow] = useState(false);
  const [busy, setBusy] = useState(false);
  const since = useRef(Date.now());
  const id = state.booking?.id;

  // Keep the launch check off this booking while it is on screen; once its
  // end is shown, the phone can forget it.
  useEffect(() => (inApp && id ? own(id) : undefined), [inApp, id]);
  useEffect(() => {
    if (inApp && id && state.next !== 'pending') {
      forget(id);
    }
  }, [inApp, id, state.next]);

  const ask = useCallback(() => {
    if (!id) {
      return Promise.resolve();
    }
    return getPaymentStatus(id)
      .then(st => setState(s => ({booking: st.booking || s.booking, next: st.next, wait: st.pollAfterMs})))
      .catch(() => {});
  }, [id]);

  useEffect(() => {
    if (!inApp || state.next !== 'pending' || busy) {
      return undefined;
    }
    if (Date.now() - since.current > POLL_FOR_MS) {
      setSlow(true);
      return undefined;
    }
    const t = setTimeout(ask, state.wait);
    return () => clearTimeout(t);
  }, [inApp, state, busy, ask]);

  useEffect(() => {
    if (!inApp) {
      return undefined;
    }
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active' && state.next === 'pending') {
        since.current = Date.now();
        setSlow(false);
        ask();
      }
    });
    return () => sub.remove();
  }, [inApp, state.next, ask]);

  const retry = useCallback(async () => {
    if (!id || busy) {
      return;
    }
    setBusy(true);
    try {
      const start = await payAgain(id);
      if (!start.payment) {
        Alert.alert('Payment couldn’t start', 'Please try again.');
        return;
      }
      const st = await checkout(start);
      since.current = Date.now();
      setSlow(false);
      setState({booking: st.booking || start.booking, next: st.next, wait: st.pollAfterMs});
    } catch (e) {
      const er = payErrorOf(e);
      Alert.alert(er.title, er.message);
      if (er.action === 'restart' || er.code === 'already_paid') {
        ask();
      }
    } finally {
      setBusy(false);
    }
  }, [id, busy, ask]);

  return {inApp, state, slow, busy, retry};
}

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
  const app = useInAppOutcome(route.params);
  // While a failed try's fracs are held: count the hold down every second,
  // and "Pay again" turns into "Book again" the moment it runs out.
  const [now, setNow] = useState(Date.now());
  const holdAt = app.inApp && app.state.next === 'failed' ? app.state.booking?.holdExpiresAt : null;
  const holding = holdAt != null && holdAt > now;
  useEffect(() => {
    if (!holding) {
      return undefined;
    }
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [holding]);
  const holdLeft = holding ? holdLeftLabel(holdAt, now) : '';
  const r = app.inApp ? fracResultOf({booking: app.state.booking, next: app.state.next, property: route.params?.property}) : resultOf(route.params);
  const ok = r.kind === 'success';
  const waiting = r.kind === 'paid' || r.kind === 'pending' || r.kind === 'review';
  const tone = ok ? TONE.ok : waiting ? TONE.wait : TONE.bad;

  // One event per outcome shown (a pending payment that later confirms counts once, as a purchase).
  const tracked = useRef(null);
  useEffect(() => {
    if (r.kind === 'pending' || tracked.current === r.kind) {
      return;
    }
    tracked.current = r.kind;
    if (ok) {
      if (!r.test) {
        trackPurchase('property', {value: parseFloat(r.total), transactionId: r.txnId || r.bookingId});
      }
    } else if (r.kind !== 'review') {
      trackPaymentFailed('property', r.message);
    }
  }, [r.kind, ok, r.test, r.total, r.txnId, r.bookingId, r.message]);

  const goHome = useCallback(() => nav.reset({index: 0, routes: [{name: 'BottomNavigations'}]}), [nav]);

  // Retry opens Book again for the same property, on a fresh stack (the old
  // payment page is gone). Without a property there is nothing to reopen.
  const property = route.params?.property;
  const propertyId = property?._id || app.state.booking?.propertyId;
  const rebook = useCallback(() => {
    if (!propertyId) {
      goHome();
      return;
    }
    nav.reset({index: 1, routes: [{name: 'BottomNavigations'}, {name: 'Book', params: {Id: propertyId, property}}]});
  }, [nav, property, propertyId, goHome]);

  const support = useCallback(() => {
    Linking.openURL(supportMailto(SUPPORT_EMAIL, r)).catch(() => {});
  }, [r]);

  // No iOS swipe-back to the property page; leaving goes home, like Android back.
  useEffect(() => {
    nav.setOptions({gestureEnabled: false});
  }, [nav]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!app.busy) {
        goHome();
      }
      return true;
    });
    return () => sub.remove();
  }, [goHome, app.busy]);

  const reserved = reservedLabel(r.count);
  // On success the cards wait for the stamp moment (board: message at 2.75s).
  const after = ok ? 2550 : 0;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
      <Animated.View entering={FadeIn.duration(300)} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Glow rgb={tone.glow} alpha={tone.glowA} />
      </Animated.View>
      <ScrollView contentContainerStyle={[styles.content, {paddingTop: 56 + insets.top}]} showsVerticalScrollIndicator={false}>
        <Animated.View entering={up(100)} style={[styles.badge, {backgroundColor: tone.bg, borderColor: tone.line}]}>
          <Icon name={ok ? 'check' : waiting ? 'info' : 'close'} size={13} color={tone.fg} />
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
          {r.test ? <Text style={styles.test}>Test booking (₹1)</Text> : null}
          {r.kind === 'pending' && app.slow ? <Text style={styles.sub}>Still waiting for your bank. We’ll show it here when it comes through.</Text> : null}
        </Animated.View>

        {ok ? (
          <>
            <StampMoment city={r.location} />
            <Animated.View entering={up(2750)} style={styles.msg}>
              <Text style={styles.msgTitle}>{r.location ? `Your ${r.location} stamp is waiting` : 'Your stamp is waiting'}</Text>
              <Text style={styles.msgText}>Complete your full payment to earn this stamp and unlock your ownership benefits.</Text>
            </Animated.View>
          </>
        ) : null}

        {r.refundNote ? (
          <Animated.View entering={up(300)} style={styles.note}>
            <Icon name="info" size={14} color={colors.textMuted} />
            <Text style={styles.noteText}>{r.refundNote}</Text>
          </Animated.View>
        ) : null}

        <Animated.View entering={up(350 + after)}>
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
                <Text style={[styles.statusText, {color: tone.fg}]}>{STATUS_PILL[r.kind] || 'Booking Failed'}</Text>
              </View>
            </View>
          </GlassCard>
        </Animated.View>

        <Animated.View entering={up(450 + after)}>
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
          <Animated.View entering={up(550 + after)}>
            <GlassCard radius={24} style={styles.card}>
              <Row label="Booking ID" value={r.bookingId} />
              <Row label="Transaction ID" value={r.txnId} />
              <Row label="Time" value={r.time} />
            </GlassCard>
          </Animated.View>
        ) : null}
      </ScrollView>

      <Animated.View entering={up(ok ? 3050 : 650)} style={[styles.foot, {paddingBottom: 16 + insets.bottom}]}>
        {ok || r.kind === 'pending' ? (
          <Button title="Back to home" variant={ok ? 'block' : 'ghost'} onPress={goHome} style={styles.stretch} />
        ) : r.canRetry || r.canRebook ? (
          <>
            {r.inApp && r.canRetry && holdLeft ? (
              <Text style={styles.hold}>
                Your fracs are held for <Text style={styles.holdTime}>{holdLeft}</Text>
              </Text>
            ) : null}
            {r.inApp && r.canRetry ? (
              <Button title={app.busy ? 'Opening payment…' : 'Pay again'} variant="block" onPress={app.retry} disabled={app.busy} />
            ) : (
              <Button title={r.inApp ? 'Book again' : 'Retry payment'} variant="block" onPress={rebook} />
            )}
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

const STATUS_PILL = {
  success: 'Frac Reserved',
  paid: 'Awaiting confirmation',
  pending: 'Checking payment',
  review: 'Under review',
  expired: 'Hold expired',
  failed: 'Booking Failed',
  cancelled: 'Booking Failed',
};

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
  msg: {alignSelf: 'center', maxWidth: 300, alignItems: 'center', marginTop: -4, marginBottom: 6},
  msgTitle: {fontFamily: fonts.bold, fontSize: 16, color: colors.white, textAlign: 'center'},
  msgText: {fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 19, color: colors.muted, marginTop: 6, textAlign: 'center'},
  test: {fontFamily: fonts.bold, fontSize: 11, color: '#F1C27A', marginTop: 6, textAlign: 'center'},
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
  hold: {fontFamily: fonts.regular, fontSize: 12.5, color: colors.textMuted, textAlign: 'center'},
  holdTime: {fontFamily: fonts.bold, color: colors.white, fontVariant: ['tabular-nums']},
  footRow: {flexDirection: 'row', gap: 10},
});

// Paying in the app (backend, 28 Dec 2026): opens PayU CheckoutPro for a
// payment PurchasePay started, tells the server how it closed, and asks again
// every pollAfterMs while it says pending (5 minutes at most). Only the
// server's next "success" shows as paid, never the SDK's own event.
// Route `PurchaseAppPay`, params {caseId, payment} (startAppPayment's payment).
import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, BackHandler, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Button, Icon, Screen, Text, colors, fonts} from '@ui';
import {checkoutApp, getAppPayment} from '../api';
import {refreshJourney} from '../store';
import {money} from '../logic';
import {J} from '../components/parts';
import {backToPurchase} from './PurchasePayScreen';

export const TEXT = {
  paying: 'Complete your payment in PayU',
  pill: {success: 'PAYMENT RECEIVED', pending: 'BEING CONFIRMED', failed: 'NOT PAID'},
  fallback: {
    success: 'Payment received.',
    pending: 'We’re confirming your payment with your bank.',
    failed: 'The payment didn’t go through.',
  },
  slow: 'It will show under My purchase once your bank confirms it.',
  receipt: no => `Receipt ${no}`,
  back: 'Back to my purchase',
  retry: 'Try again',
};

const POLL_FOR_MS = 5 * 60 * 1000;
// No word from the checkout after this long (the SDK never reported it
// closed): offer a way back. The payment still reports itself when it does.
export const STUCK_MS = 60 * 1000;

export function PurchaseAppPayScreen({route}) {
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const {caseId, payment} = route?.params || {};
  const [r, setR] = useState(null); // cleanAppResult; null while the checkout is open
  const [slow, setSlow] = useState(false); // still pending after 5 minutes
  const [stuck, setStuck] = useState(false); // checkout silent for STUCK_MS
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !payment?.attemptId) {
      return;
    }
    started.current = true;
    let live = true;
    (async () => {
      let res = await checkoutApp(payment);
      const stopAt = Date.now() + POLL_FOR_MS;
      while (live && res.shouldPoll && Date.now() < stopAt) {
        setR(res);
        await new Promise(done => setTimeout(done, res.pollAfterMs));
        if (!live) {
          return;
        }
        try {
          res = await getAppPayment(payment.attemptId);
        } catch (e) {
          // No answer (offline): keep the last one and ask again.
        }
      }
      if (!live) {
        return;
      }
      setR(res);
      setSlow(res.next === 'pending');
      refreshJourney({fresh: true});
    })();
    return () => {
      live = false;
      // Left while still pending: My purchase shows it from payInApp.processing.
      refreshJourney({fresh: true});
    };
  }, [payment]);

  // No swipe back mid-payment (the result screen has its own buttons).
  useEffect(() => {
    nav.setOptions?.({gestureEnabled: false});
  }, [nav]);

  useEffect(() => {
    if (r) {
      return;
    }
    const t = setTimeout(() => setStuck(true), STUCK_MS);
    return () => clearTimeout(t);
  }, [r]);

  // Android back while the checkout's answer is awaited: stay (PayU is open),
  // unless it has been silent too long.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => !r && !stuck);
    return () => sub.remove();
  }, [r, stuck]);

  const done = () => backToPurchase(nav, caseId);
  if (!r) {
    return (
      <Screen withTabBar={false}>
        <View style={s.ctr}>
          <ActivityIndicator color={colors.ink} />
          <Text style={s.body}>{TEXT.paying}</Text>
          {payment?.amount ? <Text style={s.big}>{money(payment.amount)}</Text> : null}
          {stuck ? <Text style={s.body}>{TEXT.slow}</Text> : null}
        </View>
        {stuck ? (
          <View style={[s.foot, {paddingBottom: insets.bottom + 20}]}>
            <Button title={TEXT.back} variant="ghost" onPress={() => backToPurchase(nav, caseId)} />
          </View>
        ) : null}
      </Screen>
    );
  }

  const tone = r.next === 'success' ? J.green : r.next === 'failed' ? J.error : J.amber;
  const icon = r.next === 'success' ? 'check' : r.next === 'failed' ? 'close' : 'clock';
  const amount = r.payment.amount ?? payment?.amount;
  return (
    <Screen withTabBar={false}>
      <View style={s.ctr}>
        <View style={[s.halo, {backgroundColor: `${tone}1F`, borderColor: `${tone}0D`}]}>
          {r.next === 'pending' && !slow ? <ActivityIndicator color={tone} size="large" /> : <Icon name={icon} size={40} color={tone} />}
        </View>
        <View style={[s.pill, {backgroundColor: `${tone}1F`}]}>
          <Text style={[s.pillT, {color: tone}]}>{TEXT.pill[r.next]}</Text>
        </View>
        {amount != null ? <Text style={s.big}>{money(amount)}</Text> : null}
        <Text style={s.body}>{r.message || TEXT.fallback[r.next]}</Text>
        {slow ? <Text style={s.body}>{TEXT.slow}</Text> : null}
        {r.next === 'success' && r.payment.receiptNo ? <Text style={s.ref}>{TEXT.receipt(r.payment.receiptNo)}</Text> : null}
      </View>
      <View style={[s.foot, {paddingBottom: insets.bottom + 20}]}>
        {r.next === 'failed' ? <Button title={TEXT.retry} variant="block" onPress={() => nav.goBack()} style={s.gap} /> : null}
        <Button title={TEXT.back} variant={r.next === 'failed' ? 'ghost' : 'block'} onPress={done} />
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  ctr: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24},
  halo: {width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 14},
  pill: {marginTop: 26, height: 22, paddingHorizontal: 8, borderRadius: 11, justifyContent: 'center'},
  pillT: {fontFamily: fonts.extrabold, fontSize: 9.5, letterSpacing: 0.6},
  big: {marginTop: 12, fontFamily: fonts.extrabold, fontSize: 40, lineHeight: 50, letterSpacing: -1.2, color: colors.white},
  body: {marginTop: 10, maxWidth: 300, textAlign: 'center', fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.label},
  ref: {marginTop: 12, fontFamily: fonts.semibold, fontSize: 11, color: J.hint},
  foot: {paddingHorizontal: 20},
  gap: {marginBottom: 10},
});

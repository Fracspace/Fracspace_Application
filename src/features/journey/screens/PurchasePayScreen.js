// Make a payment (board screen 2), adjusted: the app can't create a PayU
// link, so "Pay online" is only the link sales sent (payNow), at its amount.
// Any other amount goes by bank transfer / UPI with a receipt.
// Route `PurchasePay`, params {caseId}.
import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {GlassCard, Header, Icon, Screen, Text, colors, fonts, spacing} from '@ui';
import {useJourney, markPayUReturn, confirmState, refreshJourney} from '../store';
import {caseActions, dayTimeLabel, dueLabel, money} from '../logic';
import {J} from '../components/parts';
import {PayUSheet} from '../components/PayUSheet';

export const TEXT = {
  title: 'How would you like to pay?',
  balance: amount => `Your balance is ${amount}. Every payment counts toward your purchase.`,
  requested: (amount, due) => `Requested amount ${amount}${due ? ` · ${due}` : ''}.`,
  bankRequestSub: amount => `Pay ${amount} · upload the receipt after`,
  online: 'Pay online',
  onlineSub: expires => `Requested by Fracspace · link valid till ${expires}`,
  onlineHow: 'UPI, card or netbanking',
  bank: 'Bank transfer or UPI',
  bankSub: 'Any amount up to your balance · upload the receipt after',
  otherAmount: 'Want to pay a different amount? Use bank transfer or UPI and upload the receipt.',
  nothing: 'There’s nothing to pay here right now.',
};

export function PurchasePayScreen({route}) {
  const nav = useNavigation();
  const j = useJourney();
  const c = j.cases.find(x => x.id === route?.params?.caseId);
  const [payu, setPayu] = useState(null);
  const a = caseActions(c, {confirming: confirmState(c, j.confirming) === 'confirming'});
  const r = a.request;

  const openPayU = () => {
    // The copy on screen can be older than the link's expiry: never open a dead link.
    if (a.link.expiresAt && Date.parse(a.link.expiresAt) <= Date.now()) {
      refreshJourney();
      return;
    }
    setPayu({caseId: c.id, url: a.link.url, seen: c.payments.map(p => p.id)});
  };
  const onPayUClose = () => {
    const {caseId, seen} = payu;
    setPayu(null);
    markPayUReturn(caseId, seen);
    backToPurchase(nav, caseId);
  };

  return (
    <Screen scroll withTabBar={false} header={<Header title="Make a payment" back />} contentStyle={s.pad}>
      <Text style={s.ttl}>{TEXT.title}</Text>
      {r ? (
        <Text style={s.lead}>{TEXT.requested(money(r.left), dueLabel(r))}</Text>
      ) : c?.money.balance != null ? (
        <Text style={s.lead}>{TEXT.balance(money(c.money.balance))}</Text>
      ) : null}

      {a.payOnline ? (
        <Option
          icon="cash"
          title={TEXT.online}
          sub={TEXT.onlineSub(dayTimeLabel(a.link.expiresAt))}
          sub2={TEXT.onlineHow}
          amount={money(a.link.amount)}
          onPress={openPayU}
        />
      ) : null}
      {a.bankTransfer ? (
        <Option
          icon="bank"
          title={TEXT.bank}
          sub={r?.method === 'bank' ? TEXT.bankRequestSub(money(r.left)) : TEXT.bankSub}
          onPress={() => nav.navigate('PurchaseBank', {caseId: c.id})}
        />
      ) : null}
      {a.payOnline && a.bankTransfer && !r ? <Text style={s.hint}>{TEXT.otherAmount}</Text> : null}
      {!a.canPay ? <Text style={s.hint}>{TEXT.nothing}</Text> : null}

      <PayUSheet open={payu} onClose={onPayUClose} />
    </Screen>
  );
}

/** Back to this case's My purchase (popTo: navigate no longer goes back in v7). */
const FLOW = ['PurchasePay', 'PurchaseBank', 'PurchaseReceipt', 'PurchaseResult'];

/**
 * Back to this case's My purchase, with the payment screens taken off the
 * stack (so Back doesn't land on Bank transfer again). The flow can start
 * from My purchase or straight from Home's journey header.
 */
export function backToPurchase(nav, caseId) {
  const st = nav.getState?.();
  const routes = st?.routes;
  if (!routes) {
    nav.navigate('MyPurchase', {caseId});
    return;
  }
  let keep = routes.findIndex(r => FLOW.includes(r.name));
  keep = keep < 0 ? routes.length : keep;
  const before = routes.slice(0, keep);
  const top = before[before.length - 1];
  const next = top?.name === 'MyPurchase' ? before : [...before, {name: 'MyPurchase', params: {caseId}}];
  nav.reset({...st, index: next.length - 1, routes: next});
}

function Option({icon, title, sub, sub2, amount, onPress}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={[title, amount, sub].filter(Boolean).join('. ')}>
      <GlassCard radius={20} style={s.opt}>
        <View style={s.ric}>
          <Icon name={icon} size={18} color={J.blue} />
        </View>
        <View style={s.flex}>
          <Text style={s.optT}>{title}</Text>
          <Text style={s.optS}>{sub}</Text>
          {sub2 ? <Text style={s.optS}>{sub2}</Text> : null}
        </View>
        {amount ? <Text style={s.amt}>{amount}</Text> : <Icon name="chevronRight" size={16} color={colors.label} />}
      </GlassCard>
    </Pressable>
  );
}

const s = StyleSheet.create({
  pad: {paddingHorizontal: spacing.gutter, paddingTop: 8},
  flex: {flex: 1, minWidth: 0},
  ttl: {fontFamily: fonts.extrabold, fontSize: 26, lineHeight: 29, letterSpacing: -0.65, color: colors.white},
  lead: {marginTop: 8, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19.5, color: colors.label},
  opt: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, marginTop: 12},
  ric: {width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(159,180,255,0.12)'},
  optT: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  optS: {marginTop: 2, fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.label},
  amt: {fontFamily: fonts.extrabold, fontSize: 18, color: colors.white},
  hint: {marginTop: 16, fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: J.hint},
});

// Make a payment (board screen 2). When paying in the app is on
// (cases[].payInApp, 28 Dec) the customer picks or types an amount and pays
// with PayU CheckoutPro here; otherwise "Pay online" is only the link sales
// sent (payNow), at its amount. Bank transfer / UPI with a receipt is always
// the other way.
// Route `PurchasePay`, params {caseId, amount?} (amount: what to fill in).
import React, {useState} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Button, GlassCard, Header, Icon, Screen, Text, colors, fonts, spacing} from '@ui';
import {useJourney, markPayUReturn, confirmState, refreshJourney} from '../store';
import {appAmountError, appPayError, caseActions, dayTimeLabel, dueLabel, money, parseAmount} from '../logic';
import {startAppPayment} from '../api';
import {Banner, Field, Input, J} from '../components/parts';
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
  // Paying in the app
  app: 'Pay in the app',
  appHow: 'UPI, card or netbanking',
  typed: 'Or enter an amount',
  pay: amount => `Pay ${amount}`,
  test: 'Test account: PayU charges ₹1',
  processing: amount => `${amount} is being confirmed`,
  bankAlt: 'Paying a large amount? UPI and many cards have a daily limit, so a bank transfer may be easier.',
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

      {a.processing ? <Banner wait text={TEXT.processing(money(a.processing.amount))} /> : null}
      {a.appNote ? <Banner tone="plain" icon="info" text={a.appNote} /> : null}
      {a.inApp ? <AppPay c={c} start={route?.params?.amount ?? (a.payAmount != null && !a.bank ? a.payAmount : null)} nav={nav} /> : null}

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
      {a.inApp && a.bankTransfer ? <Text style={s.hint}>{TEXT.bankAlt}</Text> : null}
      {!a.canPay ? <Text style={s.hint}>{TEXT.nothing}</Text> : null}

      <PayUSheet open={payu} onClose={onPayUClose} />
    </Screen>
  );
}

/** Back to this case's My purchase (popTo: navigate no longer goes back in v7). */
const FLOW = ['PurchasePay', 'PurchaseAppPay', 'PurchaseBank', 'PurchaseReceipt', 'PurchaseResult'];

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

/**
 * Ready amounts from payInApp.amounts (as sent, most useful first), a typed
 * amount within its limits, and Pay: starts the payment (up to 30 s), then
 * PurchaseAppPay opens the checkout. Start errors show under the amount or
 * as a banner, with the case read again when it changed.
 */
function AppPay({c, start, nav}) {
  const p = c.payInApp;
  const first = start ?? p.amounts[0]?.amount ?? null;
  const [text, setText] = useState(first != null ? String(first) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // {field, message}
  const amount = parseAmount(text);
  const bad = text ? appAmountError(amount, p) : null;

  const pay = async () => {
    const why = appAmountError(amount, p);
    if (why) {
      setError({field: 'amount', message: why});
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await startAppPayment(c.id, amount);
      nav.navigate('PurchaseAppPay', {caseId: c.id, payment: res.payment});
    } catch (e) {
      const x = appPayError(e);
      setError(x);
      if (x.reread) {
        refreshJourney({fresh: true});
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <GlassCard radius={20} style={s.app}>
      <View style={s.appHead}>
        <View style={s.ric}>
          <Icon name="cash" size={18} color={J.blue} />
        </View>
        <View style={s.flex}>
          <Text style={s.optT}>{TEXT.app}</Text>
          <Text style={s.optS}>{TEXT.appHow}</Text>
        </View>
      </View>
      {p.amounts.map(x => {
        const on = amount === x.amount;
        return (
          <Pressable
            key={`${x.key}-${x.amount}`}
            onPress={() => {
              setText(String(x.amount));
              setError(null);
            }}
            accessibilityRole="radio"
            accessibilityState={{selected: on}}
            accessibilityLabel={[x.label, money(x.amount), dueLabel(x)].filter(Boolean).join('. ')}
            style={[s.chip, on && s.chipOn]}>
            <View style={s.flex}>
              <Text style={s.chipT}>{x.label}</Text>
              {x.dueDate ? <Text style={s.optS}>{dueLabel(x)}</Text> : null}
            </View>
            <Text style={s.chipA}>{money(x.amount)}</Text>
          </Pressable>
        );
      })}
      <View style={s.typed}>
        <Field label={TEXT.typed} error={error?.field === 'amount' ? error.message : bad}>
          <Input
            prefix="₹"
            value={text}
            onChangeText={t => {
              setText(t.replace(/[^\d.,]/g, ''));
              setError(null);
            }}
            keyboardType="decimal-pad"
            placeholder="Enter amount"
            accessibilityLabel="Amount to pay"
            error={!!(error?.field === 'amount' || bad)}
          />
        </Field>
      </View>
      {error && error.field !== 'amount' ? <Banner tone="plain" icon="info" text={error.message} /> : null}
      {p.testCharge ? <Text style={s.test}>{TEXT.test}</Text> : null}
      <Button
        title={busy ? ' ' : TEXT.pay(amount > 0 ? money(amount) : '')}
        variant="block"
        disabled={busy || !amount || !!bad}
        onPress={pay}
        style={s.payBtn}
        icon={busy ? <ActivityIndicator color={colors.onInk} /> : <Icon name="arrowRight" size={16} color={colors.onInk} />}
      />
    </GlassCard>
  );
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
  app: {padding: 16, marginTop: 16},
  appHead: {flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6},
  chip: {flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.borderSoft},
  chipOn: {borderColor: J.blue, backgroundColor: 'rgba(159,180,255,0.08)'},
  chipT: {fontFamily: fonts.semibold, fontSize: 13, color: colors.white},
  chipA: {fontFamily: fonts.extrabold, fontSize: 15, color: colors.white},
  typed: {marginTop: 14},
  test: {marginTop: 12, fontFamily: fonts.semibold, fontSize: 11.5, color: J.amber},
  payBtn: {marginTop: 14},
  hint: {marginTop: 16, fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: J.hint},
});

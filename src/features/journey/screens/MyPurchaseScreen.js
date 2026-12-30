// My purchase (board "B · Customer journey", screen 1). One case: deal,
// paid / being verified / balance, the five steps as sent, payments, and
// the way to pay. Route `MyPurchase`, params {caseId?}: without one, a
// customer with several cases gets a card per case first.
//
// Data: GET /onboarding/me through useJourney() (focus, pull-to-refresh,
// foreground, reconnect, return from PayU).
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Pressable, RefreshControl, StyleSheet, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {Button, GlassCard, Header, Icon, Screen, Text, colors, fonts, spacing} from '@ui';
import {useSession} from '@hooks/useSession';
import {useRefreshProfile} from '@hooks/useRefreshProfile';
import {refreshPortfolio} from '@features/portfolio';
import {useJourney, clearConfirm, confirmDocuments, confirmState, refreshJourney} from '../store';
import {caseActions, dayLabel, dayTimeLabel, dealLine, documentError, dueLabel, kycTodo as hasKycTodo, money, sessionGone, signCard, signingFor} from '../logic';
import {markSlow, refreshSignings, useSignings} from '../signing';
import {DocumentsCard, OwnershipCard} from '../components/Documents';
import {SignInAgain} from '../components/SignInAgain';
import {Banner, Eyebrow, J, JourneySteps, MoneyCard, PaymentRow} from '../components/parts';
import {PurchaseCard} from '../components/PurchaseCard';
import {PLAN_TEXT, PaymentPlanCard} from '../components/PaymentPlan';
import {ExitTermsCard, PromisedStaysCard} from '../components/Terms';
import {SignCard} from '../components/SignCard';
import {SignSheet} from '../components/SignSheet';

export const TEXT = {
  confirming: 'We’ll confirm your payment in a few minutes',
  confirmed: 'Payment successful',
  verifying: amount => `${amount} is being verified by our accounts team. We’ll update this page once it’s confirmed.`,
  paidInFull: 'Paid in full',
  paused: 'This purchase is paused, so payments are off for now. Please contact your sales executive.',
  noCase: 'You don’t have a purchase in progress.',
  noPayments: 'No payments yet.',
  loadError: 'We couldn’t load your purchase.',
  requested: 'PAYMENT REQUESTED',
  received: amount => `${amount} received`,
  verifyingShort: amount => `${amount} being verified`,
  left: amount => `${amount} left to pay`,
  pay: amount => `Pay ${amount}`,
  processing: amount => `${amount} is being confirmed`,
};

const POLL_MS = 60 * 1000;
// After the signing page closes: read every 3 s, for up to 30 s (4.4).
export const SIGN_POLL_MS = 3000;
export const SIGN_WAIT_MS = 30 * 1000;

export function MyPurchaseScreen({route}) {
  const nav = useNavigation();
  const j = useJourney();
  const caseId = route?.params?.caseId;
  const c = caseId ? j.cases.find(x => x.id === caseId) : j.cases.length === 1 ? j.cases[0] : null;
  const conf = confirmState(c, j.confirming);
  const processing = !!c?.payInApp?.processing;

  // While a PayU payment is being confirmed (link or in the app), look again
  // every minute, only while this screen is the one showing.
  useFocusEffect(
    useCallback(() => {
      if (conf !== 'confirming' && !processing) {
        return;
      }
      const t = setInterval(refreshJourney, POLL_MS);
      return () => clearInterval(t);
    }, [conf, processing]),
  );

  // A payment request / reminder push with payWith "app" (params.pay): open
  // the pay screen once the case is read, with what is left filled in. When
  // paying in the app is off, this screen stays.
  const wantPay = !!route?.params?.pay;
  const payOpened = useRef(false);
  useEffect(() => {
    if (!wantPay || !c || payOpened.current) {
      return;
    }
    payOpened.current = true;
    nav.setParams?.({pay: undefined});
    const a = caseActions(c);
    if (a.inApp) {
      nav.navigate('PurchasePay', {caseId: c.id, amount: a.request?.left ?? undefined});
    }
  }, [wantPay, c, nav]);

  // "Payment successful" is said once: it goes when the customer leaves this
  // screen (e.g. to make the next payment), not 15 minutes later.
  const caseKey = c?.id;
  useFocusEffect(
    useCallback(() => {
      if (conf !== 'confirmed') {
        return;
      }
      return () => clearConfirm(caseKey);
    }, [conf, caseKey]),
  );

  const refreshing = j.loading && j.loaded;
  const body = () => {
    if (sessionGone(j.error)) {
      return <SignInAgain message={j.error.message} style={s.signIn} />;
    }
    if (!j.loaded) {
      return j.error ? (
        <View style={s.center}>
          <Text style={s.muted}>{TEXT.loadError}</Text>
          <Button title="Try again" variant="ghost" onPress={j.refresh} style={s.retry} />
        </View>
      ) : (
        <View style={s.center}>
          <ActivityIndicator color={colors.ink} />
        </View>
      );
    }
    if (!j.hasCase) {
      return <Text style={[s.muted, s.empty]}>{TEXT.noCase}</Text>;
    }
    if (!c) {
      return (
        <View style={s.list}>
          {j.cases.map(x => (
            <PurchaseCard key={x.id} c={x} onPress={() => nav.push('MyPurchase', {caseId: x.id})} />
          ))}
        </View>
      );
    }
    return <CaseDetail c={c} conf={conf} nav={nav} owner={j.owner} />;
  };

  return (
    <Screen
      scroll
      withTabBar={false}
      header={<Header title="My purchase" back />}
      contentStyle={s.pad}
      scrollProps={{refreshControl: <RefreshControl refreshing={refreshing} onRefresh={j.refresh} tintColor={colors.ink} />}}>
      {body()}
    </Screen>
  );
}

// Cases whose added fractions were already read into Portfolio this run.
const synced = new Set();

/**
 * The documents card and the fractions-added card, with their actions:
 * open a document (fresh link each time), confirm receipt, open the holding.
 * When ownership turns `added`, the profile (ownedProperties) and Portfolio
 * are read again once.
 */
function useLastSteps(c, nav) {
  const {ownedProperties} = useSession();
  const refreshProfile = useRefreshProfile();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [opening, setOpening] = useState(false);
  const added = c.ownership?.state === 'added';
  const caseId = c.id;

  useEffect(() => {
    if (added && !synced.has(caseId)) {
      synced.add(caseId);
      refreshProfile().catch(() => {});
      refreshPortfolio();
    }
  }, [added, caseId, refreshProfile]);

  const open = item => nav.navigate('PurchaseDocument', {documentId: item.id, title: item.title});

  const confirm = () => {
    if (busy) {
      return;
    }
    setBusy(true);
    setError(null);
    confirmDocuments(caseId)
      .catch(e => {
        const x = documentError(e);
        setError(x.message);
        if (x.reread) {
          refreshJourney();
        }
      })
      .finally(() => setBusy(false));
  };

  const holding = id => ownedProperties.find(o => o && String(o._id) === id);
  const viewHolding = async () => {
    const id = c.ownership?.holdingId;
    let owned = holding(id);
    if (!owned) {
      setOpening(true);
      try {
        const user = await refreshProfile();
        owned = (user?.ownedProperties || []).find(o => o && String(o._id) === id);
      } catch (e) {
        // fall through to the Portfolio tab
      }
      setOpening(false);
    }
    if (owned) {
      nav.navigate('Dashboard', {ownedProDetails: owned});
    } else {
      nav.navigate('BottomNavigations', {screen: 'DashboardStack'});
    }
  };

  const stepDetail = key => c.steps.find(x => x.key === key);
  return {
    documents: (
      <DocumentsCard docs={c.documents} label={stepDetail('documents')?.label} onOpen={open} onConfirm={confirm} busy={busy} error={error} />
    ),
    ownership: <OwnershipCard own={c.ownership} detail={stepDetail('ownership')?.state === 'done' ? stepDetail('ownership').detail : null} onView={viewHolding} opening={opening} />,
  };
}

/**
 * The agreement to sign online (4.4): this purchase's newest signing, its
 * card, and the page. Before opening, the signings are read again and that
 * url is used. After the page closes (however it closes), they are read
 * every SIGN_POLL_MS until the status moves, for up to SIGN_WAIT_MS; still
 * your_turn then: the card says it can take a few minutes (the server may
 * learn of the signature up to ~20 min later). Never "failed".
 */
function useSigning(c, owner) {
  const {list, slow} = useSignings(owner);
  const sig = signingFor(list, c.id);
  const caseId = c.id;
  const [sheet, setSheet] = useState(null);
  const [opening, setOpening] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const timer = useRef(null);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
      clearTimeout(timer.current);
    },
    [],
  );

  // The status moved on: the "few minutes" note is done with.
  const sigId = sig?.id;
  const moved = !!sig && sig.status !== 'your_turn';
  useEffect(() => {
    if (moved && slow[sigId]) {
      markSlow(sigId, false);
    }
  }, [moved, sigId, slow]);

  const open = async () => {
    if (opening) {
      return;
    }
    setOpening(true);
    const fresh = signingFor(await refreshSignings(owner), caseId);
    if (!alive.current) {
      return;
    }
    setOpening(false);
    if (signCard(fresh)?.button) {
      setSheet({id: fresh.id, caseId, url: fresh.url});
    }
  };

  const onClose = () => {
    const id = sheet?.id;
    setSheet(null);
    if (!id) {
      return;
    }
    clearTimeout(timer.current);
    setConfirming(true);
    const started = Date.now();
    const tick = async () => {
      const fresh = await refreshSignings(owner);
      if (!alive.current) {
        return;
      }
      const now = fresh ? signingFor(fresh, caseId) : undefined; // undefined: the read failed
      if (fresh && (!now || now.id !== id || now.status !== 'your_turn')) {
        setConfirming(false);
        markSlow(id, false);
        refreshJourney();
        return;
      }
      if (Date.now() - started >= SIGN_WAIT_MS) {
        setConfirming(false);
        markSlow(id, true);
        return;
      }
      timer.current = setTimeout(tick, SIGN_POLL_MS);
    };
    tick();
  };

  const card = signCard(sig, {docsSigning: c.documents?.signing, slow: !!(sig && slow[sig.id])});
  return {
    yourTurn: card?.status === 'your_turn',
    el: card ? <SignCard card={card} confirming={confirming} opening={opening} onSign={open} /> : null,
    sheet: <SignSheet open={sheet} onClose={onClose} />,
  };
}

function CaseDetail({c, conf, nav, owner}) {
  const a = caseActions(c, {confirming: conf === 'confirming'});
  const m = c.money;
  const kycTodo = hasKycTodo(c); // not when under review / not approved: nothing to do there
  const last = useLastSteps(c, nav);
  const sign = useSigning(c, owner);
  // Documents waiting to be confirmed come first (a push opens them here);
  // otherwise they come straight after the payment plan.
  const docsFirst = !!c.documents?.canAcknowledge;
  return (
    <View>
      <View style={s.ebRow}>
        <Eyebrow mono>{c.caseNo ? `PURCHASE NO. ${c.caseNo}` : 'MY PURCHASE'}</Eyebrow>
        {c.statusLabel ? (
          <View style={[s.status, a.paused && s.statusPaused]}>
            <Text style={[s.statusT, a.paused && {color: J.amber}]}>{c.statusLabel}</Text>
          </View>
        ) : null}
      </View>
      <Text style={s.name}>{c.property.name}</Text>
      <Text style={s.deal}>{dealLine(c)}</Text>

      <MoneyCard m={m} paidTitle={TEXT.paidInFull} />
      {/* The customer's turn to sign: straight under the money (4.4). */}
      {sign.yourTurn ? sign.el : null}

      {a.request ? (
        <RequestCard
          r={a.request}
          a={a}
          onPay={() => (a.request.method === 'bank' ? nav.navigate('PurchaseBank', {caseId: c.id}) : nav.navigate('PurchasePay', {caseId: c.id, amount: a.inApp ? a.payAmount : undefined}))}
        />
      ) : null}

      {a.processing ? <Banner wait text={TEXT.processing(money(a.processing.amount))} /> : null}
      {a.appNote && !m.fullyPaid && !(m.beingVerified > 0) && !a.processing ? <Banner tone="plain" icon="info" text={a.appNote} /> : null}

      {conf === 'confirming' ? <Banner spin text={TEXT.confirming} /> : null}
      {conf === 'confirmed' ? <Banner tone="green" icon="check" title={TEXT.confirmed} /> : null}
      {m.beingVerified > 0 && !(a.request?.beingVerified >= m.beingVerified) ? <Banner wait text={TEXT.verifying(money(m.beingVerified))} /> : null}
      {m.fullyPaid && m.beingVerified > 0 ? <Banner tone="green" icon="check" title={TEXT.paidInFull} /> : null}
      {a.paused ? <Banner tone="plain" icon="info" text={TEXT.paused} /> : null}

      {a.canPay && (!a.request || (a.inApp && a.payAmount == null)) ? (
        <View style={s.payWrap}>
          <Button title="Make a payment" variant="block" onPress={() => nav.navigate('PurchasePay', {caseId: c.id})} icon={<Icon name="arrowRight" size={16} color={colors.onInk} />} />
          {a.payOnline ? (
            <Text style={s.note}>{`Requested by Fracspace · ${money(a.link.amount)} · link valid till ${dayTimeLabel(a.link.expiresAt)}`}</Text>
          ) : null}
        </View>
      ) : null}

      {!c.paymentPlan && c.nextPayment && a.open && !m.fullyPaid ? (
        <GlassCard radius={18} style={s.row}>
          <View style={s.ric}>
            <Icon name="calendar" size={18} color={J.blue} />
          </View>
          <View style={s.flex}>
            <Text style={s.rowT}>Next payment</Text>
            {c.nextPayment.date ? <Text style={s.rowS}>{dayLabel(c.nextPayment.date)}</Text> : null}
          </View>
          {c.nextPayment.amount ? <Text style={s.rowAmt}>{money(c.nextPayment.amount)}</Text> : null}
        </GlassCard>
      ) : null}

      {kycTodo ? (
        <Pressable onPress={() => nav.navigate('Kyc')} accessibilityRole="button" accessibilityLabel={`Complete your KYC. ${c.kyc.label}`}>
          <GlassCard radius={18} style={s.row}>
            <View style={s.ric}>
              <Icon name="shield" size={18} color={J.blue} />
            </View>
            <View style={s.flex}>
              <Text style={s.rowT}>Complete your KYC</Text>
              <Text style={s.rowS}>{c.kyc.label}</Text>
            </View>
            <Icon name="chevronRight" size={16} color={colors.label} />
          </GlassCard>
        </Pressable>
      ) : null}

      {docsFirst && !sign.yourTurn ? sign.el : null}
      {docsFirst ? last.documents : null}
      {last.ownership}

      {c.steps.length ? (
        <>
          <Eyebrow style={s.sec}>YOUR JOURNEY</Eyebrow>
          <JourneySteps steps={c.steps} />
        </>
      ) : null}

      {c.paymentPlan ? (
        <>
          <Eyebrow style={s.sec}>{PLAN_TEXT.title}</Eyebrow>
          <PaymentPlanCard plan={c.paymentPlan} />
        </>
      ) : null}

      {/* The next step, so straight after the plan (user, 29 Dec). */}
      {docsFirst || sign.yourTurn ? null : sign.el}
      {docsFirst ? null : last.documents}

      <ExitTermsCard terms={c.exitTerms} />
      <PromisedStaysCard stays={c.promisedStays} />

      <Eyebrow style={s.sec}>PAYMENTS</Eyebrow>
      {c.payments.length ? (
        <View style={s.pays}>
          {c.payments.map(p => (
            <PaymentRow
              key={p.id}
              pay={p}
              onResend={p.status === 'rejected' && a.bankTransfer ? () => nav.navigate('PurchaseReceipt', {caseId: c.id, amount: p.amount, mode: p.mode}) : undefined}
            />
          ))}
        </View>
      ) : (
        <Text style={s.muted}>{TEXT.noPayments}</Text>
      )}

      {c.freeCancellationUntil ? <Text style={[s.note, s.cancel]}>{`Free cancellation until ${dayLabel(c.freeCancellationUntil)}`}</Text> : null}
      {sign.sheet}
    </View>
  );
}

/**
 * The payment sales asked for (paymentRequest): amount, its stateLabel, due
 * date and note as sent, what's come in so far, and "Pay ₹…" while it's open
 * (bank → the bank details; online → Make a payment, which opens its link).
 */
function RequestCard({r, a, onPay}) {
  // What is being verified is said once, as the clock line at the bottom
  // (the screen then drops its own banner and the server's note).
  const parts = [r.received > 0 ? TEXT.received(money(r.received)) : null, (r.received > 0 || r.beingVerified > 0) && r.left > 0 ? TEXT.left(money(r.left)) : null].filter(Boolean);
  return (
    <GlassCard radius={20} style={s.req}>
      <View style={s.ebRow}>
        <Eyebrow>{TEXT.requested}</Eyebrow>
        {r.stateLabel ? (
          <View style={s.status}>
            <Text style={s.statusT}>{r.stateLabel}</Text>
          </View>
        ) : null}
      </View>
      <Text style={s.reqAmt}>{money(r.amount)}</Text>
      <Text style={s.rowS}>{[r.methodLabel, dueLabel(r)].filter(Boolean).join(' · ')}</Text>
      {parts.length ? <Text style={s.rowS}>{parts.join(' · ')}</Text> : null}
      {r.note ? <Text style={s.reqNote}>{r.note}</Text> : null}
      {a.payAmount != null ? (
        <Button title={TEXT.pay(money(a.payAmount))} variant="block" onPress={onPay} style={s.reqCta} icon={<Icon name="arrowRight" size={16} color={colors.onInk} />} />
      ) : null}
      {r.beingVerified > 0 ? (
        <View style={s.reqWait}>
          <Icon name="clock" size={15} color={J.amber} />
          <Text style={s.reqWaitT}>{TEXT.verifying(money(r.beingVerified))}</Text>
        </View>
      ) : null}
    </GlassCard>
  );
}

const s = StyleSheet.create({
  req: {padding: 16, marginTop: 16},
  reqAmt: {marginTop: 8, fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 38, letterSpacing: -0.8, color: colors.white},
  reqNote: {marginTop: 8, fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.textMuted},
  reqCta: {marginTop: 14},
  reqWait: {flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 14, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.whiteA(0.1)},
  reqWaitT: {flex: 1, fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: J.amber},
  pad: {paddingHorizontal: spacing.gutter, paddingTop: 8},
  flex: {flex: 1, minWidth: 0},
  center: {paddingTop: 80, alignItems: 'center'},
  retry: {marginTop: 16},
  signIn: {marginTop: 8},
  muted: {fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.label},
  empty: {marginTop: 24, textAlign: 'center'},
  list: {gap: 12, marginTop: 8},
  ebRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  status: {height: 24, paddingHorizontal: 10, borderRadius: 12, justifyContent: 'center', backgroundColor: 'rgba(159,180,255,0.12)'},
  statusPaused: {backgroundColor: 'rgba(242,184,92,0.12)'},
  statusT: {fontFamily: fonts.bold, fontSize: 11, color: J.blue},
  name: {marginTop: 8, fontFamily: fonts.extrabold, fontSize: 26, lineHeight: 30, letterSpacing: -0.5, color: colors.white},
  deal: {marginTop: 2, fontFamily: fonts.regular, fontSize: 12.5, color: colors.label},
  payWrap: {marginTop: 16},
  note: {marginTop: 8, textAlign: 'center', fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: J.hint},
  cancel: {marginTop: 18},
  row: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginTop: 12},
  ric: {width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(159,180,255,0.12)'},
  rowT: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  rowS: {marginTop: 2, fontFamily: fonts.regular, fontSize: 11.5, color: colors.label},
  rowAmt: {fontFamily: fonts.extrabold, fontSize: 15, color: colors.white},
  sec: {marginTop: 24, marginBottom: 10},
  pays: {gap: 10},
});

// Board "B · Book frac → Review" (BookFracV2B): step 1 picks the number of
// fracs and accepts the terms, step 2 reviews and goes to the payment page.
// Answers the legacy `Book` route ({property, Id}).
//
// Two ways to pay, chosen by GET /fractions/availability:
//  - in-app (enabled): the server prices and holds the fracs, PayU's
//    CheckoutPro opens over the app, and the server settles the payment
//    (inApp.js). The amounts shown here are the estimate from
//    logic.bookingQuote; if the server's price differs, the guest confirms it
//    before PayU opens.
//  - otherwise the legacy flow, unchanged: the same PayU call, then the legacy
//    PaymentPage (gateway, verify, record booking).
// Not from the board, on purpose: "Pay with FS Wallet" (a separate feature)
// and the "fees waived" state unless the backend sends an offer.
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Alert, BackHandler, ScrollView, StatusBar, StyleSheet, View} from 'react-native';
import Animated, {FadeIn, withTiming} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useFocusEffect, useNavigation, useRoute} from '@react-navigation/native';
import {useDispatch, useSelector} from 'react-redux';
import {BackIcon, E, GlassCard, IconButton, PressScale, Text, colors, enterUp, fonts, useToast} from '@ui';
import {profileDetailsById} from '@legacy/index';
import {useSession} from '@hooks/useSession';
import {initiatePayment} from '../api';
import {checkout, getAvailability, payAgain, startBooking} from '../inApp';
import {
  amountLabel,
  bookingQuote,
  feeNotes,
  fracValueLabel,
  isComingSoon,
  isPayable,
  keepKeyAfter,
  maxFracs,
  newIdempotencyKey,
  pad2,
  payErrorOf,
  paymentErrorText,
  perBookingLimit,
  priceChanged,
  roundedLabel,
} from '../logic';
import {Checkbox, Chevron, PayButton, PriceRow, QtyStepper, SaveNote, StayCard, StepDots, Tag, cap} from '../components/Parts';

// Board `.stg`: children rise 14 px over .8s, 100 ms apart from .05s.
const rise = i => enterUp(i, {step: 100, delay: 50, duration: 800, dy: 14});

// Board `.slideL` / `.slideR`: the step slides 40 px in from the side it came
// from (.5s out). No slide on the first open (the board's anim starts empty).
function slideIn(dx) {
  return () => {
    'worklet';
    return {
      initialValues: {opacity: 0, transform: [{translateX: dx}]},
      animations: {
        opacity: withTiming(1, {duration: 500, easing: E.out}),
        transform: [{translateX: withTiming(0, {duration: 500, easing: E.out})}],
      },
    };
  };
}
const SLIDE_L = slideIn(40);
const SLIDE_R = slideIn(-40);

// Board `.bd`: the breakdown drops 8 px into place (.45s out).
function bdIn() {
  'worklet';
  return {
    initialValues: {opacity: 0, transform: [{translateY: -8}]},
    animations: {
      opacity: withTiming(1, {duration: 450, easing: E.out}),
      transform: [{translateY: withTiming(0, {duration: 450, easing: E.out})}],
    },
  };
}

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || '') + (parts[1]?.[0] || '') || 'FS';
}

export function BookScreen() {
  const nav = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const {globalState} = useSession();
  const proId = route.params?.Id;
  const fromRoute = route.params?.property;

  const Property = useSelector(state => state.property.PropertyDetailsById);
  // Redux can still hold a previously viewed property until this one loads (legacy check).
  const ready = !!Property && (!proId || Property?._id === proId);
  const shown = ready ? Property : fromRoute || null;

  const [step, setStep] = useState(1);
  const [slide, setSlide] = useState(null); // null on first open, then 'L' (to 2) or 'R' (to 1)
  const [count, setCount] = useState(1);
  const [agreed, setAgreed] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const paying = useRef(false);
  // In-app booking for this account (null until known). A booking this screen
  // started whose checkout didn't open (PayU down, price not confirmed) is
  // paid again with /pay instead of holding more fracs.
  const [avail, setAvail] = useState(null);
  const availP = useRef(null);
  const openBooking = useRef(null);
  // The key of a start whose answer never arrived, kept for the next tap.
  const startKey = useRef(null);

  useEffect(() => {
    dispatch(profileDetailsById({id: proId}));
  }, [dispatch, proId]);

  useEffect(() => {
    let live = true;
    availP.current = getAvailability().then(a => {
      live && setAvail(a);
      return a;
    });
    return () => {
      live = false;
    };
  }, []);

  // No iOS swipe-back while a payment is starting or open.
  useEffect(() => {
    nav.setOptions({gestureEnabled: !busy});
  }, [nav, busy]);

  const limit = perBookingLimit(ready ? Property : null);
  const max = ready ? maxFracs(Property?.AvailableFractions, limit) : 0;
  useEffect(() => {
    if (ready && max > 0 && count > max) {
      setCount(max);
    }
  }, [ready, max, count]);

  const q = bookingQuote(ready ? Property : null, count);
  const notes = feeNotes(ready ? Property : null);
  // The server refuses in-app bookings for coming-soon properties; the old
  // payment page never asked, so only the in-app flow stops here.
  const comingSoon = ready && avail?.enabled === true && isComingSoon(Property);
  const canPay = ready && max > 0 && isPayable(q) && !comingSoon;
  const fullFees = q.offer && q.offerFee + q.offerGst === 0;

  // Hardware back on the review step returns to step 1.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (step === 2 && !busy) {
          setSlide('R');
          setStep(1);
          return true;
        }
        return busy;
      });
      return () => sub.remove();
    }, [step, busy]),
  );

  const dec = () => setCount(c => Math.max(1, c - 1));
  const inc = () => {
    if (count < max) {
      setCount(count + 1);
    } else if (max >= limit) {
      toast(`You can book up to ${limit} ${limit === 1 ? 'frac' : 'fracs'} at a time`);
    } else if (max > 0) {
      toast(`Only ${max} ${max === 1 ? 'frac' : 'fracs'} available`);
    }
  };

  const confirmPrice = booking =>
    new Promise(resolve => {
      const amt = amountLabel(booking.quote.payable);
      Alert.alert(
        'Price updated',
        `The total for ${count} ${count === 1 ? 'frac' : 'fracs'} is now ${amt}.`,
        [
          {text: 'Cancel', style: 'cancel', onPress: () => resolve(false)},
          {text: `Pay ${amt}`, onPress: () => resolve(true)},
        ],
        {cancelable: true, onDismiss: () => resolve(false)},
      );
    });

  const payError = e => {
    const er = payErrorOf(e);
    if (er.action === 'restart') {
      openBooking.current = null;
    }
    if (er.action === 'legacy') {
      openBooking.current = null;
      setAvail(a => ({...(a || {}), enabled: false, test: false}));
    }
    if (er.action === 'coming_soon') {
      openBooking.current = null;
      startKey.current = null;
    }
    if (er.action === 'sold_out') {
      openBooking.current = null;
      if (er.fracsLeft > 0) {
        setCount(c => Math.min(c, er.fracsLeft));
      }
      dispatch(profileDetailsById({id: proId}));
    }
    Alert.alert(er.title, er.message);
  };

  // In-app: start (or pay again) → confirm a changed price → CheckoutPro → result.
  const payInApp = async () => {
    const o = openBooking.current;
    let start;
    try {
      if (o && o.count === count && (o.holdExpiresAt == null || o.holdExpiresAt > Date.now())) {
        start = await payAgain(o.id);
      } else {
        if (startKey.current?.count !== count) {
          startKey.current = {count, key: newIdempotencyKey()};
        }
        start = await startBooking({propertyId: Property._id, fracCount: count, idempotencyKey: startKey.current.key});
        startKey.current = null;
        // A repeated key can answer with the booking but no open checkout: pay it again.
        if (start.booking?.id && !start.payment) {
          start = await payAgain(start.booking.id);
        }
      }
    } catch (e) {
      if (!keepKeyAfter(e)) {
        startKey.current = null;
      }
      payError(e);
      return;
    }
    const {booking, payment} = start;
    if (!booking?.id || !payment) {
      Alert.alert('Payment couldn’t start', 'Please try again.');
      return;
    }
    openBooking.current = {id: booking.id, count, holdExpiresAt: booking.holdExpiresAt};
    if (priceChanged(q.payable, booking) && !(await confirmPrice(booking))) {
      return; // the fracs stay held; the next tap pays this booking again
    }
    const st = await checkout(start, {property: Property});
    openBooking.current = null;
    nav.replace('PaymentSummary', {inApp: true, booking: st.booking, next: st.next, pollAfterMs: st.pollAfterMs, property: Property});
  };

  const pay = async () => {
    if (paying.current) {
      return;
    }
    paying.current = true;
    setBusy(true);
    try {
      let a = avail || (await availP.current);
      if (a?.failed) {
        // The check failed when Book opened (offline?): ask once more before falling back.
        a = await getAvailability();
        setAvail(a);
      }
      if (a?.enabled) {
        await payInApp();
        return;
      }
    } finally {
      paying.current = false;
      setBusy(false);
    }
    payLegacy();
  };

  const payLegacy = async () => {
    if (paying.current) {
      return;
    }
    const user = globalState?.userDetails;
    if (!user?.email || !user?.phoneNumber) {
      Alert.alert('Error', 'Email or Phone number is missing');
      return;
    }
    paying.current = true;
    setBusy(true);
    try {
      const {form, txnid} = await initiatePayment({amount: q.payable, userName: globalState?.userName, email: user.email, phone: user.phoneNumber});
      // Same params as the legacy Book screen.
      nav.navigate('PaymentPage', {
        Link: form,
        TxnID: txnid,
        property: Property,
        totalAmount: q.payable,
        taxAmount: q.taxAmount,
        Number: count,
        baseAmount: q.base,
        location: Property?.city,
      });
    } catch (e) {
      if (e?.gateway) {
        Alert.alert('Payment Error', e.message);
      } else {
        const [title, msg] = paymentErrorText(e);
        Alert.alert(title, msg);
      }
    } finally {
      paying.current = false;
      setBusy(false);
    }
  };

  const primary = () => {
    if (step === 1) {
      if (!agreed) {
        toast('Please accept the terms to continue');
        return;
      }
      if (!canPay) {
        return;
      }
      setOpen(false);
      setSlide('L');
      setStep(2);
      return;
    }
    pay();
  };

  const back = () => {
    if (busy) {
      return;
    }
    if (step === 2) {
      setSlide('R');
      setStep(1);
    } else {
      nav.goBack();
    }
  };

  const totalNow = q.offer ? roundedLabel(q.offerTotal) : roundedLabel(q.total);
  const totalWas = q.offer ? roundedLabel(q.total) : '';
  const savedLabel = roundedLabel(q.savings);
  const user = globalState?.userDetails || {};
  const userName = user.userName || globalState?.userName || '';
  const fracValue = ready ? fracValueLabel(Property) : '';
  const off = step === 1 ? !agreed || !canPay : !canPay;
  const inApp = avail?.enabled === true;
  const testPay = inApp && avail?.test === true;
  const payLabel = !inApp ? 'Continue to payment' : `Pay ${testPay ? '₹1' : amountLabel(q.payable)}`;

  return (
    <View style={[styles.root, {paddingTop: insets.top}]}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
      <ScrollView contentContainerStyle={[styles.content, {paddingBottom: 150 + insets.bottom}]} showsVerticalScrollIndicator={false}>
        <Animated.View entering={rise(0)} style={styles.hdr}>
          <IconButton accessibilityLabel={step === 1 ? 'Back to property' : 'Back to frac selection'} onPress={back}>
            <BackIcon />
          </IconButton>
          <View style={styles.flex}>
            <Text style={styles.title} accessibilityRole="header">
              {step === 1 ? 'Book frac' : 'Review purchase'}
            </Text>
            <Text style={styles.stepNo}>Step {step} of 2</Text>
          </View>
          <StepDots step={step} />
        </Animated.View>

        <Animated.View entering={rise(1)}>
          <StayCard image={shown?.image?.Image1} name={shown?.name || ''} city={shown?.city} available={ready ? Property?.AvailableFractions : undefined} />
        </Animated.View>

        {!ready ? (
          <Animated.View entering={FadeIn} style={styles.loading}>
            <Text style={styles.muted}>Loading prices…</Text>
          </Animated.View>
        ) : step === 1 ? (
          <Animated.View key="s1" entering={slide === 'R' ? SLIDE_R : rise(2)} style={styles.stack}>
            <GlassCard radius={24} padding={16} style={styles.stack}>
              <View style={styles.tiles}>
                <View style={styles.stile}>
                  <Text style={cap}>AVAILABLE</Text>
                  <Text style={styles.tval}>{Property?.AvailableFractions ?? 0} Fracs</Text>
                </View>
                <View style={styles.stile}>
                  <Text style={cap}>BOOKING PRICE</Text>
                  <Text style={styles.tval}>
                    {amountLabel(q.unit)}
                    <Text style={styles.per}> /frac</Text>
                  </Text>
                </View>
              </View>
              <View>
                <View style={styles.howRow}>
                  <Text style={styles.how}>How many fracs?</Text>
                  <Text style={styles.muted}>{comingSoon ? 'Opening soon' : max > 0 ? `Max ${max}` : 'Sold out'}</Text>
                </View>
                <View style={styles.qtyWrap}>
                  <QtyStepper value={count} max={max} atMin={count <= 1} atMax={count >= max} onDec={dec} onInc={inc} />
                </View>
              </View>
            </GlassCard>

            <GlassCard radius={24}>
              <PressScale to={0.98} onPress={() => setOpen(o => !o)} accessibilityRole="button" accessibilityState={{expanded: open}} accessibilityLabel="Price breakdown" style={styles.pbtn}>
                <View style={styles.flex}>
                  <Text style={styles.pTitle}>Total payable</Text>
                  {q.savings > 0 ? <Text style={styles.pSave}>{fullFees ? `Fees waived · you save ${savedLabel}` : `Offer applied · you save ${savedLabel}`}</Text> : null}
                </View>
                <View style={styles.pRight}>
                  <View style={styles.pAmts}>
                    <Text style={styles.pTotal}>{totalNow}</Text>
                    {totalWas ? <Text style={styles.strike}>{totalWas}</Text> : null}
                  </View>
                  <Chevron open={open} />
                </View>
              </PressScale>
              {open ? (
                <Animated.View entering={bdIn} style={styles.bd}>
                  <Text style={cap}>PRICE BREAKDOWN</Text>
                  <PriceRow label="Booking amount" note={`${count} × ${amountLabel(q.unit)}`} value={amountLabel(q.base)} />
                  <PriceRow
                    label="Platform fee"
                    note={notes.fee}
                    value={amountLabel(q.offer ? q.offerFee : q.platformFee)}
                    was={q.offer ? amountLabel(q.platformFee) : ''}
                    free={q.offer && !(q.offerFee > 0)}
                  />
                  <PriceRow
                    label="GST"
                    note={notes.gst}
                    value={amountLabel(q.offer ? q.offerGst : q.gst)}
                    was={q.offer ? amountLabel(q.gst) : ''}
                    free={q.offer && !(q.offerGst > 0)}
                  />
                  {q.savings > 0 ? <SaveNote>Offer applied: you save {savedLabel} on fees</SaveNote> : null}
                </Animated.View>
              ) : null}
            </GlassCard>

            <PressScale to={0.98} onPress={() => setAgreed(a => !a)} accessibilityRole="checkbox" accessibilityState={{checked: agreed}} style={styles.chk}>
              <Checkbox on={agreed} />
              <Text style={styles.chkText}>
                I agree to the{' '}
                <Text style={styles.link} onPress={() => nav.navigate('TermsAndCondition')}>
                  Terms & Conditions
                </Text>{' '}
                and{' '}
                <Text style={styles.link} onPress={() => nav.navigate('Privacy')}>
                  Privacy Policy
                </Text>
              </Text>
            </PressScale>
          </Animated.View>
        ) : (
          <Animated.View key="s2" entering={SLIDE_L} style={styles.stack}>
            <GlassCard radius={24}>
              <View style={styles.purHd}>
                <Text style={cap}>YOUR PURCHASE</Text>
              </View>
              <View style={styles.purTag}>
                <Tag label={`${pad2(count)} × FRAC`} />
                {testPay ? <Tag label="TEST BOOKING (₹1)" /> : null}
                <Text style={[styles.muted, styles.purPer]}>{amountLabel(q.unit)} booking per frac</Text>
              </View>
              <View style={styles.purGrid}>
                {fracValue ? (
                  <View style={styles.flex}>
                    <Text style={styles.muted}>Frac value</Text>
                    <Text style={styles.gval}>{fracValue}</Text>
                  </View>
                ) : null}
                <View style={[styles.flex, fracValue && styles.purSplit]}>
                  <Text style={styles.muted}>Booking amount</Text>
                  <Text style={styles.gval}>{amountLabel(q.base)}</Text>
                </View>
              </View>
              <View style={styles.purTotal}>
                <Text style={styles.pTitle}>Total amount</Text>
                <View style={styles.pAmts2}>
                  {q.offer ? <Text style={styles.strike}>{roundedLabel(q.total)}</Text> : null}
                  <Text style={styles.pTotalBig}>{q.offer ? roundedLabel(q.offerTotal) : amountLabel(q.total)}</Text>
                </View>
              </View>
            </GlassCard>

            {q.savings > 0 ? <SaveNote>{fullFees ? `Platform fee & GST waived · you save ${savedLabel}` : `Offer applied: you save ${savedLabel} on fees`}</SaveNote> : null}

            <GlassCard radius={24} style={styles.userCard}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials(userName).toUpperCase()}</Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.userName} numberOfLines={1}>
                  {userName}
                </Text>
                <Text style={styles.userSub} numberOfLines={1}>
                  {[user.email, user.phoneNumber].filter(Boolean).join(' · ')}
                </Text>
                {user.postalAddress ? (
                  <Text style={styles.userSub} numberOfLines={1}>
                    {user.postalAddress}
                  </Text>
                ) : null}
              </View>
            </GlassCard>

            <Text style={[styles.muted, styles.payNote]}>
              {comingSoon
                ? 'This property isn’t open for booking yet.'
                : inApp
                ? testPay
                  ? 'Test account: PayU charges ₹1 for this booking.'
                  : 'You’ll pay securely with PayU without leaving the app.'
                : 'You’ll be taken to a secure payment page to complete the payment.'}
            </Text>
          </Animated.View>
        )}
      </ScrollView>

      <View style={[styles.dock, {paddingBottom: 16 + insets.bottom}]}>
        <View style={styles.dsum}>
          <Text style={styles.dl}>{step === 1 ? 'Total booking amount' : 'Total payable'}</Text>
          {ready ? (
            <View style={styles.dv}>
              <Text style={styles.dvNow}>{totalNow}</Text>
              {totalWas ? <Text style={styles.dvWas}>{totalWas}</Text> : null}
            </View>
          ) : null}
        </View>
        <PayButton label={step === 1 ? 'Review' : payLabel} off={off} busy={busy} onPress={primary} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.bg},
  content: {paddingHorizontal: 20, paddingTop: 16, gap: 14},
  flex: {flex: 1, minWidth: 0},
  stack: {gap: 14},
  hdr: {flexDirection: 'row', alignItems: 'center', gap: 12},
  title: {fontFamily: fonts.extrabold, fontSize: 19, color: colors.white},
  stepNo: {fontFamily: fonts.regular, fontSize: 11.5, color: colors.muted},
  loading: {paddingVertical: 40, alignItems: 'center'},
  muted: {fontFamily: fonts.regular, fontSize: 11.5, color: colors.muted},
  tiles: {flexDirection: 'row', gap: 10},
  stile: {flex: 1, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: '#151517', borderWidth: 1, borderColor: colors.hairline},
  tval: {fontFamily: fonts.extrabold, fontSize: 17, lineHeight: 22, color: colors.white, marginTop: 4, includeFontPadding: false},
  per: {fontFamily: fonts.medium, fontSize: 11, color: colors.muted},
  howRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline'},
  how: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  qtyWrap: {marginTop: 10},
  pbtn: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: 16},
  pTitle: {fontFamily: fonts.bold, fontSize: 15, color: colors.white},
  pSave: {fontFamily: fonts.semibold, fontSize: 11.5, color: colors.positiveBright, marginTop: 3},
  pRight: {flexDirection: 'row', alignItems: 'center', gap: 10},
  pAmts: {alignItems: 'flex-end'},
  pAmts2: {flexDirection: 'row', alignItems: 'baseline', gap: 8},
  pTotal: {fontFamily: fonts.extrabold, fontSize: 19, lineHeight: 24, color: colors.white, includeFontPadding: false},
  pTotalBig: {fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 25, color: colors.white, includeFontPadding: false},
  strike: {fontFamily: fonts.regular, fontSize: 12.5, color: '#7E7870', textDecorationLine: 'line-through'},
  bd: {gap: 12, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16, borderTopWidth: 1, borderTopColor: colors.hairline},
  chk: {flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: colors.border},
  chkText: {flex: 1, fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 19, color: colors.textMuted},
  link: {fontFamily: fonts.bold, color: colors.white, textDecorationLine: 'underline'},
  purHd: {paddingHorizontal: 16, paddingTop: 14},
  purTag: {flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 4},
  purPer: {fontSize: 12, marginTop: 4},
  purGrid: {flexDirection: 'row', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16},
  purSplit: {paddingLeft: 14, borderLeftWidth: 1, borderLeftColor: colors.whiteA(0.07)},
  gval: {fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 23, color: colors.white, marginTop: 3, includeFontPadding: false},
  purTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
    backgroundColor: colors.whiteA(0.04),
  },
  userCard: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14},
  avatar: {width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0E0D10', borderWidth: 1.5, borderColor: colors.whiteA(0.5)},
  avatarText: {fontFamily: fonts.extrabold, fontSize: 13, color: colors.white},
  userName: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  userSub: {fontFamily: fonts.regular, fontSize: 11.5, color: colors.muted, marginTop: 2},
  payNote: {textAlign: 'center', lineHeight: 17},
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 12,
    paddingHorizontal: 20,
    backgroundColor: '#121214',
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    zIndex: 10,
    elevation: 10,
  },
  dsum: {flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, paddingHorizontal: 4, paddingBottom: 10, paddingTop: 2},
  dl: {fontFamily: fonts.semibold, fontSize: 12, color: colors.label},
  dv: {flexDirection: 'row', alignItems: 'baseline', gap: 8},
  dvNow: {fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 25, color: colors.white, includeFontPadding: false},
  dvWas: {fontFamily: fonts.regular, fontSize: 12, color: '#7E7E84', textDecorationLine: 'line-through'},
});

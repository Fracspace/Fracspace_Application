// Stay Detail (StayDetail.dc.html): hero gallery, suites, amenities, good to
// know, nearby map, Reserve bar with the "Room held" sheet, policy sheet.
import React, {forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useReducer, useRef, useState} from 'react';
import {Alert, BackHandler, StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import {useIsFocused} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, fonts, ls} from '../theme';
import {E, LoopGate, Reveal, RevealScope, ViewportGate, cssAngle, useLinger} from '../anim';
import {BackIcon, GlassButton} from '../HubBits';
import {StarIcon} from '../Stays/icons';
import {CheckIcon, ShareIcon, useLazy, useTo} from './bits';
import Hero, {HERO_H} from './Hero';
import Suites from './Suites';
import Amenities from './Amenities';
import GoodToKnow from './GoodToKnow';
import Nearby from './Nearby';
import BookingBar from './BookingBar';
import PolicySheet from './PolicySheet';
import TripPicker, {useDatePicker} from './TripPicker';
import Calendar from '../StayReview/Calendar';
import {
  bookingReducer,
  capNote,
  datesParams,
  holdInput,
  initialBooking,
  priceNote,
  priceState,
  reserveAttempts,
  reservePrompt,
  sameDates,
  sameParty,
} from './trip';
import {markTap, useFirstFrame, useJsFps, useRenderCount} from '../perf';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {inr} from './data';
import {short} from '../StayReview/data';
import {createHold, day, money, releaseBooking, stayTotal, useStayDetail, ymd} from '../api/stays';
import {errText, serverNow, USE_MOCK} from '../api/client';
import {own} from '../api/openBookings';
import {pendingFor} from '../api/recover';
import {ErrorCard, Skeleton} from '../api/ui';
import {trackEvent} from '../../../utils/analytics';
import {shareLink, stayShare} from '../../../../src/services/share';

const CARD = cssAngle(160);
const clamp01 = v => {
  'worklet';
  return Math.min(1, Math.max(0, v));
};

/** `.mh`: compact header that fades in between 330 and 400px of scroll. */
const MiniHeader = memo(function MiniHeader({scrollY, inset, stay, suiteName, totalLabel, onBack, onShare}) {
  useRenderCount('MiniHeader');
  const [on, setOn] = useState(false);
  useAnimatedReaction(
    () => scrollY.value > 330,
    (now, was) => {
      if (now !== was) {
        runOnJS(setOn)(now);
      }
    },
  );
  const a = useAnimatedStyle(() => {
    const p = clamp01((scrollY.value - 330) / 70);
    return {opacity: p, transform: [{translateY: -8 * (1 - p)}]};
  });
  return (
    <Animated.View pointerEvents={on ? 'box-none' : 'none'} style={[styles.mh, {paddingTop: inset, height: 62 + inset}, a]}>
      <GlassButton size={40} label="Back to stays" onPress={onBack}>
        <BackIcon />
      </GlassButton>
      <View style={styles.mhCopy}>
        <Text style={styles.mhTitle} numberOfLines={1}>
          {stay.name}
        </Text>
        <Text style={styles.mhSub} numberOfLines={1}>
          {suiteName} · ₹{totalLabel}/night
        </Text>
      </View>
      <GlassButton size={40} label="Share stay" onPress={onShare}>
        <ShareIcon size={18} />
      </GlassButton>
    </Animated.View>
  );
});

/** `.toast`: drops in (.5s spring) with opacity .25s; `ref.show()` shows it for 1.8s. */
const Toast = forwardRef(function Toast({top}, ref) {
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState(null);
  const t = useRef(null);
  useEffect(() => () => clearTimeout(t.current), []);
  useImperativeHandle(ref, () => ({
    // show() = "Link copied"; show(text) = a message (e.g. a failed hold).
    show(text) {
      clearTimeout(t.current);
      setMsg(text || null);
      setShow(true);
      t.current = setTimeout(() => setShow(false), text ? 3200 : 1800);
    },
  }));
  const y = useTo(show ? 0 : -20, 500, E.spring);
  const o = useTo(show ? 1 : 0, 250);
  const a = useAnimatedStyle(() => ({opacity: o.value, transform: [{translateY: y.value}]}));
  return (
    <View pointerEvents="none" style={[styles.toastRow, {top}]}>
      <Animated.View accessibilityLiveRegion="polite" style={[styles.toast, a]}>
        {msg ? null : <CheckIcon color={colors.ink} />}
        <Text style={styles.toastText}>{msg || 'Link copied'}</Text>
      </Animated.View>
    </View>
  );
});

/** The scrolling page; memoised so the Reserve bar and sheets don't re-render it. */
const ABOUT_LINES = 4;
const guests = b => {
  const n = (b.adults || 1) + (b.children || 0);
  return `${n} guest${n > 1 ? 's' : ''}${b.rooms > 1 ? ` · ${b.rooms} rooms` : ''}`;
};

/**
 * The description, cut to ABOUT_LINES with "Read more". A hidden full copy
 * counts the lines, so the toggle shows only when the text is longer.
 */
function About({text}) {
  const [lines, setLines] = useState(0);
  const [open, setOpen] = useState(false);
  const long = lines > ABOUT_LINES;
  return (
    <View>
      <Text
        style={[styles.about, styles.measure]}
        onTextLayout={e => setLines(e.nativeEvent.lines.length)}
        accessible={false}
        importantForAccessibility="no">
        {text}
      </Text>
      <Text style={styles.about} numberOfLines={open ? undefined : ABOUT_LINES}>
        {text}
      </Text>
      {long ? (
        <Text
          style={styles.more}
          onPress={() => setOpen(o => !o)}
          suppressHighlighting
          accessibilityRole="button"
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
          {open ? 'Show less' : 'Read more'}
        </Text>
      ) : null}
    </View>
  );
}

const Page = memo(function Page({scrollY, contentRef, height, stage, stay, suite, cur, dates, party, priceHint, top, barBottom, onBack, onShare, onPickSuite, onOpenPolicy, onOpenDates, onParty}) {
  useRenderCount('Page');
  const onScroll = useAnimatedScrollHandler(e => {
    scrollY.value = e.contentOffset.y;
  });
  return (
    <RevealScope scrollY={scrollY} contentRef={contentRef} viewportH={height}>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false}>
        <View ref={contentRef} collapsable={false}>
          <Hero gallery={stay.gallery} tour={stay.tour} scrollY={scrollY} top={top} onBack={onBack} onShare={onShare} />
          <View style={[styles.body, {paddingBottom: 150 + barBottom - 14}]}>
            <Reveal style={styles.titleBlock}>
              <Text style={styles.h1}>{stay.name}</Text>
              <View style={styles.rateRow}>
                {stay.rate ? (
                  <>
                    <StarIcon size={15} color="#F1A23B" />
                    <Text style={styles.rate}>{stay.rate}</Text>
                  </>
                ) : null}
                <Text style={styles.addr}>{stay.address}</Text>
              </View>
            </Reveal>
            {stay.about ? (
              <Reveal style={styles.cardWrap}>
                <View style={styles.card}>
                  <LinearGradient colors={['#17161A', '#111114']} start={CARD.start} end={CARD.end} style={StyleSheet.absoluteFill} />
                  <Text style={styles.aboutTitle}>About the {stay.short}</Text>
                  <About text={stay.about} />
                </View>
              </Reveal>
            ) : null}
            <TripPicker
              dates={dates}
              party={party}
              suite={cur}
              priceHint={priceHint}
              checkIn={stay.checkIn}
              checkOut={stay.checkOut}
              onOpenDates={onOpenDates}
              onParty={onParty}
            />
            {stay.suites.length ? (
              <ViewportGate>
                <Suites suites={stay.suites} suite={suite} onPick={onPickSuite} />
              </ViewportGate>
            ) : null}
            {stage >= 1 && stay.amenities.count ? (
              <ViewportGate>
                <Amenities amenities={stay.amenities} />
              </ViewportGate>
            ) : null}
            {stage >= 2 ? (
              <ViewportGate>
                <GoodToKnow
                  checkIn={stay.checkIn}
                  checkOut={stay.checkOut}
                  policy={stay.policy}
                  onOpenPolicy={onOpenPolicy}
                />
              </ViewportGate>
            ) : null}
            {stage >= 3 && stay.places.length ? (
              <ViewportGate>
                <Nearby stay={stay} />
              </ViewportGate>
            ) : null}
          </View>
        </View>
      </Animated.ScrollView>
    </RevealScope>
  );
});

/**
 * Mounts the sections below the fold one per frame after the first paint, so
 * opening Stay Detail paints the hero, suites and Reserve bar first.
 */
const DEFERRED = 3;
function useStage() {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (stage >= DEFERRED) {
      return;
    }
    const id = requestAnimationFrame(() => setStage(stage + 1));
    return () => cancelAnimationFrame(id);
  }, [stage]);
  return stage;
}

/** Asks whether to book again while `pending` is still confirming; resolves true to go ahead. */
function bookAgain(pending) {
  const mins = pending.holdExpiresAt ? Math.max(1, Math.ceil((pending.holdExpiresAt - serverNow()) / 60000)) : null;
  return new Promise(resolve =>
    Alert.alert(
      'You have a booking waiting',
      `We're still confirming the payment for your earlier booking at ${pending.name || 'this stay'}.` +
        (mins ? ` It stays held for about ${mins} more min.` : '') +
        ' You can wait for it, or book again.',
      [
        {text: 'Wait', style: 'cancel', onPress: () => resolve(false)},
        {text: 'Book again', onPress: () => resolve(true)},
      ],
      {cancelable: true, onDismiss: () => resolve(false)},
    ),
  );
}

export default function StayDetail({navigation, route}) {
  const stayId = route?.params?.stayId;
  const trip = route?.params?.trip; // {adults, children, checkIn?, checkOut?} from the search
  // The guest's dates and guests (pre-filled only from a search with real
  // dates), Reserve's phase and the "Room held" sheet: StayDetail/trip.js.
  const [booking, dispatch] = useReducer(bookingReducer, trip, initialBooking);
  const {dates, party, phase, sheet} = booking;
  // The stay priced for the chosen dates (per-suite rate and sold-out). While
  // new dates load, the page keeps showing the last copy and Reserve waits.
  const q = useStayDetail(stayId, useMemo(() => datesParams(dates), [dates]));
  const lastStay = useRef(null);
  if (q.data) {
    lastStay.current = q.data;
  }
  const stay = q.data || lastStay.current;
  // A copy shown the moment the dates change can come from the cache and be
  // old: Reserve waits for the server's answer for these dates.
  const datesKey = dates ? `${ymd(dates.cin)}:${ymd(dates.cout)}` : '';
  const shownAt = useRef({key: datesKey, data: q.data});
  if (shownAt.current.key !== datesKey) {
    shownAt.current = {key: datesKey, data: q.data};
  }
  const {repricing, failed: priceFailed} = priceState({
    dates,
    data: q.data,
    shown: shownAt.current.data,
    error: q.error,
    mock: USE_MOCK.stays,
  });
  // Reload this copy and wait for it before Reserve (after a refusal or "Try again").
  const reprice = useCallback(() => {
    shownAt.current = {...shownAt.current, data: q.data};
    q.refresh();
  }, [q]);
  const {height} = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  useRenderCount('StayDetail');
  useFirstFrame('StayDetail');
  useJsFps('StayDetail', isFocused);

  const [suitePick, setSuite] = useState(null);
  const [policy, setPolicy] = useState(false);
  const [policyMounted, policyShown] = useLazy(policy);
  // The page's loops pause once the policy sheet has slid over it (.6s).
  const uncovered = useLinger(!policy, 600);
  const stage = useStage();
  const t1 = useRef(null);
  const toast = useRef(null);
  useEffect(() => () => clearTimeout(t1.current), []);

  const contentRef = useRef(null);
  const scrollY = useSharedValue(0);

  // The guest's pick, else the suite the stay highlights, else the first.
  const cur = useMemo(() => {
    const list = stay?.suites || [];
    const open = list.filter(s => !s.soldOut);
    return list.find(s => s.id === suitePick) || open.find(s => s.badge) || open[0] || list[0] || null;
  }, [stay, suitePick]);
  const suite = cur?.id;
  const total = cur ? stayTotal(stay, cur) : 0;
  const totalLabel = inr(total);

  const back = useCallback(
    () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Stays')),
    [navigation],
  );
  // OneLink: opens this stay in the app (App.js tryNavigate, 'stay_detail'),
  // or the store first and then the stay after install. Logged-out guests log
  // in or sign up, then land here.
  const share = useCallback(async () => {
    if (!stay) {
      return;
    }
    // Always the bare OVdL template (src/services/share), never a dashboard
    // short link like oh6t4r97: that one carries its own deep_link_value and
    // preview, which win over ours.
    const args = stayShare(stay);
    try {
      const res = await shareLink(args);
      if (res.shared) {
        trackEvent('share_stay', {stay_id: args.id.slice(0, 100)});
      }
    } catch (e) {
      toast.current?.show("Couldn't open sharing. Please try again.");
    }
  }, [stay]);
  // The room held by Reserve (POST /holds). Released if the guest picks another
  // suite or leaves without continuing; Review Booking owns it once opened.
  const [held, setHeld] = useState(null);
  const heldRef = useRef(null);
  heldRef.current = held;
  const handedOff = useRef(false);
  const attempts = useRef(null);
  if (!attempts.current) {
    attempts.current = reserveAttempts();
  }
  useEffect(() => {
    const a = attempts.current;
    a.start(); // again after a dev StrictMode remount
    return a.stop;
  }, []);
  const drop = useCallback(() => {
    if (heldRef.current) {
      releaseBooking(heldRef.current.bookingId).catch(() => {});
      setHeld(null);
    }
  }, []);
  useEffect(
    () => () => {
      if (!handedOff.current && heldRef.current) {
        releaseBooking(heldRef.current.bookingId).catch(() => {});
      }
    },
    [],
  );
  // The launch / foreground clean-up leaves the room held here alone.
  useEffect(() => own(held?.bookingId), [held?.bookingId]);
  // Back from Review (which released the hold): Reserve again, on the same
  // dates and guests unless the guest changes them.
  useEffect(() => {
    if (isFocused && handedOff.current) {
      handedOff.current = false;
      setHeld(null);
      dispatch({type: 'returned'});
    }
  }, [isFocused]);

  const pickSuite = useCallback(
    id => {
      clearTimeout(t1.current);
      attempts.current.cancel();
      drop();
      setSuite(id);
      dispatch({type: 'suite'});
    },
    [drop],
  );
  // New dates or guests release any room held for the old ones; re-applying
  // the same ones changes nothing.
  const tripNow = useRef(booking);
  tripNow.current = booking;
  const setDates = useCallback(
    d => {
      if (sameDates(d, tripNow.current.dates)) {
        return;
      }
      clearTimeout(t1.current);
      attempts.current.cancel();
      drop();
      dispatch({type: 'dates', dates: d});
    },
    [drop],
  );
  const setParty = useCallback(
    p => {
      if (sameParty(p, tripNow.current.party)) {
        return;
      }
      clearTimeout(t1.current);
      attempts.current.cancel();
      drop();
      dispatch({type: 'party', party: p});
    },
    [drop],
  );
  const datePicker = useDatePicker(dates, setDates);
  const openDates = datePicker.show;
  const [calMounted, calShown] = useLazy(datePicker.open);
  const prompt = reservePrompt({dates, suite: cur, repricing, failed: priceFailed});
  const priceHint = priceNote({dates, repricing, failed: priceFailed});
  const reserve = useCallback(async () => {
    if (phase === 'loading') {
      return;
    }
    if (phase === 'done') {
      dispatch({type: 'sheet', open: true});
      return;
    }
    // Nothing is held until the guest has chosen dates and a suite with rooms.
    if (!dates) {
      openDates();
      return;
    }
    if (priceFailed) {
      reprice();
      return;
    }
    if (prompt) {
      return;
    }
    dispatch({type: 'loading'});
    if (USE_MOCK.stays) {
      t1.current = setTimeout(() => dispatch({type: 'held'}), 1200);
      return;
    }
    // Changing the suite, dates or guests, or leaving, while this runs makes it stale.
    const me = attempts.current.next();
    const current = () => attempts.current.isCurrent(me);
    try {
      // An earlier booking of this stay still waiting on its payment (the app
      // was closed in the checkout): the guest decides whether to book again.
      const pending = await pendingFor(stay.id);
      if (!current()) {
        return;
      }
      if (pending && !(await bookAgain(pending))) {
        if (current()) {
          dispatch({type: 'failed'});
        }
        return;
      }
      if (!current()) {
        return;
      }
      // Exactly the chosen dates and guests: as many rooms of this suite as they need.
      const input = holdInput({stayId: stay.id, suite: cur, dates, party});
      const couponCode = await AsyncStorage.getItem('ss:coupon').catch(() => null);
      const hold = c => createHold({...input, couponCode: c, name: stay.name});
      // A claimed coupon the server turns down (used, expired) must not block
      // the booking: forget it and hold the room without it.
      const res = await hold(couponCode).catch(e => {
        if (!couponCode || e.status === 409 || !(e.status >= 400 && e.status < 500)) {
          throw e;
        }
        AsyncStorage.removeItem('ss:coupon').catch(() => {});
        return hold(null);
      });
      // Held for a choice the guest has since changed, or after they left: give it back.
      if (!current()) {
        releaseBooking(res.booking.bookingId).catch(() => {});
        return;
      }
      const note = capNote({input, party, suite: cur});
      if (note) {
        toast.current?.show(note);
      }
      setHeld(res.booking);
      dispatch({type: 'held'});
    } catch (e) {
      if (!current()) {
        return;
      }
      dispatch({type: 'failed'});
      toast.current?.show(errText(e));
      if (e.status === 409) {
        reprice(); // sold out: reload the suites, Reserve waits for them
      }
    }
  }, [phase, stay, cur, dates, party, prompt, priceFailed, openDates, reprice]);
  const closeSheet = useCallback(() => dispatch({type: 'sheet', open: false}), []);
  const openPolicy = useCallback(() => setPolicy(true), []);
  const closePolicy = useCallback(() => setPolicy(false), []);
  const pay = useCallback(
    () => {
      markTap('StayReview');
      // Coming back resets Reserve; with test data (no hold) too.
      handedOff.current = true;
      navigation.navigate('StayReview', {
        stayId,
        suiteId: cur.id,
        suiteName: cur.name,
        price: cur.price,
        total,
        guests: party.adults,
        // For Review Booking's API step: the property and room as loaded here.
        propertyId: stay.id,
        stay: {name: stay.name, short: stay.short, rate: stay.rate, address: stay.address, taxPct: stay.taxPct},
        suite: {id: cur.id, name: cur.name, spec: cur.spec, price: cur.price, img: cur.img, maxAdults: cur.maxAdults, maxChildren: cur.maxChildren},
        booking: held,
        // The dates and guests chosen here (Review Booking no longer edits them).
        trip: {...(dates ? {checkIn: ymd(dates.cin), checkOut: ymd(dates.cout)} : null), ...party},
      });
    },
    [navigation, stayId, stay, cur, total, held, dates, party],
  );
  const sheetSub = held
    ? `${short(day(held.checkIn))} – ${short(day(held.checkOut))} · ${guests(held)} · ₹${money(
        held.pricing?.total,
      )} incl. taxes`
    : dates
    ? // Test data (no hold): the chosen dates and guests.
      `${short(dates.cin)} – ${short(dates.cout)} · ${guests(party)} · ₹${totalLabel} incl. taxes`
    : '';

  // A stay that no longer exists (404) goes back to the listing.
  const gone = q.error?.status === 404;
  useEffect(() => {
    if (gone) {
      back();
    }
  }, [gone, back]);

  // Android back closes the calendar, the policy, then the sheet, before
  // leaving the screen. Only while focused: the sheet stays open under Review.
  const calOpen = datePicker.open;
  const closeCal = datePicker.cal.onClose;
  useEffect(() => {
    if (!isFocused || (!calOpen && !policy && !sheet)) {
      return;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (calOpen) {
        closeCal();
      } else if (policy) {
        setPolicy(false);
      } else {
        dispatch({type: 'sheet', open: false});
      }
      return true;
    });
    return () => sub.remove();
  }, [isFocused, calOpen, closeCal, policy, sheet]);

  const top = Math.max(20, insets.top + 8);
  const barBottom = Math.max(14, insets.bottom - 18);

  if (!stay) {
    return (
      <View style={styles.page}>
        {q.error ? (
          <ErrorCard message={q.error.message} onRetry={q.refresh} style={{marginTop: top + 64}} />
        ) : (
          <>
            <Skeleton style={styles.skHero} />
            <View style={styles.body}>
              <Skeleton style={styles.skTitle} />
              <Skeleton style={styles.skCard} />
              <Skeleton style={styles.skCard} />
            </View>
          </>
        )}
        <GlassButton label="Back to stays" onPress={back} style={[styles.skBack, {top}]}>
          <BackIcon />
        </GlassButton>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <LoopGate active={isFocused && uncovered}>
        <Page
          scrollY={scrollY}
          contentRef={contentRef}
          height={height}
          stage={stage}
          stay={stay}
          suite={suite}
          cur={cur}
          dates={dates}
          party={party}
          priceHint={priceHint}
          top={top}
          barBottom={barBottom}
          onBack={back}
          onShare={share}
          onPickSuite={pickSuite}
          onOpenPolicy={openPolicy}
          onOpenDates={openDates}
          onParty={setParty}
        />
        <MiniHeader
          scrollY={scrollY}
          inset={insets.top}
          stay={stay}
          suiteName={cur?.name || ''}
          totalLabel={totalLabel}
          onBack={back}
          onShare={share}
        />
        {cur ? (
          <BookingBar
            bottom={barBottom}
            phase={phase}
            prompt={prompt}
            sheet={sheet}
            sheetSub={sheetSub}
            suiteName={cur.name}
            stayShort={stay.short}
            totalLabel={totalLabel}
            onReserve={reserve}
            onCloseSheet={closeSheet}
            onPay={pay}
          />
        ) : null}
        {policyMounted ? (
          <PolicySheet
            open={policyShown}
            onClose={closePolicy}
            stayName={stay.name}
            checkIn={stay.checkIn}
            policy={stay.policy}
            insets={insets}
          />
        ) : null}
        {calMounted ? <Calendar {...datePicker.cal} open={calShown} bottom={insets.bottom} /> : null}
        <Toast ref={toast} top={top + 56} />
      </LoopGate>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {flex: 1, backgroundColor: colors.ground},
  body: {paddingTop: 22, paddingHorizontal: 20, backgroundColor: colors.ground},
  skHero: {height: HERO_H, borderRadius: 0},
  skTitle: {height: 56, marginBottom: 20},
  skCard: {height: 150, marginBottom: 14},
  skBack: {position: 'absolute', left: 20},
  titleBlock: {gap: 8},
  h1: {fontFamily: fonts.bold, fontSize: 22, letterSpacing: ls(-0.01, 22), color: '#fff'},
  rateRow: {flexDirection: 'row', alignItems: 'center', gap: 8},
  rate: {fontFamily: fonts.bold, fontSize: 13, color: '#fff'},
  addr: {fontFamily: fonts.regular, fontSize: 13, color: colors.muted, flexShrink: 1},
  cardWrap: {marginTop: 20},
  // The gradient sits behind the content in a clipped card: iOS doesn't clip a
  // LinearGradient to its own borderRadius, which showed a square box behind
  // the rounded border.
  card: {padding: 18, borderRadius: 24, borderWidth: 1, borderColor: colors.borderStrong, overflow: 'hidden'},
  aboutTitle: {fontFamily: fonts.bold, fontSize: 17, color: '#fff', marginBottom: 8},
  about: {fontFamily: fonts.regular, fontSize: 13, lineHeight: 13 * 1.65, color: colors.soft},
  measure: {position: 'absolute', left: 0, right: 0, opacity: 0},
  more: {alignSelf: 'flex-start', marginTop: 8, fontFamily: fonts.bold, fontSize: 13, color: colors.gold},
  mh: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(10,10,12,0.92)',
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
    zIndex: 30,
  },
  mhCopy: {flex: 1, minWidth: 0},
  mhTitle: {fontFamily: fonts.bold, fontSize: 14, color: colors.cream},
  mhSub: {fontFamily: fonts.regular, fontSize: 11, color: colors.muted},
  toastRow: {position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 50, elevation: 50},
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: colors.gold,
  },
  toastText: {fontFamily: fonts.bold, fontSize: 13, color: colors.ink},
});

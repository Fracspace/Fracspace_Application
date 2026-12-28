// Digital KYC (board "B · 20 · Digital KYC"): one screen, one card per step.
// Built from GET /kyc/me: one card per item in steps[] (NRIs get PAN and bank
// only), then the photo card, which isn't a KYC check. Each card opens in
// place with its step (PanStep, AadhaarStep, BankStep); once the checks are
// finished the screen shows the result instead.
//
// Logic follows the parked e-KYC overview (feature/ekyc-verification,
// 4d158a3 / 8c41fbb): the shared /me store, steps locked for today, paused
// checks, KYC switched off, the per-account store.
//
// Shown in the Wallet tab (`tab`) for unverified customers when
// the new e-KYC is on (useEkyc), and as the `Kyc` route (KycRoute) from Profile.
import React, {useCallback, useContext, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Keyboard, Platform, RefreshControl, ScrollView, StatusBar, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import {Header, Icon, Text, colors, fonts, ls, spacing, useToast} from '@ui';
import {AppContext, trackKycStep} from '@legacy/index';
import {isDone, isStepLocked, useKyc} from '../store';
import {bankDetailLines, blockedBy, isFailed, isFinished, isOpen, maskedValue, nextStep, requiredSteps, trustLine} from '../logic';
import {K, KyButton, DoneBox, Note, StepCard} from '../components/parts';
import {PanStep} from '../components/PanStep';
import {AadhaarStep} from '../components/AadhaarStep';
import {BankStep} from '../components/BankStep';
import {PhotoStep} from '../components/PhotoStep';
import {useKycPhoto} from '../hooks';
import {KycHero} from '../components/KycHero';
import {ResultPanel, contactSupport} from '../components/ResultPanel';

const TITLES = {pan: 'PAN verification', aadhaar: 'Aadhaar verification', bank: 'Bank details'};
const TODO = {pan: 'Enter your PAN number', aadhaar: 'Verify using DigiLocker', bank: 'Add your bank account details'};
const DONE_SUB = {pan: 'Verified', aadhaar: 'Verified via DigiLocker', bank: 'Account verified'};
const FIRST = {pan: 'Verify your PAN first', aadhaar: 'Complete Aadhaar verification first', bank: 'Add your bank details first'};
const RETRY = {pan: 'Try PAN again', aadhaar: 'Try again with DigiLocker', bank: 'Try bank account again'};
const TOAST = {
  pan: ['PAN verified', 'PAN received'],
  aadhaar: ['Aadhaar verified', 'Aadhaar received'],
  bank: ['Bank account verified', 'Bank account received'],
};

// The floating tab bar (74pt, `bottom: max(16, inset − 18)`) plus a little air.
const tabBarTop = insets => Math.max(16, insets.bottom - 18) + 74 + 10;

/** What a step's card head says, from its status. */
function head(step, {locked, blocked}) {
  const {type, status, message} = step;
  if (locked) {
    return {sub: 'Too many attempts today. Please try again tomorrow.', subTone: K.error, badge: {kind: 'lk', label: 'Locked'}};
  }
  switch (status) {
    case 'passed':
      return {sub: DONE_SUB[type] || 'Verified', badge: {kind: 'ok', label: 'Verified'}};
    case 'needs_review':
      return {sub: 'Received · our team will check this', subTone: K.warn, badge: {kind: 'rv', label: 'In review'}};
    case 'started':
      return {sub: type === 'aadhaar' ? 'Waiting for DigiLocker · tap to open again' : 'In progress'};
    case 'failed':
      return {sub: message || 'Didn’t match. Please try again.', subTone: K.error, badge: {kind: 'er', label: 'Retry'}};
    case 'expired':
    case 'error':
      return {sub: message || 'Something went wrong. Please try again.', subTone: K.error, badge: {kind: 'er', label: 'Retry'}};
    default:
      return {sub: TODO[type] || step.label, badge: blocked ? {kind: 'lk', label: 'Locked'} : null};
  }
}

/** The green box a finished step shows when its card is opened. */
function StepDoneBox({step, identity}) {
  const review = step.status === 'needs_review';
  const value = maskedValue(step.type, identity);
  if (step.type === 'pan') {
    return (
      <DoneBox
        review={review}
        title={review ? 'PAN received' : 'PAN verified'}
        value={value}
        detail={review ? 'Our team will check this one. You can carry on.' : identity?.name ? `Name on PAN: ${identity.name}` : null}
      />
    );
  }
  if (step.type === 'aadhaar') {
    return (
      <DoneBox
        review={review}
        title={review ? 'Aadhaar received' : 'Aadhaar verified via DigiLocker'}
        detail={review ? 'Our team will check this one. You can carry on.' : value}
      />
    );
  }
  return (
    <DoneBox
      review={review}
      title={review ? 'Bank account received' : 'Bank account verified'}
      value={value}
      detail={review ? 'Our team will check this one.' : [...bankDetailLines(identity), 'Your payouts will go to this account.'].join('\n')}
    />
  );
}

export function KycScreen({tab = false}) {
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const {globalState} = useContext(AppContext) || {};
  const {kyc, loading, error, refresh} = useKyc();
  const [open, setOpen] = useState(undefined); // step type, 'photo', or null
  const [keyboard, setKeyboard] = useState(false);
  const scroll = useRef(null);
  const ys = useRef({});

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // The board opens the first step to do as soon as the screen loads.
  useEffect(() => {
    if (kyc && open === undefined) {
      setOpen(isFinished(kyc) ? null : nextStep(kyc)?.type ?? null);
    }
  }, [kyc, open]);

  // Live status (admin dashboard): started when an unfinished KYC opens,
  // completed when it finishes on this screen.
  const wasOpenUnfinished = useRef(false);
  useEffect(() => {
    if (!kyc) {
      return;
    }
    if (!isFinished(kyc)) {
      if (!wasOpenUnfinished.current) {
        trackKycStep('kyc_started');
      }
      wasOpenUnfinished.current = true;
    } else if (wasOpenUnfinished.current) {
      wasOpenUnfinished.current = false;
      trackKycStep('kyc_completed');
    }
  }, [kyc]);

  const reveal = useCallback(type => {
    setOpen(type);
    // Card y is inside the cards list, which sits inside the body.
    const y = ys.current[type] == null ? null : ys.current[type] + (ys.current.$cards || 0) + (ys.current.$body || 0);
    if (y != null) {
      setTimeout(() => scroll.current?.scrollTo({y: Math.max(0, y - 12), animated: true}), 60);
    }
  }, []);

  // The photo step: GET /users/me/kyc-photo, else the profile photo on file.
  const kycPhoto = useKycPhoto();
  // required: false (the server doesn't want one) hides the card and its count.
  const photoNeeded = kycPhoto.required;
  const photo = photoNeeded && kycPhoto.done;
  const bottomGap = tab ? tabBarTop(insets) : insets.bottom + 12;

  const header = tab ? <View style={st.topGap} /> : <Header back />;

  // First load, or it failed before we ever had data.
  if (!kyc) {
    return (
      <View style={[st.screen, {paddingTop: insets.top}]}>
        <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
        {header}
        <Title />
        <View style={st.blank}>
          {error ? (
            <>
              <Icon name="info" size={26} color={colors.label} />
              <Text style={st.blankT}>{error.message || 'Couldn’t load your verification.'}</Text>
              <KyButton title="Try again" onPress={refresh} loading={loading} style={st.blankBtn} />
            </>
          ) : (
            <ActivityIndicator color={colors.ink} />
          )}
        </View>
      </View>
    );
  }

  const finished = isFinished(kyc);
  const steps = requiredSteps(kyc);
  const passed = steps.filter(x => isDone(x.status)).length;
  const doneN = passed + (photo ? 1 : 0);
  const total = steps.length + (photoNeeded ? 1 : 0);
  const next = nextStep(kyc);
  const paused = kyc.canRunChecks === false && !finished;
  const off = kyc.available === false;
  const sticky = !finished && !off && !!next && !keyboard;
  const of = t => steps.find(x => x.type === t);
  const hasAadhaar = !!of('aadhaar');

  const onDone = type => (k, status) => {
    toast(TOAST[type][status === 'needs_review' ? 1 : 0]);
    if (!isFinished(k)) {
      const n = nextStep(k);
      n ? reveal(n.type) : setOpen(photo || !photoNeeded ? null : 'photo');
    }
  };
  const onOff = () => setOpen(null);

  const ctaLabel = !next
    ? ''
    : isFailed(next.status)
    ? RETRY[next.type] || 'Try again'
    : doneN === 0
    ? 'Start KYC'
    : `${total - doneN} step${total - doneN === 1 ? '' : 's'} left`;

  const card = step => {
    const locked = isStepLocked(step.type);
    const done = isDone(step.status);
    const blocker = done ? null : blockedBy(kyc, step.type);
    const blocked = !!blocker && isOpen(kyc, blocker) && blocker.status !== 'started';
    const usable = done || (isOpen(kyc, step) && !blocked);
    const isOpenCard = open === step.type && usable;
    const h = head(step, {locked, blocked});
    const toggle = () => {
      if (!usable) {
        if (blocked) {
          toast(FIRST[blocker.type] || 'Finish the step above first');
        }
        return;
      }
      setOpen(isOpenCard ? null : step.type);
    };
    let body = null;
    if (done) {
      body = <StepDoneBox step={step} identity={kyc.identity} />;
    } else if (step.type === 'pan') {
      body = <PanStep onDone={onDone('pan')} onOff={onOff} />;
    } else if (step.type === 'aadhaar') {
      body = <AadhaarStep step={step} onDone={onDone('aadhaar')} onOff={onOff} />;
    } else if (step.type === 'bank') {
      body = <BankStep onDone={onDone('bank')} onOff={onOff} />;
    }
    return (
      <View key={step.type} onLayout={e => (ys.current[step.type] = e.nativeEvent.layout.y)}>
        <StepCard
          type={step.type}
          title={TITLES[step.type] || step.label}
          sub={h.sub}
          subTone={h.subTone}
          badge={h.badge}
          open={isOpenCard}
          done={done}
          locked={!usable && !done}
          onToggle={toggle}>
          {body}
        </StepCard>
      </View>
    );
  };

  const photoCard = (
    <View key="photo" onLayout={e => (ys.current.photo = e.nativeEvent.layout.y)}>
      <StepCard
        type="photo"
        title="Passport size photo"
        sub={photo ? 'Photo uploaded' : 'Upload a recent passport size photo'}
        badge={photo ? {kind: 'ok', label: 'Uploaded'} : null}
        open={open === 'photo'}
        done={!!photo}
        onToggle={() => setOpen(open === 'photo' ? null : 'photo')}>
        <PhotoStep current={kycPhoto.url} onUploaded={kycPhoto.uploaded} />
      </StepCard>
    </View>
  );

  const dockH = 56 + 16 + 30;
  return (
    <View style={[st.screen, {paddingTop: insets.top}]}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
      <View style={st.glow} pointerEvents="none">
        <LinearGradient colors={['rgba(222,222,222,0.12)', 'rgba(222,222,222,0.03)', 'rgba(17,17,19,0)']} style={StyleSheet.absoluteFill} />
      </View>
      {header}
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{paddingBottom: bottomGap + (sticky || finished ? dockH : 0) + 20}}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={colors.ink} />}>
        <Title finished={finished} />

        {off ? (
          <View style={st.body}>
            <Note icon="info" tone="warn">
              Verification isn’t available right now. Please try again later.
            </Note>
            <KyButton title="Try again" onPress={refresh} style={st.gapT} />
          </View>
        ) : finished ? (
          <View style={[st.body, st.result]}>
            <ResultPanel kyc={kyc} userName={globalState?.userName} accountVerified={!!globalState?.userDetails?.verification} />
            {kyc.status !== 'rejected' && photoNeeded ? photoCard : null}
          </View>
        ) : (
          <>
            <KycHero
              pan={{done: isDone(of('pan')?.status), shown: kyc.identity?.panMasked || 'ABCDE1234F'}}
              aadhaar={
                hasAadhaar
                  ? {done: isDone(of('aadhaar').status), shown: kyc.identity?.aadhaarLast4 ? `XXXX XXXX ${kyc.identity.aadhaarLast4}` : 'XXXX XXXX XXXX'}
                  : null
              }
            />
            <View style={st.body} onLayout={e => (ys.current.$body = e.nativeEvent.layout.y)}>
              <View style={st.prog}>
                <Text style={st.progT}>
                  <Text style={st.progB}>{doneN}</Text> of {total} verified
                </Text>
                <View style={st.bar}>
                  <LinearGradient
                    colors={['#A2A2A2', K.ok]}
                    start={{x: 0, y: 0}}
                    end={{x: 1, y: 0}}
                    style={[st.fill, {width: `${(doneN / total) * 100}%`}]}
                  />
                </View>
              </View>
              <View style={st.cards} onLayout={e => (ys.current.$cards = e.nativeEvent.layout.y)}>
                {steps.map(card)}
                {photoNeeded ? photoCard : null}
              </View>
              {paused ? (
                <Note icon="clock" tone="warn" style={st.gapT}>
                  A check is in progress. This page updates in a moment.
                </Note>
              ) : null}
              <Note icon="lock" style={st.gapT}>
                {trustLine(steps)}
              </Note>
              {loading ? <ActivityIndicator color={colors.ink} style={st.gapT} /> : null}
            </View>
          </>
        )}
      </ScrollView>

      {sticky || (finished && !keyboard) ? (
        <View style={[st.dock, {paddingBottom: bottomGap}]} pointerEvents="box-none">
          <LinearGradient colors={['rgba(17,17,19,0)', colors.bg, colors.bg]} locations={[0, 0.3, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
          {finished ? (
            kyc.status === 'rejected' ? (
              <Cta title="Contact us" onPress={contactSupport} />
            ) : (
              // The tab sits inside BottomNavigations: a bare 'HomeStack' only resolves when
              // this screen is the Wallet tab, not the root-stack `Kyc` route.
              <Cta title="Explore properties →" onPress={() => nav.navigate('BottomNavigations', {screen: 'HomeStack'})} />
            )
          ) : (
            <Cta title={ctaLabel} dim={doneN > 0 && !isFailed(next.status)} onPress={() => reveal(next.type)} />
          )}
          <View style={st.sec}>
            <Icon name="lock" size={13} color={colors.label} />
            <Text style={st.secT}>Your data is secure and encrypted</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Title({finished}) {
  return (
    <View style={st.titleWrap}>
      <Text style={st.h1} accessibilityRole="header">
        Digital KYC
      </Text>
      {finished ? null : <Text style={st.lead}>Verify your identity in just a few steps</Text>}
    </View>
  );
}

/** `.kcta`: the dock's pill button (`.off` = dimmed while steps remain). */
function Cta({title, onPress, dim}) {
  return <KyButton title={title} onPress={onPress} style={[st.cta, dim && st.ctaDim]} />;
}

const st = StyleSheet.create({
  screen: {flex: 1, backgroundColor: colors.bg},
  glow: {position: 'absolute', top: 0, left: 0, right: 0, height: 320},
  topGap: {height: 16},
  titleWrap: {paddingHorizontal: spacing.gutter, alignItems: 'center'},
  h1: {fontFamily: fonts.extrabold, fontSize: 28, lineHeight: 34, letterSpacing: ls(-0.02, 28), color: colors.white, includeFontPadding: false},
  lead: {fontFamily: fonts.regular, fontSize: 13.5, color: colors.label, marginTop: 6},
  body: {paddingHorizontal: spacing.gutter},
  result: {marginTop: 24, gap: 12},
  blank: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingBottom: 120},
  blankT: {fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.label, textAlign: 'center', marginTop: 12},
  blankBtn: {alignSelf: 'stretch', marginTop: 20},
  prog: {flexDirection: 'row', alignItems: 'center', gap: 12},
  progT: {fontFamily: fonts.regular, fontSize: 12, color: colors.label},
  progB: {fontFamily: fonts.bold, fontSize: 12, color: colors.white},
  bar: {flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden'},
  fill: {height: '100%', borderRadius: 2},
  cards: {gap: 10, marginTop: 14},
  gapT: {marginTop: 12},
  dock: {position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 16, paddingHorizontal: spacing.gutter, zIndex: 30, elevation: 30},
  cta: {height: 56, borderRadius: 999, marginTop: 0},
  ctaDim: {opacity: 0.45},
  sec: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12},
  secT: {fontFamily: fonts.regular, fontSize: 12, color: colors.label},
});

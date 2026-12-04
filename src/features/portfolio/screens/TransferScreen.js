// Exit & transfer (TransferV2B). Step "hub": transfer or exit; step "choose":
// pick another open Fracspace property, confirm with OTP, then the
// investment moves (Transfer.js: verify OTP → transferPropertyInvestment).
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Image, Linking, ScrollView, StyleSheet, View} from 'react-native';
import Animated, {FadeIn, FadeInDown, FadeInLeft, FadeInRight, ZoomIn} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Circle, Path} from 'react-native-svg';
import {useNavigation} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useDispatch, useSelector} from 'react-redux';
import {Button, GlassCard, Header, Icon, OtpSheet, Pill, PressScale, Screen, Text, colors, fonts, maskDestination, radii, spacing, useToast} from '@ui';
import {fetchProperties} from '@legacy/index';
import {useSession} from '@hooks/useSession';
import {useRefreshProfile} from '@hooks/useRefreshProfile';
import {priceLabel} from '@utils/money';
import {errorText, sendTransferOtp, verifyAndTransfer} from '../ownershipApi';
import {pendingLabel} from '../logic';

const PHONE = '+91 98806 26111';

function ClockIcon() {
  return (
    <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={8.5} stroke={colors.label} strokeWidth={2} />
      <Path d="M12 7.5V12l3 2" stroke={colors.label} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function OptionIcon({kind, alt}) {
  const d = kind === 'transfer' ? ['M4 8h13l-3-3M20 16H7l3 3'] : ['M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4', 'M9 8l-4 4 4 4M5 12h11'];
  return (
    <View style={[styles.optIcon, alt && styles.optIconAlt]}>
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        {d.map(p => (
          <Path key={p} d={p} stroke={alt ? colors.navText : colors.ink} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </Svg>
    </View>
  );
}

/** A request is already open for this frac: say which, and offer no new one. */
function Pending({name, label, kind}) {
  return (
    <GlassCard inset style={[styles.opt, styles.optMain]}>
      <View style={styles.optHead}>
        <OptionIcon kind={kind} />
        <View style={styles.flex}>
          <Text style={styles.optTitle}>{label}</Text>
          <View style={styles.pt}>
            <ClockIcon />
            <Text variant="caption">{name}</Text>
          </View>
        </View>
      </View>
      <Text style={styles.optBody}>Our team will call you to take it forward. You can’t start another request for this frac until this one is closed.</Text>
    </GlassCard>
  );
}

function Hub({name, pending, pendingKind, onTransfer, onExit}) {
  return (
    <Animated.View entering={FadeInRight.duration(450)} style={styles.stp}>
      <Text variant="small" color="muted" style={styles.intro}>
        Manage your frac in <Text style={styles.strong}>{name}</Text> by moving it to another property or requesting an exit.
      </Text>
      {pending ? <Pending name={name} label={pending} kind={pendingKind} /> : <Options onTransfer={onTransfer} onExit={onExit} />}
      <View style={styles.help}>
        <Text variant="small" color="muted">
          Need help right away?
        </Text>
        <Text style={styles.phone} onPress={() => Linking.openURL('tel:+919880626111')} accessibilityRole="link">
          {PHONE}
        </Text>
      </View>
    </Animated.View>
  );
}

function Options({onTransfer, onExit}) {
  return (
    <>
      <GlassCard inset style={[styles.opt, styles.optMain]}>
        <View style={styles.optHead}>
          <OptionIcon kind="transfer" />
          <View style={styles.flex}>
            <Text style={styles.optTitle}>Transfer your frac</Text>
            <View style={styles.pt}>
              <ClockIcon />
              <Text variant="caption">Processing 5–7 business days</Text>
            </View>
          </View>
        </View>
        <Text style={styles.optBody}>Move your frac ownership from this property to another eligible property.</Text>
        <Button variant="block" size="md" title="Initiate transfer →" onPress={onTransfer} />
      </GlassCard>
      <View style={styles.opt}>
        <View style={styles.optHead}>
          <OptionIcon kind="exit" alt />
          <View style={styles.flex}>
            <Text style={styles.optTitle}>Request exit</Text>
            <View style={styles.pt}>
              <ClockIcon />
              <Text variant="caption">Timeline depends on your commitment</Text>
            </View>
          </View>
        </View>
        <Text style={styles.optBody}>Withdraw your investment with help from our team.</Text>
        <Button variant="ghost" title="Request exit →" onPress={onExit} style={styles.stretch} />
      </View>
    </>
  );
}

function PropertyOption({p, selected, onPress}) {
  return (
    <PressScale to={0.98} onPress={onPress} accessibilityRole="radio" accessibilityState={{checked: selected}} accessibilityLabel={p.name}>
      <View style={[styles.pc, selected && styles.pcOn]}>
        <View style={styles.pcImg}>
          {p.image?.Image1 ? <Image source={{uri: p.image.Image1}} style={StyleSheet.absoluteFill} /> : <LinearGradient colors={['#2A3A2E', '#121A15']} style={StyleSheet.absoluteFill} />}
        </View>
        <View style={styles.flex}>
          <View style={styles.pcTop}>
            <Text style={styles.pcName} numberOfLines={2}>
              {p.name}
            </Text>
            <View style={[styles.rad, selected && styles.radOn]}>{selected && <Animated.View entering={ZoomIn.springify()} style={styles.radDot} />}</View>
          </View>
          {p.Location ? (
            <Text variant="caption" style={styles.mt3}>
              {p.Location}
            </Text>
          ) : null}
          <View style={styles.kvs}>
            {p.FC_Price ? (
              <Text style={styles.kv}>
                Frac value <Text style={styles.kvVal}>{priceLabel(p.FC_Price)}</Text>
              </Text>
            ) : null}
            {p.AvailableFractions != null ? (
              <Text style={styles.kv}>
                Available{' '}
                <Text style={styles.kvVal}>
                  {p.AvailableFractions}
                  {p.TotalFractions ? ` of ${p.TotalFractions}` : ''}
                </Text>
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    </PressScale>
  );
}

function Success({from, to, onDone}) {
  const insets = useSafeAreaInsets();
  return (
    <Animated.View entering={FadeIn.duration(300)} style={[styles.done, {paddingTop: insets.top + 90, paddingBottom: insets.bottom + 24}]}>
      <View style={styles.swap}>
        <Animated.View entering={FadeInRight.duration(500)} style={styles.tileImg}>
          {from.image ? <Image source={{uri: from.image}} style={StyleSheet.absoluteFill} /> : null}
        </Animated.View>
        <Animated.View entering={ZoomIn.delay(600).springify()} style={styles.arrow}>
          <Text style={styles.arrowText}>→</Text>
        </Animated.View>
        <Animated.View entering={FadeInLeft.duration(500)} style={styles.tileImg}>
          {to.image?.Image1 ? <Image source={{uri: to.image.Image1}} style={StyleSheet.absoluteFill} /> : null}
          <Animated.View entering={ZoomIn.delay(900).springify()} style={styles.badge}>
            <Icon name="check" size={14} color="#0A2A18" strokeWidth={3} />
          </Animated.View>
        </Animated.View>
      </View>
      <Animated.Text entering={FadeInDown.delay(900).duration(500)} style={styles.doneTitle}>
        Transfer request submitted
      </Animated.Text>
      <Animated.Text entering={FadeInDown.delay(1000).duration(500)} style={styles.doneBody}>
        Thank you! Our team will reach out soon to complete moving your frac from {from.name} to <Text style={styles.strong}>{to.name}</Text>.
      </Animated.Text>
      <Animated.View entering={FadeInDown.delay(1100).duration(500)}>
        <Pill variant="tag" label="PROCESSING 5–7 BUSINESS DAYS" style={styles.mt16} />
      </Animated.View>
      <View style={styles.flex} />
      <Button variant="block" title="Done" onPress={onDone} />
    </Animated.View>
  );
}

/** Params: {OwnedPropertyDetails | ownedProDetails, step?: 'hub' | 'choose'}. */
export function TransferScreen({route}) {
  const nav = useNavigation();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const otpRef = useRef(null);
  const {email, user} = useSession();
  const refreshProfile = useRefreshProfile();
  const owned = route?.params?.OwnedPropertyDetails || route?.params?.ownedProDetails;
  const from = {id: owned?.propertyDetails?._id, name: owned?.propertyDetails?.name || 'this property', image: owned?.propertyDetails?.image?.Image1 || owned?.propertyDetails?.image?.Image};
  const phone = user?.phoneNumber || '';
  // An open request keeps the hub (and its pending card) up, even when opened at "choose".
  const [step, setStep] = useState(route?.params?.step === 'choose' && !pendingLabel(owned) ? 'choose' : 'hub');
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [channel, setChannel] = useState('sms');
  const [done, setDone] = useState(false);

  const proRaw = useSelector(s => s.home?.ProDetails);
  useEffect(() => {
    if (!proRaw?.length) {
      dispatch(fetchProperties());
    }
  }, [proRaw, dispatch]);
  // Board: "Only properties with open fracs are shown" — legacy also listed the
  // current property and sold-out ones.
  const options = useMemo(() => (proRaw || []).filter(p => p?.H_property && p._id !== from.id && Number(p.AvailableFractions) > 0), [proRaw, from.id]);
  const target = options.find(p => p._id === sel);

  const start = async () => {
    if (!target) {
      toast('Select a property first');
      return;
    }
    setBusy(true);
    try {
      setChannel(await sendTransferOtp({phone, email: user?.email || email, propertyName: from.name}));
      otpRef.current?.present();
    } catch (e) {
      toast(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async otp => {
    try {
      await verifyAndTransfer({phone, email: user?.email || email, otp, from, to: target});
      otpRef.current?.dismiss();
      setDone(true);
      refreshProfile().catch(() => {});
    } catch (e) {
      toast(errorText(e, 'Incorrect code'));
      throw e;
    }
  };

  if (!owned) {
    return (
      <Screen withTabBar={false} header={<Header title="Exit & transfer" back />}>
        <Text variant="small" color="muted" center style={styles.mt16}>
          Open this from one of your properties.
        </Text>
      </Screen>
    );
  }

  if (done) {
    return <Success from={from} to={target} onDone={() => nav.goBack()} />;
  }

  const header =
    step === 'hub' ? (
      <Header title="Exit & transfer" back />
    ) : (
      <Header title="Choose property" back onBack={route?.params?.step === 'choose' ? undefined : () => setStep('hub')} right={<Text style={styles.stepNo}>2 / 2</Text>} />
    );

  return (
    <Screen withTabBar={false} header={header}>
      {step === 'hub' ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom: insets.bottom + 40}}>
          <Hub
            name={from.name}
            pending={pendingLabel(owned)}
            pendingKind={owned.requestType === 'transfer' ? 'transfer' : 'exit'}
            onTransfer={() => setStep('choose')}
            onExit={() => nav.navigate('ExitV2', {ownedProDetails: owned})}
          />
        </ScrollView>
      ) : (
        <>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom: 190 + insets.bottom}}>
            <Animated.View entering={FadeInRight.duration(450)} style={styles.stp}>
              <Text variant="small" color="muted" style={styles.intro}>
                Choose where your frac should move. Only properties with open fracs are shown.
              </Text>
              {options.length ? (
                <View style={styles.list}>
                  {options.map(p => (
                    <PropertyOption key={p._id} p={p} selected={sel === p._id} onPress={() => setSel(p._id)} />
                  ))}
                </View>
              ) : (
                <GlassCard style={styles.empty}>
                  <Text style={styles.optTitle}>No properties are open right now</Text>
                  <Text variant="caption" center>
                    Call us on {PHONE} and we’ll help you find an option.
                  </Text>
                </GlassCard>
              )}
            </Animated.View>
          </ScrollView>
          <View style={[styles.dock, {paddingBottom: insets.bottom + 16}]}>
            {target && (
              <Animated.View entering={FadeInDown.duration(400)} style={styles.mv}>
                <Text variant="caption" numberOfLines={1} style={styles.mvFrom}>
                  {from.name}
                </Text>
                <Text style={styles.mvArrow}>→</Text>
                <Text style={styles.mvTo} numberOfLines={1}>
                  {target.name}
                </Text>
              </Animated.View>
            )}
            <Button variant="block" title="Transfer" disabled={!target} loading={busy} onPress={start} />
            <Text variant="caption" center style={styles.caption}>
              Your frac will move to the selected property and ownership rights will be updated after review.
            </Text>
          </View>
        </>
      )}
      <OtpSheet ref={otpRef} destination={maskDestination({phone, email: user?.email || email, channel})} onVerify={verify} onResend={() => sendTransferOtp({phone, email: user?.email || email, propertyName: from.name}).then(() => toast('A new code is on its way')).catch(e => toast(errorText(e)))} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  mt3: {marginTop: 3},
  mt16: {marginTop: 16},
  strong: {fontFamily: fonts.bold, color: colors.white},
  stretch: {alignSelf: 'stretch'},
  stp: {paddingHorizontal: spacing.gutter, paddingTop: 4, gap: 14},
  intro: {fontSize: 13, lineHeight: 20},
  opt: {padding: 18, borderRadius: 24, gap: 10, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)'},
  optMain: {borderColor: 'rgba(245,245,247,0.28)'},
  optHead: {flexDirection: 'row', alignItems: 'center', gap: 12},
  optIcon: {width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245,245,247,0.1)'},
  optIconAlt: {backgroundColor: colors.whiteA(0.05)},
  optTitle: {fontFamily: fonts.bold, fontSize: 16, color: colors.white},
  pt: {flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3},
  optBody: {fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.navText},
  help: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, paddingVertical: 14, paddingHorizontal: 16, borderRadius: radii.md, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)'},
  phone: {fontFamily: fonts.bold, fontSize: 13, color: colors.white},
  stepNo: {fontFamily: fonts.bold, fontSize: 11, color: colors.label},
  list: {gap: 10},
  pc: {flexDirection: 'row', gap: 12, padding: 10, borderRadius: 22, backgroundColor: colors.glassMid, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.07)'},
  pcOn: {borderColor: colors.ink, backgroundColor: 'rgba(245,245,247,0.05)'},
  pcImg: {width: 96, height: 112, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.bgRaised},
  pcTop: {flexDirection: 'row', alignItems: 'flex-start', gap: 8},
  pcName: {flex: 1, fontFamily: fonts.bold, fontSize: 14.5, lineHeight: 18, color: colors.white},
  rad: {width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.whiteA(0.25), alignItems: 'center', justifyContent: 'center'},
  radOn: {borderColor: colors.ink},
  radDot: {width: 10, height: 10, borderRadius: 5, backgroundColor: colors.ink},
  kvs: {marginTop: 'auto', gap: 2, paddingTop: 8},
  kv: {fontFamily: fonts.regular, fontSize: 12, color: colors.label},
  kvVal: {fontFamily: fonts.bold, color: colors.white},
  empty: {padding: 24, alignItems: 'center', gap: 6},
  dock: {position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 16, paddingHorizontal: spacing.gutter, backgroundColor: 'rgba(17,17,19,0.96)'},
  mv: {flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: colors.bgRaised, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(245,245,247,0.3)', marginBottom: 10},
  mvFrom: {flexShrink: 1, maxWidth: '40%'},
  mvArrow: {fontFamily: fonts.extrabold, color: colors.white},
  mvTo: {flex: 1, fontFamily: fonts.extrabold, fontSize: 12.5, color: colors.white},
  caption: {fontSize: 11, marginTop: 8},
  done: {flex: 1, alignItems: 'center', paddingHorizontal: 24, backgroundColor: colors.bg},
  swap: {flexDirection: 'row', alignItems: 'center', gap: 14},
  tileImg: {width: 70, height: 70, borderRadius: 20, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(245,245,247,0.4)', backgroundColor: colors.bgRaised},
  arrow: {width: 40, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink},
  arrowText: {fontFamily: fonts.extrabold, color: colors.onInk},
  badge: {position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.positiveBright},
  doneTitle: {fontFamily: fonts.bold, fontSize: 21, color: colors.white, marginTop: 26, textAlign: 'center'},
  doneBody: {fontFamily: fonts.regular, fontSize: 13, lineHeight: 21, color: colors.muted, textAlign: 'center', marginTop: 8, maxWidth: 290},
});


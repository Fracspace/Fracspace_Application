// Exit request (ExitV2B). Questions come from the server
// (getFeedbackFormForExitRequest) and are drawn in the board's styles. The
// server's `style` (grid | emoji | chips | text) and `emojis` pick the look;
// without them the app guesses (questionKind in logic.js).
// Flow: answers → submitFeedback → OTP → verify (isExit) → success.
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, TextInput, View} from 'react-native';
import Animated, {FadeIn, FadeInDown, ZoomIn, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import Svg, {Circle, Path} from 'react-native-svg';
import {useNavigation} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Button, E, GlassCard, Header, OtpSheet, Pill, Screen, Text, colors, fonts, maskDestination, spacing, useLoop, useToast} from '@ui';
import {useSession} from '@hooks/useSession';
import {useRefreshProfile} from '@hooks/useRefreshProfile';
import {errorText, fetchExitQuestions, sendExitOtp, submitExitFeedback, verifyExit} from '../ownershipApi';
import {holdingsOfProperty, liveOwned, questionKind} from '../logic';

const EMOJI = ['😍', '🙂', '😐', '🙁', '😞'];
const REASON_EMOJI = [
  [/financ|money|need/i, '💸'],
  [/better|opportun/i, '📈'],
  [/life|circumstance|personal/i, '🧭'],
  [/return|unsatisf|perform/i, '📉'],
  [/other/i, '✏️'],
];
const reasonEmoji = o => (REASON_EMOJI.find(([re]) => re.test(o)) || [])[1];
const PHONE = '+91 98806 26111';
// Exiting is by property: one request marks every purchase of it (backend, 28 Dec).
export const exitAllText = (n, name) => `You have ${n} purchases of ${name || 'this property'}. This exit request covers all of them.`;

function Question({q, i, value, onChange}) {
  const kind = questionKind(q);
  const emojiFor = (o, k) => q.emojis?.[k] || (kind === 'emoji' ? EMOJI[k] : reasonEmoji(o));
  return (
    <Animated.View entering={FadeInDown.delay(i * 60).duration(500)}>
      <GlassCard inset style={styles.q}>
        <Text style={styles.qn}>
          {String(i + 1).padStart(2, '0')}
          {!q.required && <Text style={styles.optional}> · OPTIONAL</Text>}
        </Text>
        <Text style={styles.qt}>{q.question}</Text>
        {kind === 'text' && (
          <CommentBox value={value || ''} onChangeText={onChange} placeholder="Your comment" />
        )}
        {kind === 'emoji' && (
          <View style={styles.emojiRow}>
            {q.options.map((o, k) => {
              const on = value === o;
              return (
                <Pressable key={o} onPress={() => onChange(o)} style={[styles.emojiTile, on && styles.tileOn]} accessibilityRole="radio" accessibilityState={{checked: on}} accessibilityLabel={o}>
                  <Text style={[styles.emoji, !on && styles.emojiOff]}>{emojiFor(o, k)}</Text>
                  <Text style={[styles.emojiLabel, on && styles.labelOn]} numberOfLines={2}>
                    {String(o).replace(/^(very)\s+/i, '$1\n')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
        {kind === 'seg' && (
          <View style={styles.segRow}>
            {q.options.map(o => {
              const on = value === o;
              return (
                <Pressable key={o} onPress={() => onChange(o)} style={[styles.seg, on && styles.segOn]} accessibilityRole="radio" accessibilityState={{checked: on}}>
                  <Text style={[styles.segText, on && styles.segTextOn]}>{o}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
        {kind === 'grid' && (
          <View style={styles.grid}>
            {q.options.map((o, k) => {
              const on = value === o;
              const last = k === q.options.length - 1 && q.options.length % 2 === 1;
              return (
                <Pressable key={o} onPress={() => onChange(o)} style={[styles.ro, last && styles.roFull, on && styles.tileOn]} accessibilityRole="radio" accessibilityState={{checked: on}}>
                  {emojiFor(o, k) ? <Text style={styles.roEmoji}>{emojiFor(o, k)}</Text> : null}
                  <Text style={[styles.roText, on && styles.labelOn]}>{o}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </GlassCard>
    </Animated.View>
  );
}

function CommentBox(props) {
  return <TextInput {...props} multiline textAlignVertical="top" placeholderTextColor={colors.label} style={styles.textarea} maxLength={1000} />;
}

function Success({onDone}) {
  const ring = useLoop(12000);
  const r = useAnimatedStyle(() => ({transform: [{rotate: `${ring.value * 360}deg`}]}));
  const insets = useSafeAreaInsets();
  return (
    <Animated.View entering={FadeIn.duration(300)} style={[styles.done, {paddingTop: insets.top + 90, paddingBottom: insets.bottom + 24}]}>
      <View style={styles.hero}>
        <Animated.View style={[StyleSheet.absoluteFill, r]}>
          <Svg width={96} height={96}>
            <Circle cx={48} cy={48} r={46} stroke="rgba(245,245,247,0.45)" strokeWidth={1.5} strokeDasharray="4 4" fill="none" />
          </Svg>
        </Animated.View>
        <Animated.View entering={ZoomIn.delay(100).springify()} style={styles.heroDisc}>
          <Svg width={30} height={30} viewBox="0 0 24 24" fill="none">
            <Path d="m5 12 5 5 9-10" stroke={colors.white} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Animated.View>
      </View>
      <Animated.Text entering={FadeInDown.delay(600).duration(500)} style={styles.doneTitle}>
        Exit request submitted
      </Animated.Text>
      <Animated.Text entering={FadeInDown.delay(700).duration(500)} style={styles.doneBody}>
        Thank you for being a Fracspace co-owner. Our team will reach out soon to guide you through the next steps.
      </Animated.Text>
      <Animated.View entering={FadeInDown.delay(800).duration(500)}>
        <Pill variant="tag" label="TIMELINE DEPENDS ON YOUR COMMITMENT" style={styles.mt16} />
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(900).duration(500)}>
        <Button variant="ghost" title={`Talk to our team · ${PHONE}`} onPress={() => Linking.openURL('tel:+919880626111')} style={styles.mt16} />
      </Animated.View>
      <View style={styles.flex} />
      <Button variant="block" title="Done" onPress={onDone} />
    </Animated.View>
  );
}

/** Params: {ownedProDetails}. */
export function ExitScreen({route}) {
  const nav = useNavigation();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const otpRef = useRef(null);
  const {email, user, ownedProperties} = useSession();
  const refreshProfile = useRefreshProfile();
  const owned = liveOwned(route?.params?.ownedProDetails || route?.params?.OwnedPropertyDetails, ownedProperties);
  const property = owned?.propertyDetails || {};
  const phone = user?.phoneNumber || '';
  const fracs = owned?.totalSharesOwned?.length || 0;
  const purchases = holdingsOfProperty(ownedProperties, property._id || owned?.propertyId);

  const [questions, setQuestions] = useState(null);
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [channel, setChannel] = useState('sms');
  const [done, setDone] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    fetchExitQuestions()
      .then(setQuestions)
      .catch(() => {
        setLoadError(true);
        setQuestions([]);
      });
  }, []);

  const answered = (questions || []).filter(q => String(answers[q.id] ?? '').trim()).length;
  const missing = (questions || []).map((q, i) => (q.required && !String(answers[q.id] ?? '').trim() ? i + 1 : null)).filter(Boolean);
  const valid = questions?.length > 0 && missing.length === 0;
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(questions?.length ? answered / questions.length : 0, {duration: 450, easing: E.out});
  }, [answered, questions, progress]);
  const fill = useAnimatedStyle(() => ({width: `${progress.value * 100}%`}));

  // Sent as the exit `message` (legacy had a "Reason for Sale" box that never showed).
  const message = useMemo(() => {
    const parts = (questions || []).map(q => String(answers[q.id] ?? '').trim()).filter(Boolean);
    return parts.length ? parts.join(' · ').slice(0, 500) : 'Exit';
  }, [questions, answers]);

  const submit = async () => {
    if (!valid) {
      toast('Please answer the required questions');
      return;
    }
    setBusy(true);
    try {
      await submitExitFeedback({propertyId: property._id, propertyName: property.name, questions, answers});
      setChannel(await sendExitOtp({phone, propertyId: property._id, propertyName: property.name}));
      otpRef.current?.present();
    } catch (e) {
      toast(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async otp => {
    try {
      await verifyExit({phone, otp, propertyId: property._id, propertyName: property.name, message});
      otpRef.current?.dismiss();
      setDone(true);
      refreshProfile().catch(() => {});
    } catch (e) {
      toast(errorText(e, 'Incorrect code'));
      throw e;
    }
  };

  const resend = async () => {
    try {
      await sendExitOtp({phone, propertyId: property._id, propertyName: property.name});
      toast('A new code is on its way');
    } catch (e) {
      toast(errorText(e));
    }
  };

  if (!owned) {
    return (
      <Screen withTabBar={false} header={<Header title="Exit request" back />}>
        <Text variant="small" color="muted" center style={styles.mt16}>
          Open this from one of your properties.
        </Text>
      </Screen>
    );
  }

  if (done) {
    return <Success onDone={() => nav.goBack()} />;
  }

  return (
    <Screen withTabBar={false} header={<Header title="Exit request" back />}>
      <ScrollView contentContainerStyle={{paddingBottom: 170 + insets.bottom}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.pad}>
          <Text variant="small" color="muted" style={styles.intro}>
            Help us understand your decision — it takes under a minute and helps us serve co-owners better.
          </Text>
          <View style={styles.warn}>
            <Text style={styles.warnText}>
              By requesting an exit you will be removed as an investor from this property and will no longer have access to its details or investment privileges once it’s processed.
            </Text>
            {purchases > 1 ? <Text style={[styles.warnText, styles.warnAll]}>{exitAllText(purchases, property.name)}</Text> : null}
          </View>
          {questions?.length ? (
            <>
              <View style={styles.countRow}>
                <Text style={styles.count}>
                  {answered} of {questions.length} answered
                </Text>
                <Text variant="caption" numberOfLines={1} style={styles.flexShrink}>
                  {property.name}
                  {fracs ? ` · ${fracs} frac${fracs === 1 ? '' : 's'}` : ''}
                </Text>
              </View>
              <View style={styles.bar}>
                <Animated.View style={[styles.barFill, fill]} />
              </View>
            </>
          ) : null}
        </View>

        {questions === null ? (
          <ActivityIndicator color={colors.text} style={styles.loading} />
        ) : loadError ? (
          <GlassCard style={[styles.pad, styles.errCard]}>
            <Text style={styles.errTitle}>Couldn’t load the form</Text>
            <Text variant="caption">Please try again, or call us on {PHONE}.</Text>
          </GlassCard>
        ) : (
          <View style={styles.qs}>
            {questions.map((q, i) => (
              <Question key={q.id} q={q} i={i} value={answers[q.id]} onChange={v => setAnswers(a => ({...a, [q.id]: v}))} />
            ))}
          </View>
        )}
      </ScrollView>

      <View style={[styles.dock, {paddingBottom: insets.bottom + 16}]}>
        <Button variant="block" title="Submit & continue" disabled={!valid} loading={busy} onPress={submit} />
        <Text variant="caption" center style={styles.hint}>
          {valid ? 'You’ll confirm with an OTP next' : missing.length ? `Answer question${missing.length > 1 ? 's' : ''} ${missing.join(', ')} to continue` : ' '}
        </Text>
      </View>

      <OtpSheet ref={otpRef} destination={maskDestination({phone, email: user?.email || email, channel})} onVerify={verify} onResend={resend} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  flexShrink: {flexShrink: 1},
  mt16: {marginTop: 16},
  pad: {paddingHorizontal: spacing.gutter},
  loading: {marginTop: 40},
  intro: {fontSize: 13, lineHeight: 20, paddingTop: 4},
  warn: {marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,120,110,0.08)', borderWidth: 1, borderColor: 'rgba(255,120,110,0.25)'},
  warnText: {fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: colors.textSoft},
  warnAll: {marginTop: 8, fontFamily: fonts.bold, color: colors.white},
  countRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 14},
  count: {fontFamily: fonts.bold, fontSize: 12, color: colors.white},
  bar: {height: 4, borderRadius: 2, backgroundColor: colors.borderSoft, marginTop: 8, overflow: 'hidden'},
  barFill: {height: 4, borderRadius: 2, backgroundColor: colors.ink},
  qs: {gap: 14, paddingHorizontal: spacing.gutter, paddingTop: 16},
  q: {padding: 18},
  qn: {fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: 1.6, color: colors.textSoft},
  optional: {color: '#7E7E84'},
  qt: {fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 21, color: colors.white, marginTop: 6},
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14},
  ro: {width: '48%', flexGrow: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 16, backgroundColor: colors.bgRaised, borderWidth: 1.5, borderColor: colors.borderSoft},
  roFull: {width: '100%'},
  roEmoji: {fontSize: 18, lineHeight: 24, includeFontPadding: false},
  roText: {flex: 1, fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textSoft},
  tileOn: {borderColor: colors.ink, backgroundColor: 'rgba(245,245,247,0.08)'},
  labelOn: {color: colors.white},
  emojiRow: {flexDirection: 'row', gap: 6, marginTop: 16},
  emojiTile: {flex: 1, height: 88, borderRadius: 16, alignItems: 'center', paddingTop: 12, paddingBottom: 8, paddingHorizontal: 0, backgroundColor: colors.bgRaised, borderWidth: 1.5, borderColor: colors.hairline},
  // Own line heights: the body text's shorter one clipped the emoji top and bottom.
  emoji: {fontSize: 26, lineHeight: 34, includeFontPadding: false},
  emojiOff: {opacity: 0.6},
  emojiLabel: {fontFamily: fonts.regular, fontSize: 9, lineHeight: 11, color: '#8E8E93', textAlign: 'center', marginTop: 6},
  segRow: {flexDirection: 'row', gap: 8, marginTop: 14},
  seg: {flex: 1, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgRaised, borderWidth: 1.5, borderColor: colors.borderSoft},
  segOn: {backgroundColor: colors.ink, borderColor: colors.ink},
  segText: {fontFamily: fonts.bold, fontSize: 12.5, color: colors.navText},
  segTextOn: {color: colors.onInk},
  textarea: {minHeight: 92, marginTop: 14, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: colors.bgRaised, borderWidth: 1, borderColor: colors.whiteA(0.1), color: colors.white, fontFamily: fonts.regular, fontSize: 13.5},
  errCard: {marginTop: 16, marginHorizontal: spacing.gutter, padding: 18, gap: 4},
  errTitle: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  dock: {position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 16, paddingHorizontal: spacing.gutter, backgroundColor: 'rgba(17,17,19,0.96)'},
  hint: {fontSize: 11, marginTop: 8},
  done: {flex: 1, alignItems: 'center', paddingHorizontal: 24, backgroundColor: colors.bg},
  hero: {width: 96, height: 96, alignItems: 'center', justifyContent: 'center'},
  heroDisc: {width: 70, height: 70, borderRadius: 35, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245,245,247,0.12)'},
  doneTitle: {fontFamily: fonts.bold, fontSize: 21, color: colors.white, marginTop: 24, textAlign: 'center'},
  doneBody: {fontFamily: fonts.regular, fontSize: 13, lineHeight: 21, color: colors.muted, textAlign: 'center', marginTop: 8, maxWidth: 300},
});


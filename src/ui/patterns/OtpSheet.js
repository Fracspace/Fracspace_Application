import React, {forwardRef, useRef, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';
import {BottomSheetTextInput} from '@gorhom/bottom-sheet';
import {useLoop} from '../motion';
import {colors, fonts, radii} from '../theme';
import {Button} from '../primitives/Button';
import {Text} from '../primitives/Text';
import {Sheet} from './Sheet';

function Caret() {
  const p = useLoop(1000);
  const a = useAnimatedStyle(() => ({opacity: p.value < 0.5 ? 1 : 0}));
  return <Animated.View style={[styles.caret, a]} />;
}

/**
 * "Confirm with OTP" sheet: six boxes over one hidden numeric input
 * (SMS autofill friendly). `destination` is the masked phone or email.
 * onVerify(code) may throw; the sheet stays open and clears the code.
 */
export const OtpSheet = forwardRef(function OtpSheet({destination, onVerify, onResend, cta = 'Verify & submit', title = 'Confirm with OTP', onDismiss}, ref) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef(null);

  const verify = async () => {
    if (code.length !== 6 || busy) {
      return;
    }
    setBusy(true);
    try {
      await onVerify(code);
    } catch (e) {
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      ref={ref}
      onOpen={() => input.current?.focus()}
      onDismiss={() => {
        setCode('');
        setBusy(false);
        onDismiss?.();
      }}>
      <Text style={styles.title}>{title}</Text>
      <Text variant="small" color="muted" style={styles.sub}>
        Enter the 6-digit code sent to {destination}
      </Text>
      <Pressable onPress={() => input.current?.focus()} style={styles.boxes} accessibilityLabel="One-time code">
        {Array.from({length: 6}).map((_, i) => {
          const filled = i < code.length;
          const active = i === code.length && !busy;
          return (
            <View key={i} style={[styles.box, filled && styles.boxOn, active && styles.boxActive]}>
              <Text style={styles.digit}>{code[i] || ''}</Text>
              {active && <Caret />}
            </View>
          );
        })}
        <BottomSheetTextInput
          ref={input}
          value={code}
          onChangeText={t => setCode(t.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={6}
          style={styles.hidden}
          caretHidden
        />
      </Pressable>
      <Button variant="block" title={busy ? 'Verifying…' : cta} loading={busy} disabled={code.length !== 6} onPress={verify} style={styles.cta} />
      {onResend ? (
        <Text variant="small" color="muted" center style={styles.resend}>
          Didn’t get it?{' '}
          <Text style={styles.resendLink} onPress={busy ? undefined : onResend} accessibilityRole="button">
            Resend code
          </Text>
        </Text>
      ) : null}
    </Sheet>
  );
});

/** "+91 ••••• 67608" / "a•••@gmail.com" */
export function maskDestination({phone, email, channel}) {
  if (channel === 'sms' && phone) {
    return `${phone.slice(0, 3)} ••••• ${phone.slice(-5)}`;
  }
  const [u = '', d = ''] = String(email || '').split('@');
  return d ? `${u.slice(0, 1)}•••@${d}` : 'your email';
}

const styles = StyleSheet.create({
  title: {fontFamily: fonts.bold, fontSize: 18, color: colors.white},
  sub: {fontSize: 13, marginTop: 6},
  boxes: {flexDirection: 'row', gap: 8, marginTop: 18},
  box: {flex: 1, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgRaised, borderWidth: 1, borderColor: colors.whiteA(0.12)},
  boxOn: {borderColor: colors.ink, backgroundColor: 'rgba(245,245,247,0.08)'},
  boxActive: {borderColor: 'rgba(245,245,247,0.6)'},
  digit: {fontFamily: fonts.extrabold, fontSize: 21, color: colors.white},
  caret: {position: 'absolute', width: 2, height: 22, backgroundColor: colors.ink},
  hidden: {position: 'absolute', opacity: 0, width: 1, height: 1},
  cta: {marginTop: 18, borderRadius: radii.md},
  resend: {marginTop: 14},
  resendLink: {fontFamily: fonts.bold, color: colors.ink},
});

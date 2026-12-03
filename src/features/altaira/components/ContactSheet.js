// The two actions of the Altaira bar, as the legacy screen had them:
//   'call'    "Schedule a call": call or email the Fracspace team
//   'enquire' "Enquire now": the enquiry form (UploadEnquiry)
// Hosted by the global Sheet host (src/app/UIProviders.js).
import React, {forwardRef, useImperativeHandle, useRef, useState} from 'react';
import {Alert, Linking, StyleSheet, View} from 'react-native';
import {BottomSheetTextInput} from '@gorhom/bottom-sheet';
import Animated, {FadeIn, FadeInDown, ZoomIn} from 'react-native-reanimated';
import {Button, Icon, PressScale, Sheet, Text, colors, fonts, radii, useToast} from '@ui';
import {useSession} from '@hooks/useSession';
import {sendAltairaEnquiry} from '../api';

// Same contact points as the legacy Altaira screen.
const PHONE = '+919880626111';
const PHONE_LABEL = '+91 98806 26111';
const EMAIL = 'support@fracspace.com';

function Choice({icon, title, sub, onPress}) {
  return (
    <PressScale to={0.97} onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={styles.choice}>
      <View style={styles.cIcon}>
        <Icon name={icon} size={20} color="#A9B6E6" />
      </View>
      <View style={styles.flex}>
        <Text style={styles.cTitle}>{title}</Text>
        <Text style={styles.cSub}>{sub}</Text>
      </View>
      <Icon name="chevronRight" size={16} color={colors.label} />
    </PressScale>
  );
}

/** ref.open('call' | 'enquire') */
export const ContactSheet = forwardRef(function ContactSheet({name}, ref) {
  const sheet = useRef(null);
  const input = useRef(null);
  const toast = useToast();
  const {email, user, globalState} = useSession();
  const userName = globalState?.userName || user?.userName || '';
  const phone = user?.phoneNumber || '';
  const [step, setStep] = useState('call');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useImperativeHandle(ref, () => ({
    open: (s = 'call') => {
      setStep(s);
      setBusy(false);
      sheet.current?.present();
    },
  }));
  const close = () => sheet.current?.dismiss();

  const submit = async () => {
    if (busy) {
      return;
    }
    // Legacy check: every field filled in.
    if (!userName || !phone || !email || !message.trim()) {
      Alert.alert('Missing Information', 'Please fill in all required details.');
      return;
    }
    setBusy(true);
    try {
      await sendAltairaEnquiry({name: userName, email, phone, message: message.trim()});
      setMessage('');
      setStep('sent');
    } catch (e) {
      toast('Couldn’t send your enquiry. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet ref={sheet} dismissible={!busy} onOpen={() => step === 'enquire' && setTimeout(() => input.current?.focus(), 150)}>
      <View style={styles.hd}>
        <Text style={styles.hName} numberOfLines={1}>
          {name}
        </Text>
        <PressScale to={0.88} onPress={close} accessibilityRole="button" accessibilityLabel="Close" style={styles.x}>
          <Icon name="close" size={14} color={colors.navText} />
        </PressScale>
      </View>

      {step === 'call' ? (
        <Animated.View key="call" entering={FadeInDown.duration(350)}>
          <Text style={styles.title}>Schedule a call</Text>
          <Text style={styles.sub}>Need more details? Reach out to us via call or email - we’ll get back soon</Text>
          <View style={styles.list}>
            <Choice icon="phone" title="Call us" sub={PHONE_LABEL} onPress={() => Linking.openURL(`tel:${PHONE}`).catch(() => Alert.alert('Error', 'Phone number is not supported'))} />
            <Choice icon="mail" title="Mail us" sub={EMAIL} onPress={() => Linking.openURL(`mailto:${EMAIL}?subject=${encodeURIComponent(`Enquiry: ${name}`)}`).catch(() => {})} />
          </View>
        </Animated.View>
      ) : null}

      {step === 'enquire' ? (
        <Animated.View key="enq" entering={FadeInDown.duration(350)}>
          <Text style={styles.title}>Enquiry form</Text>
          <View style={styles.who}>
            <Text style={styles.whoName}>{userName || '—'}</Text>
            <Text style={styles.whoSub} numberOfLines={1}>
              {[phone, email].filter(Boolean).join(' · ') || 'Add your phone and email in your profile'}
            </Text>
          </View>
          <BottomSheetTextInput
            ref={input}
            value={message}
            onChangeText={setMessage}
            placeholder="Your message"
            placeholderTextColor="#7E7E84"
            multiline
            style={styles.msg}
            accessibilityLabel="Your message"
          />
          <Button title="Submit" variant="block" disabled={!message.trim()} loading={busy} onPress={submit} style={styles.cta} />
        </Animated.View>
      ) : null}

      {step === 'sent' ? (
        <Animated.View key="sent" entering={FadeIn.duration(300)} style={styles.ok}>
          <Animated.View entering={ZoomIn.springify()} style={styles.ck}>
            <Icon name="check" size={26} color={colors.positiveBright} />
          </Animated.View>
          <Text style={styles.okTitle}>Thank You</Text>
          <Text style={styles.okSub}>Your Enquiry Submitted Successfully</Text>
          <Button title="Done" variant="block" onPress={close} style={styles.cta} />
        </Animated.View>
      ) : null}
    </Sheet>
  );
});

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  hd: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12},
  hName: {flex: 1, fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.6, color: colors.label, textTransform: 'uppercase'},
  x: {width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#232327'},
  title: {fontFamily: fonts.bold, fontSize: 18, color: colors.white, marginTop: 8},
  sub: {fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18.75, color: colors.label, marginTop: 4},
  list: {gap: 10, marginTop: 16},
  choice: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: colors.bgRaised, borderWidth: 1, borderColor: colors.borderSoft},
  cIcon: {width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(90,120,255,0.12)', borderWidth: 1, borderColor: 'rgba(169,182,230,0.2)'},
  cTitle: {fontFamily: fonts.bold, fontSize: 14.5, color: colors.text},
  cSub: {fontFamily: fonts.regular, fontSize: 12, color: colors.label, marginTop: 2},
  who: {marginTop: 14, padding: 14, borderRadius: radii.md, backgroundColor: colors.bgRaised, borderWidth: 1, borderColor: colors.borderSoft},
  whoName: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  whoSub: {fontFamily: fonts.regular, fontSize: 12, color: colors.label, marginTop: 2},
  msg: {
    minHeight: 96,
    marginTop: 10,
    padding: 14,
    borderRadius: radii.md,
    backgroundColor: colors.bgRaised,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.white,
    textAlignVertical: 'top',
  },
  cta: {marginTop: 16},
  ok: {alignItems: 'center', paddingTop: 10},
  ck: {width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(110,231,160,0.14)', marginTop: 10},
  okTitle: {fontFamily: fonts.bold, fontSize: 18, color: colors.white, marginTop: 14},
  okSub: {fontFamily: fonts.regular, fontSize: 12.5, color: colors.label, marginTop: 6, textAlign: 'center'},
});

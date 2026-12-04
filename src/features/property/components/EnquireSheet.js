// `.eqs`: "Enquire now" (call, email, schedule a site visit) and, for
// properties not priced in INR, the enquiry form the old screen opened from
// Book now. Hosted by the global Sheet host (src/app/UIProviders.js).
import React, {forwardRef, useImperativeHandle, useMemo, useRef, useState} from 'react';
import {Image, Linking, ScrollView, StyleSheet, View} from 'react-native';
import {BottomSheetTextInput} from '@gorhom/bottom-sheet';
import Animated, {FadeIn, FadeInDown, ZoomIn} from 'react-native-reanimated';
import {Button, Icon, PressScale, Sheet, Text, colors, fonts, radii, useToast} from '@ui';
import {useSession} from '@hooks/useSession';
import {requestSiteVisit, sendEnquiry} from '../api';
import {VISIT_SLOTS, visitDate, visitDays} from '../logic';

// Same contact points as the old property screen.
const PHONE = '+919880626111';
const EMAIL = 'support@fracspace.com';

function useUser() {
  const {email, user, globalState} = useSession();
  return {email, name: globalState?.userName || user?.name || '', phone: user?.phoneNumber || ''};
}

function Head({d, onClose}) {
  return (
    <View style={styles.eqhd}>
      {d.images[0] ? <Image source={{uri: d.images[0]}} style={styles.thumb} /> : <View style={[styles.thumb, styles.noImg]} />}
      <View style={styles.flex}>
        <Text style={styles.hName} numberOfLines={1}>
          {d.name}
        </Text>
        {d.location ? (
          <Text style={styles.hSub} numberOfLines={1}>
            {d.location}
          </Text>
        ) : null}
      </View>
      <PressScale to={0.88} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.x}>
        <Icon name="close" size={14} color={colors.navText} />
      </PressScale>
    </View>
  );
}

function Tile({icon, label, tint, onPress}) {
  return (
    <PressScale to={0.94} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.eqt}>
      <View style={[styles.eqtIcon, {backgroundColor: tint.bg}]}>
        <Icon name={icon} size={20} color={tint.fg} />
      </View>
      <Text style={styles.eqtText}>{label}</Text>
    </PressScale>
  );
}

/** ref.open('main' | 'book') */
export const EnquireSheet = forwardRef(function EnquireSheet({d}, ref) {
  const sheet = useRef(null);
  const input = useRef(null);
  const toast = useToast();
  const user = useUser();
  const [step, setStep] = useState('main');
  const [day, setDay] = useState(null);
  const [slot, setSlot] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const days = useMemo(() => visitDays(new Date()), []);

  useImperativeHandle(ref, () => ({
    open: (s = 'main') => {
      setStep(s);
      setDay(null);
      setSlot(null);
      setBusy(false);
      sheet.current?.present();
    },
  }));
  const close = () => sheet.current?.dismiss();

  const pick = day && slot ? `${day.label} · ${slot.label}` : '';

  const confirmVisit = async () => {
    if (!pick || busy) {
      return;
    }
    setBusy(true);
    try {
      await requestSiteVisit({user, property: d.raw, when: visitDate(day, slot), slot: slot.key});
      setStep('done');
    } catch (e) {
      toast('Couldn’t request the visit. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const submitEnquiry = async () => {
    if (!message.trim() || busy) {
      return;
    }
    setBusy(true);
    try {
      await sendEnquiry({user, message: message.trim()});
      setMessage('');
      setStep('sent');
    } catch (e) {
      toast('Couldn’t send your enquiry. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet ref={sheet} dismissible={!busy} onOpen={() => step === 'book' && setTimeout(() => input.current?.focus(), 150)}>
      <Head d={d} onClose={close} />

      {step === 'main' ? (
        <Animated.View key="main" entering={FadeInDown.duration(350)}>
          <Text style={styles.title}>Questions about this property?</Text>
          <Text style={styles.sub}>Talk to a Fracspace advisor the way you prefer.</Text>
          <View style={styles.eqg}>
            <Tile icon="phone" label="Call" tint={{bg: 'rgba(245,245,247,0.12)', fg: colors.ink}} onPress={() => Linking.openURL(`tel:${PHONE}`).catch(() => {})} />
            <Tile
              icon="mail"
              label="Email"
              tint={{bg: 'rgba(140,160,230,0.12)', fg: '#A9B6E6'}}
              onPress={() => Linking.openURL(`mailto:${EMAIL}?subject=${encodeURIComponent(`Enquiry: ${d.name}`)}`).catch(() => {})}
            />
          </View>
          <PressScale to={0.97} onPress={() => setStep('visit')} accessibilityRole="button" style={styles.eqvis}>
            <View style={styles.visIcon}>
              <Icon name="calendar" size={20} color={colors.onInk} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.visTitle}>Schedule a site visit</Text>
              <Text style={styles.visSub}>See the property in person with our team</Text>
            </View>
            <Text style={styles.arrow}>→</Text>
          </PressScale>
        </Animated.View>
      ) : null}

      {step === 'visit' ? (
        <Animated.View key="visit" entering={FadeInDown.duration(350)}>
          <View style={styles.visitHd}>
            <PressScale to={0.88} onPress={() => setStep('main')} accessibilityRole="button" accessibilityLabel="Back" style={styles.backBtn}>
              <Icon name="back" size={16} color={colors.white} />
            </PressScale>
            <Text style={styles.visitTitle}>Pick a day & time</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.eqd}>
            {days.map(x => {
              const on = day?.key === x.key;
              return (
                <PressScale key={x.key} to={0.94} onPress={() => setDay(x)} accessibilityRole="button" accessibilityState={{selected: on}} accessibilityLabel={x.label} style={[styles.eqdy, on && styles.eqdyOn]}>
                  <Text style={[styles.dyText, on && styles.dyOn]}>{x.dow}</Text>
                  <Text style={styles.dyNum}>{x.day}</Text>
                  <Text style={[styles.dyText, on && styles.dyOn]}>{x.month}</Text>
                </PressScale>
              );
            })}
          </ScrollView>
          <View style={styles.eqsl}>
            {VISIT_SLOTS.map(s => {
              const on = slot?.key === s.key;
              return (
                <PressScale key={s.key} to={0.94} onPress={() => setSlot(s)} accessibilityRole="button" accessibilityState={{selected: on}} style={[styles.slot, on && styles.slotOn]}>
                  <Text style={[styles.slotText, on && styles.slotTextOn]}>{s.label}</Text>
                </PressScale>
              );
            })}
          </View>
          <Button
            title={`Request visit · ${pick || 'select a slot'}`}
            variant="block"
            disabled={!pick}
            loading={busy}
            onPress={confirmVisit}
            style={styles.cta}
          />
        </Animated.View>
      ) : null}

      {step === 'done' || step === 'sent' ? (
        <Animated.View key="done" entering={FadeIn.duration(300)} style={styles.ok}>
          <Animated.View entering={ZoomIn.springify()} style={styles.ck}>
            <Icon name="check" size={26} color={colors.positiveBright} />
          </Animated.View>
          <Text style={styles.okTitle}>{step === 'done' ? 'Visit requested' : 'Enquiry sent'}</Text>
          <Text style={styles.okSub}>{step === 'done' ? `${pick} · Our team will call to confirm your slot.` : 'Our team will get back to you shortly.'}</Text>
          <Button title="Done" variant="block" onPress={close} style={styles.cta} />
        </Animated.View>
      ) : null}

      {step === 'book' ? (
        <Animated.View key="book" entering={FadeInDown.duration(350)}>
          <Text style={styles.title}>Enquire to book</Text>
          <Text style={styles.sub}>Tell us what you’re looking for and an advisor will reach out.</Text>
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
          <Button title="Send enquiry" variant="block" disabled={!message.trim()} loading={busy} onPress={submitEnquiry} style={styles.cta} />
        </Animated.View>
      ) : null}
    </Sheet>
  );
});

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  eqhd: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 18, backgroundColor: colors.bgRaised, borderWidth: 1, borderColor: colors.hairline},
  thumb: {width: 56, height: 56, borderRadius: 14},
  noImg: {backgroundColor: colors.glassMid},
  hName: {fontFamily: fonts.bold, fontSize: 15, color: colors.white},
  hSub: {fontFamily: fonts.regular, fontSize: 11.5, color: colors.label, marginTop: 3},
  x: {width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#232327'},
  title: {fontFamily: fonts.bold, fontSize: 18, color: colors.white, marginTop: 16},
  sub: {fontFamily: fonts.regular, fontSize: 12.5, color: colors.label, marginTop: 4},
  eqg: {flexDirection: 'row', gap: 8, marginTop: 14},
  eqt: {flex: 1, alignItems: 'center', gap: 8, paddingVertical: 14, borderRadius: 18, backgroundColor: colors.bgRaised, borderWidth: 1, borderColor: colors.borderSoft},
  eqtIcon: {width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center'},
  eqtText: {fontFamily: fonts.bold, fontSize: 12, color: colors.textSoft},
  eqvis: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 10,
    padding: 14,
    borderRadius: 18,
    backgroundColor: '#1A1814',
    borderWidth: 1,
    borderColor: 'rgba(245,245,247,0.28)',
  },
  visIcon: {width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink},
  visTitle: {fontFamily: fonts.bold, fontSize: 14.5, color: colors.text},
  visSub: {fontFamily: fonts.regular, fontSize: 11.5, color: colors.label, marginTop: 2},
  arrow: {fontFamily: fonts.extrabold, fontSize: 16, color: colors.ink},
  visitHd: {flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16},
  backBtn: {width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#232327'},
  visitTitle: {fontFamily: fonts.bold, fontSize: 17, color: colors.white},
  eqd: {gap: 8, paddingTop: 12},
  eqdy: {width: 58, alignItems: 'center', gap: 2, paddingVertical: 10, borderRadius: 16, backgroundColor: colors.bgRaised, borderWidth: 1.5, borderColor: colors.borderSoft},
  eqdyOn: {borderColor: colors.ink, backgroundColor: 'rgba(245,245,247,0.1)'},
  dyText: {fontFamily: fonts.semibold, fontSize: 10.5, color: colors.label},
  dyOn: {color: colors.ink},
  dyNum: {fontFamily: fonts.bold, fontSize: 18, lineHeight: 22, color: colors.white, includeFontPadding: false},
  eqsl: {flexDirection: 'row', gap: 8, marginTop: 10},
  slot: {flex: 1, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.bgRaised, borderWidth: 1.5, borderColor: colors.borderSoft},
  slotOn: {backgroundColor: colors.ink, borderColor: colors.ink},
  slotText: {fontFamily: fonts.bold, fontSize: 12, color: colors.navText},
  slotTextOn: {color: colors.onInk},
  cta: {marginTop: 16},
  ok: {alignItems: 'center', paddingTop: 10},
  ck: {width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(110,231,160,0.14)', marginTop: 10},
  okTitle: {fontFamily: fonts.bold, fontSize: 18, color: colors.white, marginTop: 14},
  okSub: {fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18.75, color: colors.label, marginTop: 6, textAlign: 'center'},
  msg: {
    minHeight: 96,
    marginTop: 14,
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
});

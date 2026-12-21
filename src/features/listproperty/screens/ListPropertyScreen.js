// List a Property with Fracspace (board "B · 07a · List a property · v2"),
// opened from Profile's "List a Property" card. One form, then the
// "Property submitted" screen. Required: name, type, an https map link
// (any site, product decision 18 Dec 2026), price, arrangement, contact name
// and a 10-digit mobile number; media (≤10) and message are optional.
// Live on apitest since 21 Dec 2026: a 400 puts the server's `errors` under
// the matching fields (and toasts the first); 401/429/others toast the
// server's message as it is. What was typed is kept on any error.
import React, {useMemo, useRef, useState} from 'react';
import {Keyboard, ScrollView, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import {useNavigation} from '@react-navigation/native';
import {Button, Header, Icon, Screen, Text, colors, fonts, useToast} from '@ui';
import {useSession} from '@hooks/useSession';
import {errText} from '@services/http/client';
import {submitListing, uploadListingMedia} from '../api';
import {
  ARRANGEMENTS,
  EMPTY,
  MESSAGE_MAX,
  NAME_MAX,
  TYPES,
  busyLabel,
  contactOf,
  fieldError,
  missing,
  phoneInput,
  priceInput,
  serverFieldErrors,
  summaryRows,
} from '../logic';
import {Chips, Field, Group, Input, Segments} from '../components/FormBits';
import {MediaField} from '../components/MediaField';
import {Hero} from '../components/Hero';
import {Done} from '../components/Done';

// `.dock`: fades the form out under the button.
const DOCK_FADE = [colors.bgA(0), colors.bgA(0.92), colors.bg];

export function ListPropertyScreen() {
  const nav = useNavigation();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const {user, globalState} = useSession();
  const contact = useMemo(() => contactOf(user, globalState), [user, globalState]);
  const fresh = () => ({...EMPTY, ...contact});
  const [f, setF] = useState(fresh);
  const [media, setMedia] = useState([]);
  const [tried, setTried] = useState(false);
  const [step, setStep] = useState(null); // {phase: 'send' | 'upload', done, total}
  const [server, setServer] = useState({}); // the last 400's field texts
  const [done, setDone] = useState(null); // {rows, reference}
  const scroll = useRef(null);

  const fails = missing(f);
  const busy = !!step;
  const set = (k, fmt) => v => {
    setF(p => ({...p, [k]: fmt ? fmt(v) : v}));
    if (server[k]) {
      setServer(({[k]: _, ...rest}) => rest);
    }
  };
  const bad = k => (tried && fails.includes(k)) || !!server[k];

  const submit = async () => {
    if (busy) {
      return;
    }
    if (fails.length) {
      setTried(true);
      toast(fieldError(fails[0], f));
      return;
    }
    Keyboard.dismiss(); // else it stays up over the success screen
    setStep({phase: 'send'});
    setServer({});
    try {
      const {id, reference} = await submitListing(f);
      const up = await uploadListingMedia(id, media, (i, total) => setStep({phase: 'upload', done: i, total}));
      setDone({rows: summaryRows(f, {total: media.length, failed: up.failed}), reference});
      if (up.error) {
        toast(up.error);
      }
    } catch (e) {
      if (e?.status === 400) {
        setServer(serverFieldErrors(e.errors));
      }
      toast(errText(e) || 'Could not send your property. Please try again.');
    } finally {
      setStep(null);
    }
  };

  const again = () => {
    setF(fresh());
    setMedia([]);
    setTried(false);
    setServer({});
    setDone(null);
    scroll.current?.scrollTo({y: 0, animated: false});
  };

  return (
    <Screen withTabBar={false} header={<Header title="Property submission" back />}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={[styles.body, {paddingBottom: 150 + insets.bottom}]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}>
        <Hero />

        <Group title="Property">
          <Field label="Property name" error={server.name}>
            <Input value={f.name} onChangeText={set('name')} placeholder="e.g. Sea View Villa" maxLength={NAME_MAX} error={bad('name')} returnKeyType="next" />
          </Field>
          <Field label="Property type" error={server.type}>
            <Chips options={TYPES} value={f.type} onChange={set('type')} error={bad('type')} />
          </Field>
          <Field label="Google Maps pin / link" error={server.map} hint="Open Google Maps → drop a pin → Share → Copy link">
            <Input
              value={f.map}
              onChangeText={set('map')}
              placeholder="Paste Google Maps link"
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
              error={bad('map')}
              icon={<Icon name="pin" size={18} color={colors.periwinkle} />}
            />
          </Field>
          <Field label="Property media" optional>
            <MediaField media={media} onChange={setMedia} disabled={busy} />
          </Field>
        </Group>

        <Group title="Price & arrangement">
          <Field label="Expected property price" error={server.price}>
            <Input value={f.price} onChangeText={set('price', priceInput)} placeholder="e.g. 2,50,00,000" keyboardType="number-pad" prefix="₹" error={bad('price')} />
          </Field>
          <Field label="Preferred arrangement" error={server.arrangement}>
            <Segments options={ARRANGEMENTS} value={f.arrangement} onChange={set('arrangement')} error={bad('arrangement')} />
          </Field>
        </Group>

        <Group title="Contact">
          <Field label="Contact person / Owner" error={server.owner}>
            <Input value={f.owner} onChangeText={set('owner')} placeholder="Full name" autoCapitalize="words" textContentType="name" maxLength={NAME_MAX} error={bad('owner')} />
          </Field>
          <Field label="Contact number" error={server.phone}>
            <Input value={f.phone} onChangeText={set('phone', phoneInput)} placeholder="10-digit mobile number" keyboardType="phone-pad" textContentType="telephoneNumber" maxLength={10} prefix="+91" error={bad('phone')} />
          </Field>
          <Field label="Message" optional error={server.message}>
            <Input
              value={f.message}
              onChangeText={set('message')}
              placeholder="Anything else we should know? e.g. rooms, amenities, best time to call"
              multiline
              maxLength={MESSAGE_MAX}
            />
          </Field>
        </Group>

      </ScrollView>

      <View style={[styles.dock, {paddingBottom: 14 + insets.bottom}]} pointerEvents="box-none">
        <LinearGradient colors={DOCK_FADE} locations={[0, 0.28, 0.6]} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <Button
          title={busyLabel(step) || 'Submit Property'}
          size="lg"
          onPress={submit}
          disabled={busy}
          icon={busy ? null : <Icon name="arrowRight" size={18} color={colors.onInk} strokeWidth={2.4} />}
          style={[styles.cta, fails.length > 0 && !busy && styles.ctaOff]}
          accessibilityLabel="Submit property"
        />
        <Text style={styles.note}>No fees to submit · Your details stay private</Text>
      </View>

      {done ? <Done rows={done.rows} reference={done.reference} onBack={() => nav.goBack()} onAgain={again} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {paddingTop: 10, paddingHorizontal: 20, gap: 18},
  dock: {position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 14, paddingHorizontal: 20},
  cta: {alignSelf: 'stretch'},
  ctaOff: {opacity: 0.45},
  note: {marginTop: 8, textAlign: 'center', fontFamily: fonts.regular, fontSize: 11, color: '#8A8A8F'},
});

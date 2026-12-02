import React, {useEffect, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {ZoomIn} from 'react-native-reanimated';
import {BottomSheetTextInput} from '@gorhom/bottom-sheet';
import {Button, Header, Icon, Pill, Row, RowGroup, Screen, Sheet, Switch, Text, colors, fonts, radii, spacing, useToast} from '@ui';
import {DEFAULT_PREFS, getMarketingPrefs, sendPrivacyRequest, setMarketingPrefs} from '../api';
import {CONTACT} from '../policies';

const PREFS = [
  {key: 'sms', icon: 'sms', name: 'SMS', sub: 'Updates and offers by text'},
  {key: 'whatsapp', icon: 'whatsapp', name: 'WhatsApp', sub: 'Property launches and alerts'},
  {key: 'email', icon: 'mail', name: 'Email', sub: 'Newsletters and investor reports'},
  {key: 'offers', icon: 'tag', name: 'Offers & promotions', sub: 'Discounts, events and partner deals'},
];

const CATEGORIES = ['Data misuse', 'Unwanted messages', 'Data breach concern', 'Other'];

// Response times are not set yet (the board says "[X] days"), so the copy avoids a number.
const SHEETS = {
  export: {
    title: 'Request my data',
    text: 'We’ll email you a copy of the personal data Fracspace holds about you.',
    cta: 'Request my data',
    doneTitle: 'Data request received',
    doneText: () => 'You’ll receive your data by email.',
  },
  correction: {
    title: 'Correct my details',
    text: 'Tell us what’s wrong and what it should be. Our team will verify and update it.',
    placeholder: 'e.g. My address has changed to…',
    cta: 'Submit',
    doneTitle: 'Correction request sent',
    doneText: () => 'We’ll verify and update your details, and confirm by email.',
  },
  complaint: {
    title: 'Privacy complaint',
    text: 'Choose a category and describe the issue. Our grievance officer will respond.',
    placeholder: 'Describe what happened',
    cta: 'Submit',
    doneTitle: 'Complaint registered',
    doneText: t => `${t ? `Ticket #${t} · ` : ''}Our grievance officer will respond by email.`,
  },
};

function RequestSheet({sheetRef, type, onDone}) {
  const [cat, setCat] = useState(-1);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // {ticket}
  const cfg = SHEETS[type] ?? SHEETS.export;
  const needsText = type !== 'export';
  const ok = type === 'export' || (note.trim().length > 4 && (type !== 'complaint' || cat >= 0));

  const reset = () => {
    setCat(-1);
    setNote('');
    setBusy(false);
    setDone(null);
  };

  const submit = async () => {
    if (!ok || busy) {
      return;
    }
    setBusy(true);
    try {
      const res = await sendPrivacyRequest({type, category: cat >= 0 ? CATEGORIES[cat] : undefined, details: note.trim() || undefined});
      setDone({ticket: res?.ticket});
      onDone(type, res?.ticket);
    } catch (e) {
      setBusy(false);
    }
  };

  return (
    <Sheet ref={sheetRef} onDismiss={reset}>
      {done ? (
        <View style={styles.done}>
          <Animated.View entering={ZoomIn.springify()} style={styles.ok}>
            <Icon name="check" size={26} color={colors.positiveBright} />
          </Animated.View>
          <Text variant="h3" style={styles.doneTitle}>
            {cfg.doneTitle}
          </Text>
          <Text variant="small" color="muted" center style={styles.sheetText}>
            {cfg.doneText(done.ticket)}
          </Text>
          <Button variant="block" title="Done" onPress={() => sheetRef.current?.dismiss()} style={styles.cta} />
        </View>
      ) : (
        <View>
          <Text variant="h3" style={styles.sheetTitle}>
            {cfg.title}
          </Text>
          <Text variant="small" color="muted" style={styles.sheetText}>
            {cfg.text}
          </Text>
          {type === 'complaint' && (
            <View style={styles.cats}>
              {CATEGORIES.map((c, i) => (
                <Pill key={c} label={c} selected={cat === i} onPress={() => setCat(i)} />
              ))}
            </View>
          )}
          {needsText && (
            <BottomSheetTextInput
              style={styles.input}
              value={note}
              onChangeText={setNote}
              placeholder={cfg.placeholder}
              placeholderTextColor={colors.label}
              multiline
              textAlignVertical="top"
              maxLength={1000}
              accessibilityLabel="Details"
            />
          )}
          <Button variant="block" title={cfg.cta} disabled={!ok} loading={busy} onPress={submit} style={styles.cta} />
        </View>
      )}
    </Sheet>
  );
}

/** Privacy & data: marketing switches and data requests (export, correction, complaint). */
export function PrivacyDataScreen() {
  const toast = useToast();
  const sheet = useRef(null);
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [type, setType] = useState('export');
  const [sent, setSent] = useState({}); // type → badge label

  useEffect(() => {
    getMarketingPrefs().then(setPrefs).catch(() => {});
  }, []);

  const toggle = (p, on) => {
    const next = {...prefs, [p.key]: on};
    setPrefs(next);
    setMarketingPrefs(next).catch(() => {
      setPrefs(prefs);
      toast('Couldn’t save. Try again.');
    });
    toast(`${p.name} turned ${on ? 'on' : 'off'}`);
  };

  const openSheet = t => {
    setType(t);
    sheet.current?.present();
  };

  const onDone = (t, ticket) => setSent(s => ({...s, [t]: t === 'complaint' ? (ticket ? `#${ticket}` : 'Sent') : t === 'export' ? 'Requested' : 'Sent'}));

  return (
    <Screen scroll withTabBar={false} header={<Header title="Privacy & data" back />}>
      <View style={styles.pad}>
        <Text variant="small" color="muted" style={styles.lead}>
          Choose how we contact you and manage the personal data Fracspace holds about you.
        </Text>
      </View>

      <View style={[styles.pad, styles.section]}>
        <Text variant="label">Marketing preferences</Text>
        <RowGroup style={styles.group}>
          {PREFS.map(p => (
            <Row
              key={p.key}
              icon={p.icon}
              title={p.name}
              subtitle={p.sub}
              onPress={() => toggle(p, !prefs[p.key])}
              accessibilityRole="switch"
              accessibilityState={{checked: !!prefs[p.key]}}
              right={<Switch value={!!prefs[p.key]} onValueChange={on => toggle(p, on)} accessibilityLabel={p.name} />}
            />
          ))}
        </RowGroup>
        <Text variant="caption" style={styles.note}>
          Service messages about your account, payouts and bookings are always sent.
        </Text>
      </View>

      <View style={[styles.pad, styles.sectionLoose]}>
        <Text variant="label">Your data</Text>
        <RowGroup style={styles.group}>
          <Row icon="download" title="Request my data" subtitle="Get a copy of the data we hold" badge={sent.export} chevron onPress={() => openSheet('export')} />
          <Row icon="edit" title="Correct my details" subtitle="Fix wrong or outdated information" badge={sent.correction} chevron onPress={() => openSheet('correction')} />
          <Row icon="flag" title="Privacy complaint" subtitle="Raise a concern with our grievance officer" badge={sent.complaint} chevron onPress={() => openSheet('complaint')} />
        </RowGroup>
        <Text variant="caption" style={styles.note}>
          Grievance officer · {CONTACT.email} · {CONTACT.phones[0]}
        </Text>
      </View>

      <RequestSheet sheetRef={sheet} type={type} onDone={onDone} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: {paddingHorizontal: spacing.gutter},
  lead: {fontSize: 13, lineHeight: 20, paddingTop: 4},
  section: {paddingTop: 22},
  sectionLoose: {paddingTop: 26},
  group: {marginTop: 10},
  note: {fontSize: 11, lineHeight: 16, marginTop: 8},
  sheetTitle: {fontSize: 18},
  sheetText: {marginTop: 6, lineHeight: 19},
  cats: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14},
  input: {
    minHeight: 96,
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: colors.bgRaised,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.white,
    fontFamily: fonts.regular,
    fontSize: 13.5,
  },
  cta: {marginTop: 16, borderRadius: radii.md},
  done: {alignItems: 'center', paddingTop: 6},
  ok: {width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(110,231,160,0.14)'},
  doneTitle: {fontSize: 18, marginTop: 14},
});

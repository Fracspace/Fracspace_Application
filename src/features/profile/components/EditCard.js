// Board ProfileV2B edit form (`.card` with `.field`s): full name, phone, email,
// address, Cancel / Save changes. PUT /users/me/profile takes name and address
// only; phone and email need a verification step first, so they are shown
// read-only here.
import React, {useState} from 'react';
import {StyleSheet, TextInput, View} from 'react-native';
import Animated, {FadeInDown} from 'react-native-reanimated';
import {Button, GlassCard, Text, colors, fonts} from '@ui';
import {profileUpdateBody} from '../logic';

function Field({label, value, onChangeText, multiline, readOnly, note}) {
  return (
    <View style={styles.field}>
      <Text style={styles.lbl}>{label}</Text>
      {readOnly ? (
        <View style={[styles.input, styles.readOnly]}>
          <Text style={styles.roT} numberOfLines={1}>
            {value || '—'}
          </Text>
        </View>
      ) : (
        <TextInput
          value={value}
          onChangeText={onChangeText}
          multiline={multiline}
          numberOfLines={multiline ? 3 : 1}
          textAlignVertical={multiline ? 'top' : 'center'}
          placeholderTextColor="#6B6B70"
          selectionColor={colors.ink}
          maxLength={multiline ? 300 : 80}
          accessibilityLabel={label}
          style={[styles.input, multiline && styles.multi]}
        />
      )}
      {note ? <Text style={styles.note}>{note}</Text> : null}
    </View>
  );
}

/** initial: profileDraftOf(user). onSave(body) resolves when saved, throws to keep the form open. */
export function EditCard({initial, phone, email, onCancel, onSave}) {
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const body = profileUpdateBody(initial, draft);
  const set = k => t => setDraft(d => ({...d, [k]: t}));

  const save = async () => {
    if (!body || busy) {
      return;
    }
    setBusy(true);
    try {
      await onSave(body);
    } catch (e) {
      // The screen shows the toast; the form stays open with what was typed.
    } finally {
      setBusy(false);
    }
  };

  return (
    <Animated.View entering={FadeInDown.duration(350)} style={styles.wrap}>
      <GlassCard radius={22} padding={16} inset style={styles.card}>
        <Field label="Full name" value={draft.name} onChangeText={set('name')} />
        <Field label="Phone" value={phone} readOnly />
        <Field label="Email" value={email} readOnly note="To change your phone or email, contact us. They need to be verified first." />
        <Field label="Address" value={draft.address} onChangeText={set('address')} multiline />
        <View style={styles.btns}>
          <Button variant="ghost" title="Cancel" onPress={onCancel} disabled={busy} style={styles.cancel} />
          <Button title="Save changes" onPress={save} loading={busy} disabled={!body || busy} style={styles.save} />
        </View>
      </GlassCard>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {paddingHorizontal: 20, paddingTop: 18},
  card: {gap: 12},
  field: {gap: 5},
  lbl: {fontFamily: fonts.regular, fontSize: 11.5, color: '#A2A2A2'},
  input: {
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.04)',
    color: '#EDEDED',
    fontFamily: fonts.semibold,
    fontSize: 14,
  },
  multi: {minHeight: 86},
  readOnly: {justifyContent: 'center', backgroundColor: 'transparent', borderStyle: 'dashed'},
  roT: {fontFamily: fonts.semibold, fontSize: 14, color: colors.label},
  note: {fontFamily: fonts.regular, fontSize: 11, lineHeight: 15, color: colors.label},
  btns: {flexDirection: 'row', gap: 10, marginTop: 4},
  cancel: {flex: 1},
  save: {flex: 1.4},
});

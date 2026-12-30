// Exit terms and the stays promised with this purchase (guide, 29 Dec 2026):
// on My purchase before the documents step, so the customer knows them
// before the agreement is made. Values, summary and clause are the server's.
import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Animated, {FadeIn} from 'react-native-reanimated';
import {GlassCard, Icon, Text, colors, fonts} from '@ui';
import {Eyebrow, J} from './parts';

export const TERMS_TEXT = {
  exitTitle: 'EXIT TERMS',
  lockIn: 'Lock-in period',
  notice: 'Notice',
  staysTitle: 'COMPLIMENTARY STAYS',
};

/**
 * `terms` from cleanExitTerms; nothing when null. Collapsed at first (user,
 * 29 Dec): the head shows the server's summary (or the lock-in when there is
 * none); a tap opens the lock-in, notice and clause.
 */
export function ExitTermsCard({terms, style}) {
  const [open, setOpen] = useState(false);
  if (!terms) {
    return null;
  }
  const rows = [
    [TERMS_TEXT.lockIn, terms.lockIn],
    [TERMS_TEXT.notice, terms.notice],
  ].filter(r => r[1]);
  const head = terms.summary || (rows[0] ? `${rows[0][0]}: ${rows[0][1]}` : null);
  if (!head && !terms.clause) {
    return null;
  }
  return (
    <View style={style}>
      <Eyebrow style={s.sec}>{TERMS_TEXT.exitTitle}</Eyebrow>
      <GlassCard radius={18} style={s.card}>
        <Pressable
          onPress={() => setOpen(o => !o)}
          style={s.head}
          accessibilityRole="button"
          accessibilityState={{expanded: open}}
          hitSlop={6}>
          <Text style={[s.summary, s.flex]}>{head || TERMS_TEXT.exitTitle}</Text>
          <View style={open && s.flip}>
            <Icon name="chevronDown" size={16} color={colors.label} />
          </View>
        </Pressable>
        {open ? (
          <Animated.View entering={FadeIn.duration(200)}>
            {rows.map(([label, value]) => (
              <View key={label} style={[s.row, s.divider]} accessible accessibilityLabel={`${label}: ${value}`}>
                <Text style={s.label}>{label}</Text>
                <Text style={s.value}>{value}</Text>
              </View>
            ))}
            {terms.clause ? (
              <View style={[s.text, s.divider]}>
                <Text style={s.clause}>{terms.clause}</Text>
              </View>
            ) : null}
          </Animated.View>
        ) : null}
      </GlassCard>
    </View>
  );
}

/** `stays` from cleanPromisedStays; nothing when null. No request button here. */
export function PromisedStaysCard({stays, style}) {
  if (!stays) {
    return null;
  }
  return (
    <View style={style}>
      <Eyebrow style={s.sec}>{TERMS_TEXT.staysTitle}</Eyebrow>
      <GlassCard radius={18} style={s.stay} accessible accessibilityLabel={[stays.label, stays.scopeLabel].filter(Boolean).join('. ')}>
        <View style={s.ric}>
          <Icon name="calendar" size={18} color={J.blue} />
        </View>
        <View style={s.flex}>
          <Text style={s.value}>{stays.label}</Text>
          {stays.scopeLabel ? <Text style={s.clause}>{stays.scopeLabel}</Text> : null}
        </View>
      </GlassCard>
    </View>
  );
}

const s = StyleSheet.create({
  sec: {marginTop: 24, marginBottom: 10},
  card: {paddingHorizontal: 16, paddingVertical: 4},
  head: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14},
  flip: {transform: [{rotate: '180deg'}]},
  row: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 13},
  divider: {borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.whiteA(0.1)},
  label: {fontFamily: fonts.medium, fontSize: 13, color: colors.label},
  value: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  text: {paddingVertical: 13},
  summary: {fontFamily: fonts.semibold, fontSize: 13, lineHeight: 19, color: colors.white},
  clause: {marginTop: 4, fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: colors.label},
  stay: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16},
  ric: {width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(159,180,255,0.12)'},
  flex: {flex: 1, minWidth: 0},
});

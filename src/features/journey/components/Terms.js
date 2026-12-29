// Exit terms and the stays promised with this purchase (guide, 29 Dec 2026):
// on My purchase before the documents step, so the customer knows them
// before the agreement is made. Values, summary and clause are the server's.
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {GlassCard, Icon, Text, colors, fonts} from '@ui';
import {Eyebrow, J} from './parts';

export const TERMS_TEXT = {
  exitTitle: 'EXIT TERMS',
  lockIn: 'Lock-in period',
  notice: 'Notice',
  staysTitle: 'COMPLIMENTARY STAYS',
};

/** `terms` from cleanExitTerms; nothing when null. */
export function ExitTermsCard({terms, style}) {
  if (!terms) {
    return null;
  }
  const rows = [
    [TERMS_TEXT.lockIn, terms.lockIn],
    [TERMS_TEXT.notice, terms.notice],
  ].filter(r => r[1]);
  return (
    <View style={style}>
      <Eyebrow style={s.sec}>{TERMS_TEXT.exitTitle}</Eyebrow>
      <GlassCard radius={18} style={s.card}>
        {rows.map(([label, value], i) => (
          <View key={label} style={[s.row, i > 0 && s.divider]} accessible accessibilityLabel={`${label}: ${value}`}>
            <Text style={s.label}>{label}</Text>
            <Text style={s.value}>{value}</Text>
          </View>
        ))}
        {terms.summary || terms.clause ? (
          <View style={[s.text, rows.length > 0 && s.divider]}>
            {terms.summary ? <Text style={s.summary}>{terms.summary}</Text> : null}
            {terms.clause ? <Text style={s.clause}>{terms.clause}</Text> : null}
          </View>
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

// Result: verified · submitted · not approved, from kyc.status (parked
// KycResult). Drawn as the board's "KYC completed!" card (.dlcard / .kdone).
// Every check passing doesn't verify the account: our team still approves it
// (users.verification). Until then the customer sees "submitted" with the old
// flow's 1–2 working days promise (ProfileVerification), even when the checks
// themselves came back verified.
import React, {useEffect} from 'react';
import {Linking, StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle, useSharedValue, withSpring} from 'react-native-reanimated';
import {Icon, Text, colors, fonts} from '@ui';
import {SUPPORT_EMAIL, bankDetails, firstName, maskedValue} from '../logic';
import {K} from './parts';

const VIEW = {
  verified: {icon: 'check', fg: K.ok, bg: 'rgba(110,231,160,0.14)', ring: 'rgba(110,231,160,0.06)', title: 'KYC completed!'},
  submitted: {icon: 'clock', fg: K.warn, bg: 'rgba(242,184,92,0.14)', ring: 'rgba(242,184,92,0.06)', title: 'We’ve received your details!'},
  rejected: {icon: 'info', fg: K.error, bg: 'rgba(255,154,142,0.14)', ring: 'rgba(255,154,142,0.06)', title: 'Not approved'},
};

const LABELS = {pan: 'PAN', aadhaar: 'Aadhaar', bank: 'Bank'};

export const contactSupport = () =>
  Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Profile verification')}`).catch(() => {});

/** verified (account approved) · submitted (checks done, waiting on our team) · rejected · null. */
export function resultKind(kyc, accountVerified) {
  switch (kyc?.status) {
    case 'rejected':
      return 'rejected';
    case 'verified':
      return accountVerified ? 'verified' : 'submitted';
    case 'pending_review':
      return 'submitted';
    default:
      return null;
  }
}

export function ResultPanel({kyc, userName, accountVerified}) {
  const kind = resultKind(kyc, accountVerified);
  const v = VIEW[kind];
  const scale = useSharedValue(kind === 'verified' ? 0.6 : 1);
  useEffect(() => {
    scale.value = withSpring(1, {damping: 9, stiffness: 140});
  }, [kind, scale]);
  const pop = useAnimatedStyle(() => ({transform: [{scale: scale.value}]}));

  if (!v) {
    return null;
  }
  const name = firstName(kyc?.identity?.name) || firstName(userName);
  const holder = bankDetails(kyc.identity).holderName;
  const rows = (kyc.steps || [])
    .flatMap(s => [[LABELS[s.type] || s.label, maskedValue(s.type, kyc.identity)], ...(s.type === 'bank' ? [['Account holder', holder]] : [])])
    .filter(([, val]) => val);

  return (
    <View style={st.card}>
      <Animated.View style={[st.badge, {backgroundColor: v.bg, borderColor: v.ring}, pop]}>
        <Icon name={v.icon} size={28} color={v.fg} />
      </Animated.View>
      <Text style={st.title}>{v.title}</Text>

      {kind === 'verified' ? (
        <Text style={st.sub}>{name ? `Thank you, ${name}. ` : ''}You’re all set to start investing.</Text>
      ) : kind === 'submitted' ? (
        <>
          <Text style={st.sub}>
            Verification is in progress and may take up to <Text style={st.subB}>1–2 working days</Text>.
          </Text>
          <Text style={[st.sub, st.subGap]}>
            <Text style={st.subB}>Thank you{name ? `, ${name},` : ''}</Text> for your patience. You’ll be notified soon.
          </Text>
        </>
      ) : (
        <>
          {kyc.rejectionReason ? (
            <View style={st.reason}>
              <Text style={st.reasonT}>{kyc.rejectionReason}</Text>
            </View>
          ) : null}
          <Text style={st.sub}>Please contact your Fracspace relationship manager, or write to us and we’ll help.</Text>
        </>
      )}

      {kind !== 'rejected' && rows.length ? (
        <View style={st.sum}>
          {rows.map(([k, val], i) => (
            <View key={k} style={[st.row, i > 0 && st.div]}>
              <Text style={st.k}>{k}</Text>
              <Text style={st.v} numberOfLines={1}>
                {val}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  card: {
    alignItems: 'center',
    paddingVertical: 26,
    paddingHorizontal: 22,
    borderRadius: 28,
    backgroundColor: K.card,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  badge: {width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', borderWidth: 10},
  title: {fontFamily: fonts.bold, fontSize: 19, color: colors.white, marginTop: 16, textAlign: 'center'},
  sub: {fontFamily: fonts.regular, fontSize: 13, lineHeight: 19.5, color: colors.label, marginTop: 6, textAlign: 'center'},
  subB: {fontFamily: fonts.bold, color: colors.ink},
  subGap: {marginTop: 10},
  reason: {alignSelf: 'stretch', backgroundColor: 'rgba(255,154,142,0.08)', borderRadius: 14, padding: 14, marginTop: 16},
  reasonT: {fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 19, color: K.error, textAlign: 'center'},
  sum: {alignSelf: 'stretch', borderRadius: 16, backgroundColor: K.field, borderWidth: 1, borderColor: K.line, marginTop: 20, paddingHorizontal: 14},
  row: {flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 12},
  div: {borderTopWidth: 1, borderTopColor: K.line},
  k: {fontFamily: fonts.regular, fontSize: 13, color: colors.label},
  v: {flexShrink: 1, fontFamily: fonts.semibold, fontSize: 13, color: colors.white, letterSpacing: 0.5},
});

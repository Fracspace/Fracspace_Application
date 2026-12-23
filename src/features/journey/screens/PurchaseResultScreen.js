// Being verified (board screen 5, amber): after a transfer is reported.
// The board's green "Payment successful" result needs a confirmed payment;
// the app only learns that from a later GET, so it shows on My purchase
// (the banner after a PayU return) instead of here.
// Route `PurchaseResult`, params {caseId, amount, reference, mode}.
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Button, Icon, Screen, Text, colors, fonts} from '@ui';
import {money} from '../logic';
import {J} from '../components/parts';
import {backToPurchase} from './PurchasePayScreen';

export const TEXT = {
  pill: 'BEING VERIFIED',
  body: 'Thanks! Our accounts team will match this with our bank statement. We’ll update My purchase once it’s confirmed.',
  refLabel: {bank_transfer: 'UTR', upi: 'UPI ref.', cheque: 'Cheque no.'},
  cta: 'Back to my purchase',
};

export function PurchaseResultScreen({route}) {
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const {caseId, amount, reference, mode} = route?.params || {};
  return (
    <Screen withTabBar={false}>
      <View style={s.ctr}>
        <View style={s.halo}>
          <Icon name="clock" size={40} color={J.amber} />
        </View>
        <View style={s.pill}>
          <Text style={s.pillT}>{TEXT.pill}</Text>
        </View>
        {amount != null ? <Text style={s.big}>{money(amount)}</Text> : null}
        <Text style={s.body}>{TEXT.body}</Text>
        {reference ? <Text style={s.ref}>{`${TEXT.refLabel[mode] || 'Ref.'} ${reference}`}</Text> : null}
      </View>
      <View style={[s.foot, {paddingBottom: insets.bottom + 20}]}>
        <Button title={TEXT.cta} variant="block" onPress={() => backToPurchase(nav, caseId)} />
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  ctr: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24},
  halo: {width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(242,184,92,0.12)', borderWidth: 14, borderColor: 'rgba(242,184,92,0.05)'},
  pill: {marginTop: 26, height: 22, paddingHorizontal: 8, borderRadius: 11, justifyContent: 'center', backgroundColor: 'rgba(242,184,92,0.12)'},
  pillT: {fontFamily: fonts.extrabold, fontSize: 9.5, letterSpacing: 0.6, color: J.amber},
  big: {marginTop: 12, fontFamily: fonts.extrabold, fontSize: 40, lineHeight: 50, letterSpacing: -1.2, color: colors.white},
  body: {marginTop: 10, maxWidth: 300, textAlign: 'center', fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.label},
  ref: {marginTop: 12, fontFamily: fonts.semibold, fontSize: 11, color: J.hint},
  foot: {paddingHorizontal: 20},
});

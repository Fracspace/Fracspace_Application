// Bank transfer (board screen 3): Fracspace's account from `bankTransfer`,
// with Copy buttons. Only while the case is `open` (a paused case still
// carries bankTransfer, but refuses payments). Route `PurchaseBank`,
// params {caseId}.
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Button, GlassCard, Header, Icon, Screen, Text, colors, fonts, spacing} from '@ui';
import {useJourney} from '../store';
import {caseActions, dueLabel, money} from '../logic';
import {CopyRow, J} from '../components/parts';

export const TEXT = {
  balanceLabel: 'Balance to pay',
  requestedLabel: 'Requested amount',
  remarks: caseNo => `Write ${caseNo} in the transfer remarks. After paying, upload the receipt so our accounts team can match it.`,
  remarksNoCase: 'After paying, upload the receipt so our accounts team can match it.',
  cta: 'I’ve made the transfer',
  off: 'Bank details aren’t available for this purchase right now.',
};

/** The rows to show, in the board's order; empty values are left out. */
export function bankRows(b) {
  return [
    ['ACCOUNT NAME', b.accountName, false],
    ['ACCOUNT NUMBER', b.accountNumber, true],
    ['IFSC', b.ifsc, true],
    ['BANK', [b.bankName, b.branch].filter(Boolean).join(' · '), false],
    ['UPI ID', b.upiId, true],
  ].filter(r => r[1]);
}

export function PurchaseBankScreen({route}) {
  const nav = useNavigation();
  const j = useJourney();
  const c = j.cases.find(x => x.id === route?.params?.caseId);
  const a = caseActions(c);
  const show = a.bankTransfer && !!a.bank;
  // A bank request: its amount left, its account and its reference to quote.
  const r = a.request?.method === 'bank' ? a.request : null;
  const amount = r ? r.left : c?.money.balance;
  const ref = r?.quoteReference || c?.caseNo;

  return (
    <Screen scroll withTabBar={false} header={<Header title="Bank transfer" back />} contentStyle={s.pad}>
      {show ? (
        <>
          {amount != null ? (
            <>
              <Text style={s.small}>{r ? TEXT.requestedLabel : TEXT.balanceLabel}</Text>
              <Text style={s.big} adjustsFontSizeToFit numberOfLines={1}>
                {money(amount)}
              </Text>
              {r && dueLabel(r) ? <Text style={s.small}>{dueLabel(r)}</Text> : null}
            </>
          ) : null}
          <GlassCard radius={22} style={s.card}>
            {bankRows(a.bank).map(([label, value, mono], i) => (
              <CopyRow key={label} label={label} value={value} mono={mono} first={i === 0} />
            ))}
          </GlassCard>
          <GlassCard radius={18} style={s.row}>
            <View style={s.ric}>
              <Icon name="info" size={16} color={J.blue} />
            </View>
            <Text style={s.rowText}>{ref ? TEXT.remarks(ref) : TEXT.remarksNoCase}</Text>
          </GlassCard>
          <Button
            title={TEXT.cta}
            variant="block"
            style={s.cta}
            onPress={() => nav.navigate('PurchaseReceipt', {caseId: c.id})}
            icon={<Icon name="arrowRight" size={16} color={colors.onInk} />}
          />
        </>
      ) : (
        <Text style={s.small}>{TEXT.off}</Text>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  pad: {paddingHorizontal: spacing.gutter, paddingTop: 8},
  small: {textAlign: 'center', fontFamily: fonts.regular, fontSize: 12.5, color: colors.label},
  big: {marginTop: 2, textAlign: 'center', fontFamily: fonts.extrabold, fontSize: 40, lineHeight: 50, letterSpacing: -1.2, color: colors.white},
  card: {marginTop: 18},
  row: {flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, marginTop: 12},
  ric: {width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(159,180,255,0.12)'},
  rowText: {flex: 1, fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 19, color: colors.textMuted},
  cta: {marginTop: 22},
});

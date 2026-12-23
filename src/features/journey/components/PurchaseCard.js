// One purchase as a compact card: case no., status, property, paid bar.
// Used for the list when a customer has more than one case; step 3 can put
// the same card on Home / Profile with useJourney().summary.
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {GlassCard, Icon, PressScale, Text, colors, fonts} from '@ui';
import {dealLine, money} from '../logic';
import {Eyebrow, J} from './parts';

export function PurchaseCard({c, onPress, style}) {
  return (
    <PressScale to={0.98} onPress={onPress} accessibilityRole="button" accessibilityLabel={`My purchase ${c.caseNo || ''}, ${c.property.name || ''}, ${c.statusLabel || ''}`} style={style}>
      <GlassCard radius={22} style={s.card}>
        <View style={s.top}>
          <Eyebrow mono>{c.caseNo ? `PURCHASE NO. ${c.caseNo}` : 'MY PURCHASE'}</Eyebrow>
          {c.statusLabel ? <Text style={s.status}>{c.statusLabel}</Text> : null}
        </View>
        <Text style={s.name} numberOfLines={2}>
          {c.property.name}
        </Text>
        <Text style={s.sub} numberOfLines={1}>
          {dealLine(c)}
        </Text>
        <View style={s.bar}>
          <View style={[s.fill, {width: `${Math.max(1.5, c.money.paidPercent)}%`}]} />
        </View>
        <View style={s.foot}>
          <Text style={s.paid}>{`${money(c.money.paid)} paid`}</Text>
          <Icon name="chevronRight" size={16} color={colors.label} />
        </View>
      </GlassCard>
    </PressScale>
  );
}

const s = StyleSheet.create({
  card: {padding: 16},
  top: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  status: {fontFamily: fonts.bold, fontSize: 11.5, color: J.amber},
  name: {marginTop: 8, fontFamily: fonts.extrabold, fontSize: 18, color: colors.white},
  sub: {marginTop: 2, fontFamily: fonts.regular, fontSize: 12.5, color: colors.label},
  bar: {marginTop: 14, height: 5, borderRadius: 3, backgroundColor: colors.whiteA(0.08), overflow: 'hidden'},
  fill: {height: '100%', borderRadius: 3, backgroundColor: J.blue},
  foot: {marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  paid: {fontFamily: fonts.bold, fontSize: 12.5, color: J.green},
});

// `.lpx` (board "B · 07 · Profile · v2 (copy)"): opens List a Property.
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {GlassCard, Icon, PressScale, Text, colors, fonts, ls} from '@ui';
import {CornerGlow} from '@features/listproperty';

export function ListPropertyCard({onPress}) {
  return (
    <PressScale to={0.98} onPress={onPress} accessibilityRole="button" accessibilityLabel="List a Property with Fracspace">
      <GlassCard radius={22} padding={16} inset style={styles.card}>
        <CornerGlow opacity={0.22} id="lpxglow" />
        <View style={styles.ic}>
          <Icon name="homeAdd" size={24} color={colors.periwinkle} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.t}>List a Property with Fracspace</Text>
          <Text style={styles.s}>Have a holiday home or premium property? Bring it to Fracspace</Text>
        </View>
        <View style={styles.ar}>
          <Icon name="arrowRight" size={16} color={colors.onInk} strokeWidth={2.4} />
        </View>
      </GlassCard>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  card: {flexDirection: 'row', alignItems: 'center', gap: 14, borderColor: 'rgba(159,180,255,0.28)'},
  flex: {flex: 1, minWidth: 0},
  ic: {width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(159,180,255,0.16)', borderWidth: 1, borderColor: 'rgba(159,180,255,0.32)'},
  t: {fontFamily: fonts.extrabold, fontSize: 15, letterSpacing: ls(-0.01, 15), color: colors.white},
  s: {marginTop: 4, fontFamily: fonts.regular, fontSize: 12, lineHeight: 17.4, color: colors.navText},
  ar: {width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink},
});

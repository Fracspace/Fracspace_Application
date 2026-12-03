// "Help & support" card: same three contacts as the old Profile.
import React from 'react';
import {Linking, StyleSheet, View} from 'react-native';
import {GlassCard, Icon, PressScale, Text, colors, fonts} from '@ui';

const WA_NUMBER = '919880626111';
const WA_TEXT = 'Hello, I want to know more about Fracspace Escape Membership';
const SUPPORT_PHONE = '+919880626111';
const STAYS_PHONE = '+919063448275';

/** WhatsApp chat, falling back to wa.me when only WhatsApp Business (or none) is installed. */
export async function openWhatsApp() {
  const text = encodeURIComponent(WA_TEXT);
  const app = `whatsapp://send?phone=${WA_NUMBER}&text=${text}`;
  try {
    if (await Linking.canOpenURL(app)) {
      await Linking.openURL(app);
    } else {
      await Linking.openURL(`https://wa.me/${WA_NUMBER}?text=${text}`);
    }
  } catch (e) {}
}

const call = phone => Linking.openURL(`tel:${phone}`).catch(() => {});

function HelpButton({icon, label, wa, onPress}) {
  return (
    <PressScale to={0.94} onPress={onPress} accessibilityRole="button" style={styles.hb}>
      <View style={[styles.c, wa && styles.wa]}>
        <Icon name={icon} size={20} color={wa ? colors.positive : colors.ink} />
      </View>
      <Text style={styles.hl}>{label}</Text>
    </PressScale>
  );
}

export function HelpCard() {
  return (
    <GlassCard padding={18} inset>
      <Text variant="h2">{'Help & support'}</Text>
      <Text variant="caption" style={styles.sub}>
        We’re here to help. Choose how you’d like to connect.
      </Text>
      <View style={styles.row}>
        <HelpButton icon="whatsappFull" label={'WhatsApp\nus'} wa onPress={openWhatsApp} />
        <HelpButton icon="phone" label={'Support\nenquiries'} onPress={() => call(SUPPORT_PHONE)} />
        <HelpButton icon="bed" label={'Hospitality\n& stays'} onPress={() => call(STAYS_PHONE)} />
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  sub: {marginTop: 6},
  row: {flexDirection: 'row', marginTop: 18},
  hb: {flex: 1, alignItems: 'center', gap: 8},
  c: {width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245,245,247,0.08)', borderWidth: 1, borderColor: 'rgba(245,245,247,0.22)'},
  wa: {backgroundColor: 'rgba(126,214,165,0.1)', borderColor: 'rgba(126,214,165,0.3)'},
  hl: {fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14, color: colors.navText, textAlign: 'center'},
});

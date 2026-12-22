// `.inv`: the user's referral code with Share. Product decision (3 Dec 2026):
// the board's "earn a free night" reward and "2 of 5 joined" progress stay
// hidden until the backend sends them. There is no clipboard library in the
// app, so the code is selectable (long-press → Copy) and Share opens the
// system sheet, which also offers Copy.
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {GlassCard, Icon, PressScale, Text, colors, fonts, ls} from '@ui';

/** `title` replaces "Invite friends to Fracspace" (layout props.title). */
export function InviteCard({title, code, onShare}) {
  return (
    <GlassCard radius={22} padding={16} inset>
      <View style={styles.top}>
        <View style={styles.ic}>
          <Icon name="gift" size={20} color="#A7A7A7" />
        </View>
        <View style={styles.flex}>
          <Text style={styles.t}>{title || 'Invite friends to Fracspace'}</Text>
          <Text variant="caption" style={styles.s}>
            Share your code with friends who’d like to co-own
          </Text>
        </View>
      </View>
      <View style={styles.row}>
        <View style={styles.code}>
          <Text selectable style={styles.ct} numberOfLines={1}>
            {code}
          </Text>
          <Text style={styles.hint}>Hold to copy</Text>
        </View>
        <PressScale to={0.9} onPress={onShare} accessibilityRole="button" accessibilityLabel="Share invite" style={styles.share}>
          <Icon name="share" size={18} color={colors.onInk} />
        </PressScale>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  top: {flexDirection: 'row', alignItems: 'center', gap: 12},
  flex: {flex: 1, minWidth: 0},
  ic: {width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245,245,247,0.07)', borderWidth: 1, borderColor: 'rgba(245,245,247,0.08)'},
  t: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  s: {marginTop: 2},
  row: {flexDirection: 'row', gap: 8, marginTop: 14},
  code: {flex: 1, height: 44, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, backgroundColor: colors.bgRaised, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(245,245,247,0.22)'},
  ct: {flexShrink: 1, fontFamily: fonts.bold, fontSize: 13, letterSpacing: ls(0.06, 13), color: colors.ink},
  hint: {fontFamily: fonts.semibold, fontSize: 11, color: colors.label},
  share: {width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink},
});

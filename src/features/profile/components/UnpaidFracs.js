// In-app frac bookings that aren't paid yet (GET /fractions/bookings): a
// payment the bank is still checking, or a failed try while the fracs are
// still held. Purchase history only lists confirmed bookings, so without this
// an unpaid booking was gone once the guest left the result screen. Tapping
// one opens its result screen (Pay again / status).
import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Animated, {FadeInDown} from 'react-native-reanimated';
import {useNavigation} from '@react-navigation/native';
import {GlassCard, Icon, Text, colors, fonts} from '@ui';
import {holdLeftLabel, unpaidFracBookings} from '@features/book';
import {inr} from '@utils/money';

const fracs = n => (n != null ? `${n} frac${n === 1 ? '' : 's'}` : '');

export function UnpaidFracs({items}) {
  const nav = useNavigation();
  const [now, setNow] = useState(Date.now());
  const shown = unpaidFracBookings(items, now);
  const ticking = shown.some(b => b.next === 'failed');
  useEffect(() => {
    if (!ticking) {
      return undefined;
    }
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ticking]);

  if (!shown.length) {
    return null;
  }
  return (
    <Animated.View entering={FadeInDown.duration(500)} style={styles.wrap}>
      <Text style={styles.cap}>PAYMENT NOT FINISHED</Text>
      {shown.map(b => {
        const pending = b.next === 'pending';
        const left = pending ? '' : holdLeftLabel(b.holdExpiresAt, now);
        return (
          <Pressable
            key={b.id}
            accessibilityRole="button"
            onPress={() => nav.navigate('PaymentSummary', {inApp: true, booking: b, next: b.next})}
            style={({pressed}) => pressed && styles.pressed}>
            <GlassCard inset style={styles.card}>
              <View style={styles.flex}>
                <Text style={styles.name} numberOfLines={1}>
                  {b.propertyName || 'Frac booking'}
                </Text>
                <Text variant="caption" numberOfLines={1}>
                  {[fracs(b.fracCount), b.quote?.payable != null ? inr(b.quote.payable) : '', b.test ? 'Test (₹1)' : ''].filter(Boolean).join(' · ')}
                </Text>
                <View style={[styles.pill, pending ? styles.pillWait : styles.pillDue]}>
                  <Text style={[styles.pillText, pending ? styles.waitText : styles.dueText]}>
                    {pending ? 'Checking payment' : `Fracs held for ${left}`}
                  </Text>
                </View>
              </View>
              <View style={styles.go}>
                <Text style={styles.goText}>{pending ? 'View' : 'Pay now'}</Text>
                <Icon name="chevronRight" size={16} color={colors.goldDeep} />
              </View>
            </GlassCard>
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {gap: 10, marginTop: 16},
  cap: {fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 1.4, color: '#8E887F'},
  card: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16},
  flex: {flex: 1, minWidth: 0},
  name: {fontFamily: fonts.bold, fontSize: 14.5, color: colors.white, marginBottom: 2},
  pill: {alignSelf: 'flex-start', height: 22, paddingHorizontal: 9, borderRadius: 999, justifyContent: 'center', marginTop: 8},
  pillDue: {backgroundColor: 'rgba(255,120,110,0.12)'},
  pillWait: {backgroundColor: 'rgba(242,184,92,0.12)'},
  pillText: {fontFamily: fonts.bold, fontSize: 10.5},
  dueText: {color: colors.negative},
  waitText: {color: colors.goldDeep},
  go: {flexDirection: 'row', alignItems: 'center', gap: 2},
  goText: {fontFamily: fonts.bold, fontSize: 13, color: colors.goldDeep},
  pressed: {opacity: 0.7},
});

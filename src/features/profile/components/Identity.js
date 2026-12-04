// `.pid`: avatar · "Welcome back" · name · phone · Verified · edit button.
// The avatar changes the photo; the pencil opens or closes the edit form.
import React from 'react';
import {Image, StyleSheet, View} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Path} from 'react-native-svg';
import {Icon, PressScale, Text, colors, fonts, ls} from '@ui';
import {initialsOf} from '../logic';

export function Identity({name, phone, photo, verified, busy, editing, onPhoto, onEdit}) {
  return (
    <View style={styles.pid}>
      <PressScale to={0.94} onPress={onPhoto} accessibilityRole="button" accessibilityLabel="Change profile photo" style={styles.av}>
        <LinearGradient colors={['#3A458F', '#1A2152', '#10163F']} locations={[0, 0.55, 1]} start={{x: 0, y: 0}} end={{x: 1, y: 1}} style={StyleSheet.absoluteFill} />
        {photo ? <Image source={{uri: photo}} style={StyleSheet.absoluteFill} /> : <Text style={styles.ini}>{initialsOf(name)}</Text>}
        {busy ? <View style={styles.busy} /> : null}
      </PressScale>
      <View style={styles.flex}>
        <Text style={styles.k}>Welcome back</Text>
        <Text style={styles.n} numberOfLines={1}>
          {name || ' '}
        </Text>
        <View style={styles.p}>
          {phone ? <Text style={styles.pt}>{phone}</Text> : null}
          {phone && verified ? <View style={styles.dot} /> : null}
          {verified ? (
            <View style={styles.ver}>
              <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                <Path d="m5 12 5 5 9-10" stroke={colors.positiveBright} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
              <Text style={styles.vt}>Verified</Text>
            </View>
          ) : null}
        </View>
      </View>
      <PressScale to={0.88} onPress={onEdit} accessibilityRole="button" accessibilityLabel={editing ? 'Close editing' : 'Edit profile'} style={styles.e}>
        <Icon name={editing ? 'close' : 'edit'} size={editing ? 14 : 17} color={colors.ink} />
      </PressScale>
    </View>
  );
}

const styles = StyleSheet.create({
  pid: {flexDirection: 'row', alignItems: 'center', gap: 16, paddingTop: 26, paddingHorizontal: 20, paddingBottom: 4},
  flex: {flex: 1, minWidth: 0},
  av: {width: 64, height: 64, borderRadius: 32, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)'},
  ini: {fontFamily: fonts.extrabold, fontSize: 22, color: colors.white, letterSpacing: ls(0.02, 22), includeFontPadding: false},
  busy: {...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)'},
  k: {fontFamily: fonts.bold, fontSize: 11, letterSpacing: ls(0.14, 11), textTransform: 'uppercase', color: '#8E8E93'},
  n: {marginTop: 4, fontFamily: fonts.extrabold, fontSize: 22, lineHeight: 28, letterSpacing: ls(-0.02, 22), color: colors.white, textTransform: 'capitalize', includeFontPadding: false},
  p: {flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5, flexWrap: 'wrap'},
  pt: {fontFamily: fonts.regular, fontSize: 13, color: colors.label},
  dot: {width: 3, height: 3, borderRadius: 2, backgroundColor: '#55555D'},
  ver: {flexDirection: 'row', alignItems: 'center', gap: 4},
  vt: {fontFamily: fonts.bold, fontSize: 13, color: colors.positiveBright},
  e: {width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.whiteA(0.05)},
});

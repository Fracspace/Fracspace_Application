// `.kyhero`: the PAN card and Aadhaar card floating side by side. Each gets a
// green tick once its step is done; masked numbers come from /kyc/me.
import React from 'react';
import {StyleSheet, View} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';
import {Icon, Text, colors, fonts, ls, useLoop} from '@ui';
import {K} from './parts';

function Tick({on}) {
  return on ? (
    <View style={st.tick}>
      <Icon name="check" size={13} color="#0A2A18" />
    </View>
  ) : null;
}

/** `pan` / `aadhaar`: {done, shown}; `aadhaar` is null for customers without that step (NRIs). */
export function KycHero({pan, aadhaar}) {
  const t = useLoop(2250, {alternate: true});
  const floatA = useAnimatedStyle(() => ({transform: [{rotate: '-10deg'}, {translateY: -6 * t.value}]}));
  const floatB = useAnimatedStyle(() => ({transform: [{rotate: '8deg'}, {translateY: -6 * (1 - t.value)}]}));
  return (
    <View style={st.hero} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[st.pcard, !aadhaar && st.pcardSolo, pan.done && st.okRing, floatA]}>
        <LinearGradient colors={['#1F2B5E', '#0F1640', '#0A0F2A']} start={{x: 0, y: 0}} end={{x: 1, y: 1}} style={[StyleSheet.absoluteFill, st.r16]} />
        <View style={st.prow}>
          <Text style={st.dept}>INCOME TAX DEPT</Text>
          <Text style={st.govt}>GOVT. OF INDIA</Text>
        </View>
        <View style={st.pmid}>
          <View style={st.pav}>
            <Icon name="user" size={18} color="rgba(245,245,247,0.8)" />
          </View>
          <View style={st.flex}>
            <Text style={st.panW}>PAN</Text>
            <View style={[st.ln, st.ln80]} />
            <View style={[st.ln, st.ln55]} />
          </View>
        </View>
        <Text style={st.mono}>{pan.shown}</Text>
        <Tick on={pan.done} />
      </Animated.View>
      {aadhaar ? (
        <Animated.View style={[st.acard, aadhaar.done && st.okRing, floatB]}>
          <View style={st.sun} />
          <Text style={st.aad}>AADHAAR</Text>
          <Text style={st.aadNo}>{aadhaar.shown}</Text>
          <Tick on={aadhaar.done} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  flex: {flex: 1},
  r16: {borderRadius: 16},
  hero: {height: 190, marginTop: 10, marginBottom: 6, alignItems: 'center'},
  pcard: {
    position: 'absolute',
    top: 30,
    left: '50%',
    marginLeft: -160,
    width: 172,
    height: 110,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(245,245,247,0.3)',
    backgroundColor: '#0F1640',
    zIndex: 1,
    elevation: 8,
  },
  pcardSolo: {marginLeft: -86},
  acard: {
    position: 'absolute',
    top: 62,
    left: '50%',
    marginLeft: 24,
    width: 132,
    height: 96,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F6ECDB',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    zIndex: 2,
    elevation: 10,
  },
  okRing: {borderWidth: 2, borderColor: 'rgba(110,231,160,0.6)'},
  prow: {flexDirection: 'row', justifyContent: 'space-between'},
  dept: {fontFamily: fonts.extrabold, fontSize: 6.5, letterSpacing: ls(0.14, 6.5), color: 'rgba(245,245,247,0.8)'},
  govt: {fontFamily: fonts.regular, fontSize: 6.5, color: 'rgba(255,255,255,0.5)'},
  pmid: {flexDirection: 'row', gap: 10, marginTop: 10, alignItems: 'center'},
  pav: {width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245,245,247,0.12)'},
  panW: {fontFamily: fonts.bold, fontSize: 15, letterSpacing: 1.5, color: colors.white},
  ln: {height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)', marginTop: 5},
  ln80: {width: '80%'},
  ln55: {width: '55%'},
  mono: {fontFamily: fonts.semibold, fontSize: 9, letterSpacing: ls(0.18, 9), color: colors.ink, marginTop: 8},
  sun: {width: 26, height: 13, borderTopLeftRadius: 13, borderTopRightRadius: 13, borderWidth: 2, borderBottomWidth: 0, borderColor: '#E2572B'},
  aad: {fontFamily: fonts.bold, fontSize: 10, letterSpacing: ls(0.2, 10), color: '#B5352B', marginTop: 2},
  aadNo: {fontFamily: fonts.semibold, fontSize: 7, letterSpacing: ls(0.12, 7), color: '#6E5A4A', marginTop: 3},
  tick: {
    position: 'absolute',
    top: -10,
    right: -10,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: K.ok,
    borderWidth: 2,
    borderColor: colors.bg,
  },
});

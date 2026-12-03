// `postcards`: the founder's travel postcards (HomeV3B `.pcw`): a photo strip
// that cross-fades to the picked postcard, and a numbered list whose open row
// shows the line, byline and "Read story". Data: the bundled postcards
// (features/postcard). Props: variant list | featured, limit (1–5).
import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Animated, {FadeIn, LinearTransition, useAnimatedStyle} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import {useNavigation} from '@react-navigation/native';
import {E, PressScale, Reveal, Text, colors, fonts, ls, spacing, useToggle} from '@ui';
import {POSTCARDS} from '@features/postcard';
import {ComingSoon} from '../components/ComingSoon';
import {postcardItems} from '../logic';

function Photo({uri, on}) {
  const t = useToggle(on, {duration: 700, easing: E.ease});
  const z = useToggle(on, {duration: 1400, easing: E.out});
  const a = useAnimatedStyle(() => ({opacity: t.value, transform: [{scale: 1.08 - 0.08 * z.value}]}));
  return <Animated.Image source={{uri}} style={[StyleSheet.absoluteFill, a]} resizeMode="cover" />;
}

function Row({item, on, onPick, onRead}) {
  return (
    <Animated.View layout={LinearTransition.duration(450)}>
      <Pressable onPress={onPick} style={styles.row} accessibilityRole="button" accessibilityState={{expanded: on}}>
        <Text style={[styles.no, on && styles.noOn]}>{item.no}</Text>
        <View style={styles.flex}>
          <Text style={[styles.name, on && styles.nameOn]} numberOfLines={1}>
            {item.name}
          </Text>
          {on ? (
            <Animated.View entering={FadeIn.duration(400)} style={styles.more}>
              {item.sub ? (
                <Text style={styles.sub} numberOfLines={1}>
                  {item.sub}
                </Text>
              ) : null}
              {item.by ? <Text style={styles.by}>{item.by}</Text> : null}
              <PressScale to={0.95} onPress={onRead} accessibilityRole="button" hitSlop={8} style={styles.readBtn}>
                <Text style={styles.read}>Read story →</Text>
              </PressScale>
            </Animated.View>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function PostcardsSection({props, state, onTap}) {
  const nav = useNavigation();
  const [pick, setPick] = useState(0);
  if (state === 'coming_soon') {
    return <ComingSoon title="Postcards" />;
  }
  const featured = props.variant === 'featured';
  const items = postcardItems(POSTCARDS, featured ? 1 : props.limit);
  if (!items.length) {
    return null;
  }
  const cur = Math.min(pick, items.length - 1);
  const read = it => {
    onTap?.(`postcard:${it.id}`);
    nav.navigate('Postcard', {id: it.id});
  };
  return (
    <Reveal style={styles.pad}>
      <View style={styles.card}>
        <LinearGradient colors={['#1E1E22', '#18181B']} style={StyleSheet.absoluteFill} />
        <View style={[styles.img, featured && styles.imgBig]}>
          {items.map((it, k) => (it.image ? <Photo key={it.id} uri={it.image} on={k === cur} /> : null))}
          <LinearGradient colors={[colors.bgA(0.5), colors.bgA(0), '#19191C']} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />
          <View style={styles.head}>
            <Text style={styles.headTitle}>
              Post<Text style={[styles.headTitle, {color: colors.ink}]}>cards</Text>
            </Text>
            <Text style={styles.headTag}>DESTINATIONS</Text>
          </View>
        </View>
        <View style={styles.list}>
          {items.map((it, k) => (
            <Row key={it.id} item={it} on={k === cur} onPick={() => setPick(k)} onRead={() => read(it)} />
          ))}
        </View>
      </View>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  pad: {paddingHorizontal: spacing.gutter},
  card: {borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)'},
  img: {height: 120, overflow: 'hidden'},
  imgBig: {height: 200},
  head: {position: 'absolute', left: 18, right: 18, top: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  headTitle: {fontFamily: fonts.extrabold, fontSize: 20, color: colors.white},
  headTag: {fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: ls(0.16, 10), color: colors.ink},
  list: {paddingHorizontal: 18, paddingBottom: 12},
  row: {flexDirection: 'row', gap: 12, paddingVertical: 4, alignItems: 'flex-start'},
  flex: {flex: 1, minWidth: 0},
  no: {width: 16, marginTop: 9, fontFamily: fonts.extrabold, fontSize: 10, color: '#6B6B70'},
  noOn: {color: colors.ink},
  name: {fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 26, letterSpacing: ls(-0.02, 20), color: '#4A4640', includeFontPadding: false},
  nameOn: {fontSize: 24, lineHeight: 30, color: colors.white},
  more: {paddingBottom: 4},
  sub: {marginTop: 2, fontFamily: fonts.bold, fontSize: 14, color: colors.ink},
  by: {marginTop: 4, fontFamily: fonts.regular, fontSize: 11.5, color: colors.label},
  readBtn: {alignSelf: 'flex-start', marginTop: 6},
  read: {fontFamily: fonts.bold, fontSize: 12.5, color: colors.white},
});

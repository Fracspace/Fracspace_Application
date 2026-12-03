// `stays`: "Stay with us" (HomeV3B `.sx`): stay tiles side by side; the open
// one widens to show where it is, the nightly rate and "Book stay".
// Data: GET /stays/home (Special Section stays). Props: title, limit (1–5).
import React, {useState} from 'react';
import {Image, Pressable, StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import {useNavigation} from '@react-navigation/native';
import {E, PressScale, Reveal, Text, colors, fonts, ls, spacing, useToggle} from '@ui';
import {SectionHead} from '../components/SectionHead';
import {ComingSoon} from '../components/ComingSoon';
import {useOnce} from '../hooks';
import {fetchStaysHome} from '../api';
import {staysOf} from '../logic';

const OPEN_FLEX = 4.2;

function Tile({stay, on, onPick, onBook}) {
  const t = useToggle(on, {duration: 600, easing: E.out});
  const info = useToggle(on, {duration: 500, easing: E.out, delay: 150}, {duration: 200, easing: E.out});
  const grow = useAnimatedStyle(() => ({flex: 1 + (OPEN_FLEX - 1) * t.value}));
  const label = useAnimatedStyle(() => ({opacity: 1 - t.value}));
  const body = useAnimatedStyle(() => ({opacity: info.value, transform: [{translateY: 10 * (1 - info.value)}]}));
  return (
    <Animated.View style={[styles.tile, grow]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onPick} accessibilityRole="button" accessibilityLabel={stay.name} accessibilityState={{expanded: on}}>
        <Image source={{uri: stay.image}} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <LinearGradient colors={[colors.bgA(0.1), colors.bgA(0.85)]} style={StyleSheet.absoluteFill} />
      </Pressable>
      <Animated.View style={[styles.vertical, label]} pointerEvents="none">
        <Text style={styles.verticalText} numberOfLines={1}>
          {stay.short}
        </Text>
      </Animated.View>
      <Animated.View style={[styles.info, body]} pointerEvents={on ? 'box-none' : 'none'}>
        {stay.loc ? (
          <Text style={styles.loc} numberOfLines={1}>
            {stay.loc}
          </Text>
        ) : null}
        <Text style={styles.name} numberOfLines={1}>
          {stay.name}
        </Text>
        {stay.price ? (
          <Text style={styles.price}>
            From {stay.price} <Text style={styles.per}>/ night</Text>
          </Text>
        ) : null}
        <PressScale to={0.95} onPress={onBook} accessibilityRole="button" style={styles.book}>
          <Text style={styles.bookText}>Book stay →</Text>
        </PressScale>
      </Animated.View>
    </Animated.View>
  );
}

export function StaysSection({props, state, onTap}) {
  const nav = useNavigation();
  const {data} = useOnce(fetchStaysHome);
  const [open, setOpen] = useState(0);
  const title = props.title || 'Stay with us';
  if (state === 'coming_soon') {
    return <ComingSoon title={title} />;
  }
  const stays = staysOf(data, props.limit);
  if (!stays.length) {
    return null;
  }
  const all = () => {
    onTap?.('stays');
    // `at` makes each tap a new navigation; React Navigation 7 ignores a
    // navigate to the screen the Stays tab already shows with the same params.
    nav.navigate('SpecialSectionStack', {screen: 'Stays', params: {at: Date.now()}, initial: false});
  };
  const book = s => {
    onTap?.(`stay:${s.id}`);
    nav.navigate('SpecialSectionStack', {screen: 'StayDetail', params: {stayId: s.id}, initial: false});
  };
  return (
    <View>
      <SectionHead title={title} sub="Tap a stay to peek inside" action="All stays" onAction={all} />
      <Reveal style={styles.row}>
        {stays.map((s, k) => (
          <Tile key={s.id} stay={s} on={k === Math.min(open, stays.length - 1)} onPick={() => setOpen(k)} onBook={() => book(s)} />
        ))}
      </Reveal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: 8, height: 300, paddingHorizontal: spacing.gutter},
  tile: {minWidth: 0, borderRadius: 24, overflow: 'hidden', backgroundColor: colors.glassMid},
  vertical: {position: 'absolute', left: '50%', bottom: 18 + 120 - 10, width: 240, height: 20, marginLeft: -120, transform: [{rotate: '-90deg'}]},
  verticalText: {fontFamily: fonts.bold, fontSize: 13, letterSpacing: ls(0.04, 13), color: colors.white, includeFontPadding: false},
  info: {position: 'absolute', left: 16, right: 16, bottom: 16, gap: 3},
  loc: {fontFamily: fonts.regular, fontSize: 11, color: '#D4D4D8'},
  name: {fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 24, color: colors.white, includeFontPadding: false},
  price: {fontFamily: fonts.bold, fontSize: 12.5, color: colors.ink},
  per: {fontFamily: fonts.bold, fontSize: 12.5, color: 'rgba(245,245,247,0.7)'},
  book: {alignSelf: 'flex-start', marginTop: 8, height: 36, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center', backgroundColor: colors.ink},
  bookText: {fontFamily: fonts.extrabold, fontSize: 12, color: colors.onInk, includeFontPadding: false},
});

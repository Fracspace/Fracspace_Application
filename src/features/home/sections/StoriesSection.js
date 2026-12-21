// `stories`: co-owner video stories (HomeV3B "Investor stories" `.sav` + `.stv`).
// Pick a face, tap play to watch inline. The videos are the old Home's
// testimonials until GET /app/stories is published; quote / place / length
// show when the backend sends them.
// Props: limit (1–6), title.
import React, {useEffect, useState} from 'react';
import {Image, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import Animated, {FadeIn} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import Video from 'react-native-video';
import Svg, {Path} from 'react-native-svg';
import {Reveal, Text, ViewportGate, colors, fonts, spacing, useGateOn} from '@ui';
import {SectionHead} from '../components/SectionHead';
import {ComingSoon} from '../components/ComingSoon';
import {useStories} from '../stores';
import {clampInt} from '../logic';

function Avatar({story, on, onPress}) {
  return (
    <Pressable onPress={onPress} style={styles.sa} accessibilityRole="button" accessibilityState={{selected: on}} accessibilityLabel={story.name}>
      <View style={[styles.ring, on && styles.ringOn]}>
        {on ? <LinearGradient colors={[colors.ink, colors.label]} start={{x: 0, y: 0}} end={{x: 1, y: 1}} style={[StyleSheet.absoluteFill, styles.round]} /> : null}
        <Image source={{uri: story.image}} style={styles.face} />
      </View>
      <Text style={[styles.first, on && styles.firstOn]} numberOfLines={1}>
        {story.short}
      </Text>
    </Pressable>
  );
}

/** The big card: poster + play; plays inline, stops when Home or the card goes out of view. */
function Player({story}) {
  const [playing, setPlaying] = useState(false);
  const visible = useGateOn();
  useEffect(() => {
    if (!visible) {
      setPlaying(false);
    }
  }, [visible]);
  return (
    <Animated.View key={story.id} entering={FadeIn.duration(500)} style={styles.stv}>
      {playing ? (
        <Video
          source={{uri: story.video}}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          controls
          paused={!playing}
          onEnd={() => setPlaying(false)}
          onError={() => setPlaying(false)}
        />
      ) : (
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setPlaying(true)} accessibilityRole="button" accessibilityLabel={`Play ${story.name}'s story`}>
          <Image source={{uri: story.image}} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <LinearGradient colors={[colors.bgA(0.2), colors.bgA(0.85)]} style={StyleSheet.absoluteFill} />
          <View style={styles.play}>
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Path d="M8 5v14l11-7Z" fill="#fff" />
            </Svg>
          </View>
          <View style={styles.cap}>
            {story.quote ? <Text style={styles.quote}>“{story.quote}”</Text> : null}
            <Text style={styles.who}>
              <Text style={styles.whoName}>{story.name}</Text>
              {story.place ? ` · ${story.place}` : ''}
              {story.duration ? ` · ${story.duration}` : ''}
            </Text>
          </View>
        </Pressable>
      )}
    </Animated.View>
  );
}

export function StoriesSection({props, state}) {
  const [pick, setPick] = useState(0);
  const all = useStories();
  const title = props.title || 'Investor';
  if (state === 'coming_soon') {
    return <ComingSoon title={`${title} stories`} />;
  }
  const stories = all.slice(0, clampInt(props.limit, 1, 6, 3));
  if (!stories.length) {
    return null;
  }
  const cur = stories[Math.min(pick, stories.length - 1)];
  return (
    <View>
      <SectionHead title={title} accent="stories" />
      <Reveal style={styles.pad}>
        {/* Up to 6 faces: the row scrolls sideways, edge to edge, when they don't fit. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.savScroll}
          contentContainerStyle={styles.sav}>
          {stories.map((s, k) => (
            <Avatar key={s.id} story={s} on={s.id === cur.id} onPress={() => setPick(k)} />
          ))}
        </ScrollView>
        <ViewportGate>
          <Player key={cur.id} story={cur} />
        </ViewportGate>
      </Reveal>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: {paddingHorizontal: spacing.gutter},
  savScroll: {marginHorizontal: -spacing.gutter, marginBottom: 14},
  // paddingVertical leaves room for the picked ring's 1.06 scale.
  sav: {flexDirection: 'row', gap: 16, paddingHorizontal: spacing.gutter, paddingVertical: 3},
  sa: {alignItems: 'center', gap: 6, maxWidth: 96},
  ring: {width: 62, height: 62, borderRadius: 31, padding: 3, backgroundColor: 'rgba(255,255,255,0.12)'},
  ringOn: {transform: [{scale: 1.06}]},
  round: {borderRadius: 31},
  face: {width: '100%', height: '100%', borderRadius: 28, borderWidth: 2, borderColor: colors.bg},
  first: {fontFamily: fonts.semibold, fontSize: 11.5, color: '#8E8E93'},
  firstOn: {fontFamily: fonts.extrabold, color: colors.white},
  stv: {height: 250, borderRadius: 24, overflow: 'hidden', backgroundColor: colors.glassMid},
  play: {
    position: 'absolute',
    left: '50%',
    top: '42%',
    width: 52,
    height: 52,
    marginLeft: -26,
    marginTop: -26,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.7)',
    backgroundColor: 'rgba(17,17,19,0.25)',
  },
  cap: {position: 'absolute', left: 16, right: 16, bottom: 16, gap: 6},
  quote: {fontFamily: fonts.bold, fontSize: 18, lineHeight: 23, color: colors.white},
  who: {fontFamily: fonts.regular, fontSize: 12, color: colors.navText},
  whoName: {fontFamily: fonts.bold, fontSize: 12, color: colors.white},
});

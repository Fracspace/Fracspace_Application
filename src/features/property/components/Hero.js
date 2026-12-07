// `.phero`: the sticky photo at the top of property detail. Swipe through the
// photos (tap one for the full-screen viewer), Ken Burns zoom on open, a dim
// that deepens as the sheet scrolls over it, and the video when there is one.
import React, {useEffect, useRef, useState} from 'react';
import {FlatList, Image, Pressable, StyleSheet, View, useWindowDimensions} from 'react-native';
import Animated, {Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, Extrapolation} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import Video from 'react-native-video';
import Svg, {Path} from 'react-native-svg';
import {useIsFocused} from '@react-navigation/native';
import {videoSource} from '@legacy/index';
import {Icon, PressScale, Text, colors, fonts, radii} from '@ui';

export const HERO_H = 500;
const KB = Easing.bezierFn(0, 0, 0.58, 1); // ease-out, 10 s

function PlayIcon({color = colors.white}) {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24">
      <Path d="M7 4.5v15l13-7.5Z" fill={color} />
    </Svg>
  );
}

function GlassChip({children, onPress, label}) {
  const body = <View style={styles.chip}>{children}</View>;
  return onPress ? (
    <PressScale to={0.92} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      {body}
    </PressScale>
  ) : (
    body
  );
}

/**
 * `scrollY` is the page's scroll offset: the hero moves down with it so it
 * looks pinned while the sheet slides over (CSS `position: sticky`).
 * `swipe` false stops the photo paging (Home's peek card swipes between properties instead).
 * `clear`: no black backdrop while the photo loads (Home's peek has the same photo drawn underneath).
 */
export function Hero({images, video, city, scrollY, onOpenPhoto, swipe = true, clear = false}) {
  const {width} = useWindowDimensions();
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const [index, setIndex] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const kb = useSharedValue(reduced ? 1 : 0);
  const list = useRef(null);

  useEffect(() => {
    if (!reduced) {
      kb.value = withTiming(1, {duration: 10000, easing: KB});
    }
  }, [kb, reduced]);

  const pin = useAnimatedStyle(() => {
    const y = scrollY.value;
    return {
      transform: [{translateY: Math.max(0, y)}, {scale: y < 0 ? 1 - y / HERO_H : 1}],
    };
  });
  const zoom = useAnimatedStyle(() => ({transform: [{scale: 1.12 - 0.12 * kb.value}]}));
  const dim = useAnimatedStyle(() => ({opacity: interpolate(scrollY.value, [0, 420], [0, 0.75], Extrapolation.CLAMP)}));
  const chips = useAnimatedStyle(() => ({opacity: interpolate(scrollY.value, [0, 200], [1, 0], Extrapolation.CLAMP)}));

  const photos = images.length ? images : [null];

  return (
    <Animated.View style={[styles.hero, clear && styles.clear, pin]}>
      {showVideo && video && focused ? (
        <Video source={videoSource(video)} style={StyleSheet.absoluteFill} resizeMode="cover" paused={false} muted repeat />
      ) : (
        <Animated.View style={[StyleSheet.absoluteFill, zoom]}>
          <FlatList
            ref={list}
            data={photos}
            horizontal
            pagingEnabled
            scrollEnabled={swipe}
            bounces={false}
            showsHorizontalScrollIndicator={false}
            keyExtractor={(u, i) => `${i}:${u}`}
            initialNumToRender={2}
            windowSize={3}
            onMomentumScrollEnd={e => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            getItemLayout={(_, i) => ({length: width, offset: width * i, index: i})}
            renderItem={({item, index: i}) => (
              <Pressable
                onPress={() => item && onOpenPhoto(i)}
                accessibilityRole="imagebutton"
                accessibilityLabel={`Photo ${i + 1} of ${photos.length}`}
                style={{width, height: HERO_H}}>
                {item ? <Image source={{uri: item}} style={styles.img} resizeMode="cover" resizeMethod="resize" /> : <View style={[styles.img, styles.noImg]} />}
              </Pressable>
            )}
          />
        </Animated.View>
      )}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(17,17,19,0.5)', 'rgba(17,17,19,0)', 'rgba(17,17,19,0)', 'rgba(17,17,19,0.7)']}
        locations={[0, 0.22, 0.6, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dim, dim]} />
      <Animated.View style={[styles.chips, chips]} pointerEvents="box-none">
        {city ? (
          <GlassChip>
            <Icon name="pin" size={12} color={colors.white} strokeWidth={2.2} />
            <Text style={styles.chipText} numberOfLines={1}>
              {city}
            </Text>
          </GlassChip>
        ) : (
          <View />
        )}
        <View style={styles.right}>
          {video ? (
            <GlassChip onPress={() => setShowVideo(v => !v)} label={showVideo ? 'Show photos' : 'Play video'}>
              {showVideo ? null : <PlayIcon />}
              <Text style={styles.chipText}>{showVideo ? 'Photos' : 'Video'}</Text>
            </GlassChip>
          ) : null}
          {!showVideo && images.length > 1 ? (
            <GlassChip>
              <Text style={styles.chipText}>
                {index + 1} / {images.length}
              </Text>
            </GlassChip>
          ) : null}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hero: {height: HERO_H, overflow: 'hidden', backgroundColor: '#000'},
  clear: {backgroundColor: 'transparent'},
  img: {width: '100%', height: '100%'},
  noImg: {backgroundColor: colors.bgRaised},
  dim: {backgroundColor: colors.bg},
  chips: {position: 'absolute', left: 16, right: 16, bottom: 62, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  right: {flexDirection: 'row', gap: 8},
  chip: {
    height: 28,
    maxWidth: 220,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    borderRadius: radii.pill,
    backgroundColor: colors.pillGlass,
    borderWidth: 1,
    borderColor: colors.whiteA(0.18),
  },
  chipText: {fontFamily: fonts.semibold, fontSize: 11, color: colors.white, includeFontPadding: false},
});

// One announcement slide's media, full-bleed (spec "Media types"). The app
// owns the frame; the slide only says what to play. Anything that fails, or
// that Reduce Motion rules out, shows the slide's fallbackImage instead.
import React, {useEffect, useState} from 'react';
import {Image, StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle, useReducedMotion, useSharedValue, withTiming} from 'react-native-reanimated';
import Video from 'react-native-video';
import LottieView from 'lottie-react-native';
import {E} from '@ui';
import {MansionScene} from './scenes/MansionScene';
import {PassportScene} from './scenes/PassportScene';

const SCENES = {mansion: MansionScene, passport: PassportScene};

/** `motion` preset for still images; restarts each time the slide shows. */
function MovingImage({uri, motion, active, durationMs, onError}) {
  const reduced = useReducedMotion();
  const p = useSharedValue(1);
  useEffect(() => {
    if (!active || reduced || motion === 'none' || motion === 'fade-up') {
      p.value = 1;
      return;
    }
    p.value = 0;
    p.value = withTiming(1, {duration: motion === 'ken-burns' ? Math.max(6000, durationMs) : durationMs, easing: E.out});
  }, [active, reduced, motion, durationMs, p]);
  const a = useAnimatedStyle(() => {
    const q = p.value;
    if (motion === 'ken-burns') {
      return {transform: [{scale: 1.1 - 0.1 * q}, {translateX: 10 * (1 - q)}]};
    }
    if (motion === 'zoom-out') {
      return {transform: [{scale: 1.15 - 0.15 * q}]};
    }
    if (motion === 'parallax') {
      return {transform: [{translateY: 18 * (1 - q)}, {scale: 1.06}]};
    }
    return {transform: [{scale: 1}]};
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, a]}>
      <Image source={{uri}} style={styles.fill} resizeMode="cover" onError={onError} />
    </Animated.View>
  );
}

/**
 * `media` is a cleaned media object (sdui/cleanAnnouncements). `onFail(reason)`
 * reports announcement_media_fail; the fallback then shows.
 */
export function SlideMedia({media, motion, active, durationMs, onFail}) {
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const fail = reason => {
    setFailed(true);
    onFail?.(reason);
  };
  const fallback = media.fallbackImage;
  const Scene = media.type === 'scene' ? SCENES[media.name] : null;

  // Reduce Motion: stills instead of Lottie, video and scenes (when there is one).
  const still = reduced && fallback && media.type !== 'image';
  if (failed || still || (media.type === 'scene' && !Scene && fallback)) {
    return fallback ? <MovingImage uri={fallback} motion="none" active={active} durationMs={durationMs} /> : <View style={styles.blank} />;
  }

  switch (media.type) {
    case 'image':
      return <MovingImage uri={media.url} motion={motion} active={active} durationMs={durationMs} onError={() => fail('image_error')} />;
    case 'video':
      return (
        <View style={StyleSheet.absoluteFill}>
          <Video
            source={{uri: media.url}}
            style={styles.fill}
            resizeMode="cover"
            repeat={media.loop}
            muted
            paused={!active}
            disableFocus
            playInBackground={false}
            onReadyForDisplay={() => setReady(true)}
            onError={() => fail('video_error')}
          />
          {!ready && media.poster ? <Image source={{uri: media.poster}} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
        </View>
      );
    case 'lottie':
      return (
        <View style={StyleSheet.absoluteFill}>
          {!ready && fallback ? <Image source={{uri: fallback}} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
          <LottieView
            source={{uri: media.url}}
            style={styles.fill}
            resizeMode="cover"
            autoPlay
            loop={media.loop}
            onAnimationLoaded={() => setReady(true)}
            onAnimationFailure={() => fail('lottie_error')}
          />
        </View>
      );
    case 'scene':
      return Scene ? <Scene active={active} /> : <View style={styles.blank} />;
    default:
      return <View style={styles.blank} />;
  }
}

const styles = StyleSheet.create({
  fill: {width: '100%', height: '100%'},
  blank: {...StyleSheet.absoluteFillObject, backgroundColor: '#151C44'},
});

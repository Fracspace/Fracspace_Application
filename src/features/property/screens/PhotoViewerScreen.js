// Full-screen photo viewer for property detail (new route `PhotoViewer`,
// params {images, index, title}). Opens on the tapped photo; swipe left/right
// for the next one, or tap a thumbnail. Tap the photo to hide/show the chrome.
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {FlatList, Image, Pressable, StatusBar, StyleSheet, View, useWindowDimensions} from 'react-native';
import Animated, {useAnimatedStyle, withTiming} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation, useRoute} from '@react-navigation/native';
import {IconButton, Icon, PressScale, Text, colors, fonts, radii} from '@ui';

const THUMB = 56;
const THUMB_GAP = 8;

export function PhotoViewerScreen() {
  const nav = useNavigation();
  const {params = {}} = useRoute();
  const {width, height} = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const images = Array.isArray(params.images) ? params.images.filter(Boolean) : [];
  const start = Math.min(Math.max(0, Number(params.index) || 0), Math.max(0, images.length - 1));
  const [index, setIndex] = useState(start);
  const [chrome, setChrome] = useState(true);
  const pager = useRef(null);
  const strip = useRef(null);

  const fade = useAnimatedStyle(() => ({opacity: withTiming(chrome ? 1 : 0, {duration: 200})}), [chrome]);

  // Keep the active thumbnail centred (first time without animation, once the strip is laid out).
  const [stripReady, setStripReady] = useState(false);
  const firstCentre = useRef(true);
  useEffect(() => {
    if (images.length > 1 && stripReady) {
      strip.current?.scrollToIndex({index, viewPosition: 0.5, animated: !firstCentre.current});
      firstCentre.current = false;
    }
  }, [index, images.length, stripReady]);

  const jump = useCallback(i => {
    setIndex(i);
    pager.current?.scrollToIndex({index: i, animated: true});
  }, []);

  const renderPhoto = useCallback(
    ({item}) => (
      <Pressable onPress={() => setChrome(c => !c)} style={{width, height}} accessibilityRole="image" accessibilityLabel="Property photo">
        <Image source={{uri: item}} style={styles.photo} resizeMode="contain" />
      </Pressable>
    ),
    [width, height],
  );

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />
      <FlatList
        ref={pager}
        data={images}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(u, i) => `${i}:${u}`}
        initialScrollIndex={start}
        getItemLayout={(_, i) => ({length: width, offset: width * i, index: i})}
        initialNumToRender={1}
        windowSize={3}
        onMomentumScrollEnd={e => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={renderPhoto}
      />

      <Animated.View style={[styles.top, {paddingTop: insets.top + 12}, fade]} pointerEvents={chrome ? 'box-none' : 'none'}>
        <IconButton overPhoto accessibilityLabel="Close photos" onPress={() => nav.goBack()}>
          <Icon name="close" size={16} color={colors.white} />
        </IconButton>
        {params.title ? (
          <Text style={styles.title} numberOfLines={1}>
            {params.title}
          </Text>
        ) : (
          <View style={styles.flex} />
        )}
        {images.length > 1 ? (
          <View style={styles.count}>
            <Text style={styles.countText}>
              {index + 1} / {images.length}
            </Text>
          </View>
        ) : null}
      </Animated.View>

      {images.length > 1 ? (
        <Animated.View style={[styles.bottom, {paddingBottom: insets.bottom + 16}, fade]} pointerEvents={chrome ? 'box-none' : 'none'}>
          <FlatList
            ref={strip}
            data={images}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(u, i) => `t${i}:${u}`}
            contentContainerStyle={[styles.strip, {paddingHorizontal: Math.max(16, (width - images.length * (THUMB + THUMB_GAP)) / 2)}]}
            getItemLayout={(_, i) => ({length: THUMB + THUMB_GAP, offset: (THUMB + THUMB_GAP) * i, index: i})}
            onLayout={() => setStripReady(true)}
            onScrollToIndexFailed={() => {}}
            renderItem={({item, index: i}) => (
              <PressScale to={0.92} onPress={() => jump(i)} accessibilityRole="button" accessibilityLabel={`Photo ${i + 1}`} accessibilityState={{selected: i === index}}>
                <View style={[styles.thumb, i === index && styles.thumbOn]}>
                  <Image source={{uri: item}} style={[styles.thumbImg, i !== index && styles.thumbDim]} resizeMode="cover" resizeMethod="resize" />
                </View>
              </PressScale>
            )}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#000'},
  flex: {flex: 1},
  photo: {width: '100%', height: '100%'},
  top: {position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16},
  title: {flex: 1, fontFamily: fonts.bold, fontSize: 15, color: colors.white},
  count: {height: 28, paddingHorizontal: 11, justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.pillGlass, borderWidth: 1, borderColor: colors.whiteA(0.18)},
  countText: {fontFamily: fonts.semibold, fontSize: 11.5, color: colors.white, includeFontPadding: false},
  bottom: {position: 'absolute', left: 0, right: 0, bottom: 0},
  strip: {gap: THUMB_GAP},
  thumb: {width: THUMB, height: THUMB, borderRadius: 12, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent'},
  thumbOn: {borderColor: colors.ink},
  thumbImg: {width: '100%', height: '100%'},
  thumbDim: {opacity: 0.5},
});

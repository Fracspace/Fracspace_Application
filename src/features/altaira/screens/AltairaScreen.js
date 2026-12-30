// Board "B · Altaira" (AltairaV2B). Answers the legacy `LableProperty`
// ("Discover Altaira", opened from Home's Altaira tile) and
// `LablePropertyDis` ({data}) routes, and their Android aliases. The list
// holds one record today, so both open straight on the detail.
//
// Kept from the legacy screens rather than the board:
//   - "Enquire now" opens the enquiry form (the board links it to BookFrac;
//     Altaira has never been bookable in the app).
//   - "Schedule a call" offers call / email, as before.
//   - "Watch the film" plays the header video full screen with sound.
// Shown only when the backend sends them: gallery captions, "why invest"
// sub-lines, highlight kind / distance / travel time, the Share button
// (shareUrl).
import React, {useCallback, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, FlatList, Image, Modal, Pressable, ScrollView, StatusBar, StyleSheet, View, useWindowDimensions} from 'react-native';
import Animated, {useAnimatedScrollHandler, useSharedValue} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Path, SvgUri} from 'react-native-svg';
import Video from 'react-native-video';
import {useIsFocused, useNavigation, useRoute} from '@react-navigation/native';
import {BackIcon, Button, GlassCard, Icon, IconButton, PressScale, Reveal, RevealScope, Text, colors, enterUp, fonts, ls} from '@ui';
import {trackEvent, videoSource} from '@legacy/index';
import {propertyShare, shareUrl} from '@services/share';
import {ContactSheet} from '../components/ContactSheet';
import {useAltairaList} from '../hooks';
import {pickAltaira, shortText, toAltaira} from '../logic';

const HERO_H = 560;
// The legacy intro film (master playlist, so it can drop to 720p/360p): played
// by "Watch the film" only when the backend sends no header video.
const INTRO_VIDEO = 'https://duixj37yn5405.cloudfront.net/hls-videos/31bee48c-8919-401f-b41c-3cb701c421ed/master.m3u8';
const SUSTAIN = 'Built with local materials, powered by solar, and designed with zero-waste principles — because true luxury sustains what it touches.';

function SoundIcon({muted}) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path d="M4 9v6h4l5 4V5L8 9H4Z" stroke={colors.white} strokeWidth={1.8} strokeLinejoin="round" />
      {muted ? (
        <Path d="m17 9 5 6M22 9l-5 6" stroke={colors.white} strokeWidth={1.8} strokeLinecap="round" />
      ) : (
        <Path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" stroke={colors.white} strokeWidth={1.8} strokeLinecap="round" />
      )}
    </Svg>
  );
}

function PlayIcon() {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24">
      <Path d="M7 4.5v15l13-7.5Z" fill={colors.onInk} />
    </Svg>
  );
}

function Label({children}) {
  return <Text style={styles.st}>{children}</Text>;
}

function FilmModal({visible, uri, onClose}) {
  const insets = useSafeAreaInsets();
  const [buffering, setBuffering] = useState(true);
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent supportedOrientations={['portrait']}>
      <View style={styles.film}>
        {visible ? (
          <Video
            source={videoSource(uri)}
            style={StyleSheet.absoluteFill}
            resizeMode="contain"
            onReadyForDisplay={() => setBuffering(false)}
            onBuffer={({isBuffering}) => setBuffering(isBuffering)}
            onEnd={onClose}
            onError={onClose}
          />
        ) : null}
        {buffering ? <ActivityIndicator size="large" color={colors.white} style={styles.filmSpin} /> : null}
        <View style={[styles.filmClose, {top: insets.top + 16}]}>
          <IconButton overPhoto accessibilityLabel="Close film" onPress={onClose}>
            <Icon name="close" size={16} color={colors.white} />
          </IconButton>
        </View>
      </View>
    </Modal>
  );
}

export function AltairaScreen() {
  const nav = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const {height: viewportH} = useWindowDimensions();
  const {list, failed, reload} = useAltairaList();
  const a = useMemo(() => toAltaira(pickAltaira(list, route.params?.data)), [list, route.params?.data]);
  const contact = useRef(null);
  const contentRef = useRef(null);
  const scrollY = useSharedValue(0);
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [more, setMore] = useState(false);
  const [film, setFilm] = useState(false);

  const onScroll = useAnimatedScrollHandler(e => {
    scrollY.value = e.contentOffset.y;
  });
  const back = useCallback(() => (nav.canGoBack() ? nav.goBack() : nav.navigate('HomePage')), [nav]);

  if (!a) {
    return (
      <View style={[styles.root, styles.center, {paddingTop: insets.top}]}>
        <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
        {failed ? (
          <>
            <Text style={styles.failTitle}>Couldn’t load Altaira</Text>
            <View style={styles.failBtns}>
              <Button title="Go back" variant="ghost" onPress={back} />
              <Button title="Try again" onPress={reload} />
            </View>
          </>
        ) : (
          <ActivityIndicator color={colors.text} />
        )}
      </View>
    );
  }

  const short = shortText(a.description, 150);
  const canMore = short !== a.description;
  const share = () => {
    trackEvent('share_property', {property_id: a.id});
    // The backend's link, with this property's preview added (if it's a OneLink).
    const {title, description, image} = propertyShare(a);
    shareUrl(a.shareUrl, {title, description, image}).catch(() => {});
  };
  const openPhoto = i => nav.navigate('PhotoViewer', {images: a.images, index: i, title: a.name});
  const kicker = ['FLAGSHIP', a.country].filter(Boolean).join(' · ');

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <RevealScope scrollY={scrollY} contentRef={contentRef} viewportH={viewportH}>
        <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} bounces={false}>
          <View ref={contentRef} collapsable={false} style={{paddingBottom: 110 + insets.bottom}}>
            {/* `.hero`: the film, muted, looping. */}
            <View style={styles.hero}>
              {a.poster ? <Image source={{uri: a.poster}} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
              {a.video && focused && !film ? (
                <Video
                  source={videoSource(a.video)}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                  muted={muted}
                  repeat
                  progressUpdateInterval={500}
                  onProgress={({currentTime, seekableDuration, playableDuration}) => {
                    const d = seekableDuration || playableDuration;
                    if (d > 0) {
                      setProgress(Math.min(1, currentTime / d));
                    }
                  }}
                />
              ) : null}
              <LinearGradient
                pointerEvents="none"
                colors={['rgba(17,17,19,0.55)', 'rgba(17,17,19,0)', 'rgba(17,17,19,0)', 'rgba(17,17,19,0.75)', colors.bg]}
                locations={[0, 0.22, 0.46, 0.78, 1]}
                style={StyleSheet.absoluteFill}
              />
              <Animated.View entering={enterUp(1)} style={styles.hcap}>
                <View style={styles.hk}>
                  <View style={styles.hkDot} />
                  <Text style={styles.hkText}>{kicker}</Text>
                </View>
                <Text style={styles.ht} accessibilityRole="header">
                  {a.title}
                </Text>
                {a.sub ? <Text style={styles.hem}>{a.sub}</Text> : null}
                {a.tagline ? <Text style={styles.hs}>{a.tagline}</Text> : null}
              </Animated.View>
              <Animated.View entering={enterUp(2)} style={styles.filmRow}>
                <PressScale to={0.94} onPress={() => setFilm(true)} accessibilityRole="button" accessibilityLabel="Watch the film" style={styles.fplay}>
                  <View style={styles.fplayDot}>
                    <PlayIcon />
                  </View>
                  <Text style={styles.fplayText}>Watch the film</Text>
                </PressScale>
                {a.video ? (
                  <View style={styles.fbar}>
                    <View style={[styles.fbarFill, {width: `${Math.round(progress * 100)}%`}]} />
                  </View>
                ) : null}
              </Animated.View>
            </View>

            {/* `.stats` */}
            {a.stats.length ? (
              <Animated.View entering={enterUp(3)} style={styles.statsWrap}>
                <GlassCard radius={22} inset style={styles.stats}>
                  {a.stats.map((s, i) => (
                    <View key={s.label} style={[styles.stat, i % 2 === 0 && styles.statR, i < a.stats.length - 2 && styles.statB]}>
                      <Text style={styles.sl}>{s.label}</Text>
                      <Text style={[styles.sv, s.positive && styles.green]} numberOfLines={1}>
                        {s.value}
                      </Text>
                    </View>
                  ))}
                </GlassCard>
              </Animated.View>
            ) : null}

            {a.images.length ? (
              <Reveal style={styles.secFull}>
                <View style={styles.pad}>
                  <Label>Gallery</Label>
                </View>
                <FlatList
                  horizontal
                  data={a.images}
                  keyExtractor={(u, i) => `${i}:${u}`}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.gal}
                  snapToInterval={230}
                  decelerationRate="fast"
                  renderItem={({item, index}) => (
                    <Pressable
                      onPress={() => openPhoto(index)}
                      accessibilityRole="imagebutton"
                      accessibilityLabel={a.captions[index] || `Photo ${index + 1} of ${a.images.length}`}
                      style={styles.gi}>
                      <Image source={{uri: item}} style={styles.giImg} resizeMode="cover" resizeMethod="resize" />
                      {a.captions[index] ? (
                        <>
                          <LinearGradient colors={['rgba(11,16,41,0)', 'rgba(11,16,41,0.8)']} style={styles.gcapFade} pointerEvents="none" />
                          <Text style={styles.gcap} numberOfLines={1}>
                            {a.captions[index]}
                          </Text>
                        </>
                      ) : null}
                    </Pressable>
                  )}
                />
              </Reveal>
            ) : null}

            {a.description ? (
              <Reveal style={styles.sec}>
                <Label>The story</Label>
                <Text style={styles.desc}>
                  {more || !canMore ? a.description : short}
                  {canMore ? (
                    <Text style={styles.more} onPress={() => setMore(m => !m)}>
                      {' '}
                      {more ? 'Show less' : 'Read more'}
                    </Text>
                  ) : null}
                </Text>
              </Reveal>
            ) : null}

            {a.amenities.length ? (
              <Reveal style={styles.sec}>
                <Label>Resort highlights</Label>
                <View style={styles.hl}>
                  {a.amenities.map(x => (
                    <GlassCard key={x.name} radius={18} inset style={styles.hlc}>
                      <View style={styles.hli}>
                        {x.svg ? (
                          <SvgUri uri={x.image} width={22} height={22} color="#A9B6E6" />
                        ) : x.image ? (
                          <Image source={{uri: x.image}} style={styles.hliImg} resizeMode="contain" />
                        ) : (
                          <Icon name="sparkle" size={18} color="#A9B6E6" />
                        )}
                      </View>
                      <Text style={styles.hlText}>{x.name}</Text>
                    </GlassCard>
                  ))}
                </View>
              </Reveal>
            ) : null}

            {a.details.length ? (
              <Reveal style={styles.sec}>
                <Label>Investment details</Label>
                <GlassCard radius={20} inset style={styles.det}>
                  {a.details.map((d, i) => (
                    <View key={d.label} style={[styles.dr, i === a.details.length - 1 && styles.drLast]}>
                      <Text style={styles.drLabel}>{d.label}</Text>
                      <Text style={[styles.drValue, d.positive && styles.green]}>{d.value}</Text>
                    </View>
                  ))}
                </GlassCard>
              </Reveal>
            ) : null}

            {a.benefits.length ? (
              <Reveal style={styles.sec}>
                <Label>Why invest in {a.title}</Label>
                {a.benefits.map((b, i) => (
                  <View key={b.name} style={[styles.wr, i === a.benefits.length - 1 && styles.wrLast]}>
                    <Text style={styles.wn}>{String(i + 1).padStart(2, '0')}</Text>
                    <View style={styles.wi}>{b.image ? <Image source={{uri: b.image}} style={styles.wiImg} resizeMode="contain" /> : null}</View>
                    <View style={styles.wbWrap}>
                      <Text style={styles.wb}>{b.name}</Text>
                      {b.description ? <Text style={styles.wd}>{b.description}</Text> : null}
                    </View>
                  </View>
                ))}
              </Reveal>
            ) : null}

            {a.locationImage || a.highlights.length ? (
              <Reveal style={styles.secFull}>
                <View style={styles.pad}>
                  <Label>Location</Label>
                  {a.locationImage ? (
                    <View style={styles.map}>
                      <Image source={{uri: a.locationImage}} style={StyleSheet.absoluteFill} resizeMode="cover" />
                      <LinearGradient colors={['rgba(11,16,41,0)', 'rgba(11,16,41,0.85)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
                      <View style={styles.mlab}>
                        <Text style={styles.mlabB}>{a.title}</Text>
                        {a.location ? <Text style={styles.mlabS}>{a.location}</Text> : null}
                      </View>
                    </View>
                  ) : null}
                </View>
                {a.highlights.length ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.adv}>
                    {a.highlights.map(h => (
                      <GlassCard key={h.name} radius={18} style={styles.ad}>
                        {h.image ? <Image source={{uri: h.image}} style={styles.adImg} resizeMode="cover" /> : null}
                        {h.kind ? <Text style={styles.adKind}>{h.kind}</Text> : null}
                        <Text style={styles.adText}>{h.name}</Text>
                        {h.dist || h.time ? <Text style={styles.adMeta}>{[h.dist, h.time].filter(Boolean).join(' · ')}</Text> : null}
                      </GlassCard>
                    ))}
                  </ScrollView>
                ) : null}
              </Reveal>
            ) : null}

            <Reveal style={styles.sec}>
              <Label>Sustainability</Label>
              <View style={styles.sus}>
                <LinearGradient colors={['rgba(110,231,160,0.14)', 'rgba(110,231,160,0)']} start={{x: 0, y: 0}} end={{x: 0.7, y: 0.7}} style={StyleSheet.absoluteFill} pointerEvents="none" />
                <View style={styles.sui}>{a.sustainImage ? <Image source={{uri: a.sustainImage}} style={styles.suiImg} resizeMode="cover" /> : null}</View>
                <Text style={styles.susText}>{SUSTAIN}</Text>
              </View>
            </Reveal>
          </View>
        </Animated.ScrollView>
      </RevealScope>

      <View style={[styles.htop, {top: insets.top + 12}]} pointerEvents="box-none">
        <IconButton overPhoto accessibilityLabel="Back" onPress={back}>
          <BackIcon />
        </IconButton>
        <View style={styles.htopRight}>
          {a.shareUrl ? (
            <IconButton overPhoto accessibilityLabel={`Share ${a.title}`} onPress={share}>
              <Icon name="share" size={18} color={colors.white} />
            </IconButton>
          ) : null}
          {a.video ? (
            <IconButton overPhoto accessibilityLabel={muted ? 'Unmute film' : 'Mute film'} onPress={() => setMuted(m => !m)}>
              <SoundIcon muted={muted} />
            </IconButton>
          ) : null}
        </View>
      </View>

      <View style={[styles.bar, {bottom: 14 + insets.bottom}]}>
        <PressScale to={0.96} onPress={() => contact.current?.open('call')} accessibilityRole="button" accessibilityLabel="Schedule a call" style={styles.bg}>
          <Icon name="phone" size={16} color={colors.white} />
          <Text style={styles.bgText}>Schedule a call</Text>
        </PressScale>
        <PressScale to={0.96} onPress={() => contact.current?.open('enquire')} accessibilityRole="button" accessibilityLabel="Enquire now" style={styles.bp}>
          <Text style={styles.bpText}>Enquire now</Text>
        </PressScale>
      </View>

      <ContactSheet ref={contact} name={a.name} />
      <FilmModal visible={film} uri={a.video || INTRO_VIDEO} onClose={() => setFilm(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.bg},
  center: {alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32},
  failTitle: {fontFamily: fonts.bold, fontSize: 16, color: colors.text, textAlign: 'center'},
  failBtns: {flexDirection: 'row', gap: 10, marginTop: 18},
  hero: {height: HERO_H, overflow: 'hidden', backgroundColor: '#0B1029'},
  htop: {position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', zIndex: 6, elevation: 6},
  htopRight: {flexDirection: 'row', gap: 8},
  gcapFade: {position: 'absolute', left: 0, right: 0, bottom: 0, height: 56},
  gcap: {position: 'absolute', left: 12, right: 12, bottom: 10, fontFamily: fonts.bold, fontSize: 12.5, color: colors.white, includeFontPadding: false},
  wbWrap: {flex: 1, gap: 3},
  wd: {fontFamily: fonts.regular, fontSize: 12, lineHeight: 16.5, color: colors.textSoft},
  adKind: {fontFamily: fonts.semibold, fontSize: 9.5, letterSpacing: ls(0.08, 9.5), color: colors.label, textTransform: 'uppercase'},
  adMeta: {fontFamily: fonts.regular, fontSize: 11, color: colors.label},
  hcap: {position: 'absolute', left: 22, right: 22, bottom: 92},
  hk: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 26,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(17,17,19,0.45)',
    borderWidth: 1,
    borderColor: colors.whiteA(0.26),
  },
  hkDot: {width: 6, height: 6, borderRadius: 3, backgroundColor: '#A9B6E6'},
  hkText: {fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: ls(0.16, 10), color: colors.white, includeFontPadding: false},
  ht: {marginTop: 14, fontFamily: fonts.serif, fontSize: 64, lineHeight: 62, color: colors.white, includeFontPadding: false},
  hem: {fontFamily: fonts.serifItalic, fontSize: 20, lineHeight: 24, color: '#DDE3FF', marginTop: 4},
  hs: {marginTop: 10, fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 20, color: '#E4E4E7', maxWidth: 300},
  filmRow: {position: 'absolute', left: 22, right: 22, bottom: 42, flexDirection: 'row', alignItems: 'center', gap: 12},
  fplay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 36,
    paddingLeft: 6,
    paddingRight: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(17,17,19,0.45)',
    borderWidth: 1,
    borderColor: colors.whiteA(0.26),
  },
  fplayDot: {width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white},
  fplayText: {fontFamily: fonts.bold, fontSize: 12, color: colors.white},
  fbar: {flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.whiteA(0.22), overflow: 'hidden'},
  fbarFill: {height: 3, backgroundColor: colors.white},
  statsWrap: {marginTop: -26, marginHorizontal: 16, zIndex: 4, elevation: 4},
  stats: {flexDirection: 'row', flexWrap: 'wrap'},
  stat: {width: '50%', paddingVertical: 14, paddingHorizontal: 16, gap: 4},
  statR: {borderRightWidth: 1, borderRightColor: colors.borderSoft},
  statB: {borderBottomWidth: 1, borderBottomColor: colors.borderSoft},
  sl: {fontFamily: fonts.bold, fontSize: 10, letterSpacing: ls(0.12, 10), color: '#8E8E93', textTransform: 'uppercase'},
  sv: {fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 23, color: colors.white, includeFontPadding: false},
  green: {color: colors.positiveBright},
  sec: {paddingTop: 32, paddingHorizontal: 20},
  secFull: {paddingTop: 32},
  pad: {paddingHorizontal: 20},
  st: {fontFamily: fonts.extrabold, fontSize: 11, letterSpacing: ls(0.16, 11), color: '#8E8E93', textTransform: 'uppercase', marginBottom: 12},
  gal: {gap: 10, paddingHorizontal: 20},
  gi: {width: 220, height: 150, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: colors.whiteA(0.1)},
  giImg: {width: '100%', height: '100%'},
  desc: {fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 23, color: colors.textMuted},
  more: {fontFamily: fonts.bold, color: colors.periwinkle},
  hl: {flexDirection: 'row', flexWrap: 'wrap', gap: 10},
  hlc: {width: '31%', flexGrow: 1, paddingVertical: 14, paddingHorizontal: 12, gap: 12},
  hli: {width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(90,120,255,0.14)', borderWidth: 1, borderColor: 'rgba(169,182,230,0.22)'},
  hliImg: {width: 22, height: 22, tintColor: '#A9B6E6'},
  hlText: {fontFamily: fonts.bold, fontSize: 12.5, lineHeight: 16, color: colors.white},
  det: {paddingVertical: 4, paddingHorizontal: 16},
  dr: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 46, borderBottomWidth: 1, borderBottomColor: colors.whiteA(0.07)},
  drLast: {borderBottomWidth: 0},
  drLabel: {fontFamily: fonts.regular, fontSize: 13, color: colors.label},
  drValue: {flexShrink: 1, textAlign: 'right', fontFamily: fonts.bold, fontSize: 13.5, color: colors.white},
  wr: {flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.borderSoft},
  wrLast: {borderBottomWidth: 0},
  wn: {width: 30, fontFamily: fonts.serifItalic, fontSize: 28, lineHeight: 30, color: '#55578F', includeFontPadding: false},
  wi: {width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ECEEF8'},
  wiImg: {width: 24, height: 24},
  wb: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  map: {height: 210, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: '#10163F'},
  mlab: {position: 'absolute', left: 14, bottom: 14, right: 14, gap: 2},
  mlabB: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  mlabS: {fontFamily: fonts.regular, fontSize: 11.5, color: colors.periwinkleSoft},
  adv: {gap: 10, paddingHorizontal: 20, paddingTop: 12},
  ad: {width: 150, padding: 10, gap: 8},
  adImg: {width: '100%', height: 80, borderRadius: 12},
  adText: {fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16, color: colors.textSoft},
  sus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#1D1D21',
    borderWidth: 1,
    borderColor: 'rgba(110,231,160,0.22)',
  },
  sui: {width: 48, height: 48, borderRadius: 16, overflow: 'hidden', backgroundColor: 'rgba(110,231,160,0.14)'},
  suiImg: {width: '100%', height: '100%'},
  susText: {flex: 1, fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 19, color: '#D4D4D8'},
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    gap: 10,
    padding: 10,
    borderRadius: 24,
    backgroundColor: '#161519',
    borderWidth: 1,
    borderColor: colors.whiteA(0.1),
    zIndex: 8,
    elevation: 8,
  },
  bg: {flex: 1, height: 50, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: colors.whiteA(0.18), backgroundColor: colors.whiteA(0.05)},
  bgText: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  bp: {flex: 1.2, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink},
  bpText: {fontFamily: fonts.extrabold, fontSize: 14, color: colors.onInk},
  film: {flex: 1, backgroundColor: '#000'},
  filmSpin: {position: 'absolute', alignSelf: 'center', top: '48%'},
  filmClose: {position: 'absolute', right: 16},
});

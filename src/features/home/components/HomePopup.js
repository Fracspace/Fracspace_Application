// The Home popup card (GET /app/popups). The Variant B canvas has no popup
// board, so this follows the app's dialog style (ConfirmDialog, `.pw2`): dark
// glass card centred on a scrim, the media on top at its aspect, then kicker /
// title / body, then the buttons. `imageOnly` draws no text (it's in the
// image). `dismissible: false` hides the X and ignores back and the scrim, so
// only the buttons close it.
import React, {useState} from 'react';
import {Image, Modal, Pressable, StyleSheet, View, useWindowDimensions} from 'react-native';
import Animated, {FadeIn, ZoomIn} from 'react-native-reanimated';
import Video from 'react-native-video';
import {Button, Icon, IconButton, Text, colors, fonts, ls} from '@ui';
import {trackEvent} from '@services/analytics';
import {cardWidth} from '../popupLogic';

function Media({media, width}) {
  const [videoFailed, setVideoFailed] = useState(false);
  const height = Math.round(width / media.ratio);
  return (
    <View style={[styles.media, {height}]}>
      <Image source={{uri: media.type === 'video' ? media.poster : media.url}} style={StyleSheet.absoluteFill} resizeMode="cover" />
      {media.type === 'video' && !videoFailed ? (
        <Video
          source={{uri: media.url}}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          muted
          repeat
          playInBackground={false}
          disableFocus
          onError={() => setVideoFailed(true)}
        />
      ) : null}
    </View>
  );
}

/** `popup` from popupLogic.cleanPopup; `onAction(action)` follows a deep link; `onClose(how)`. */
export function HomePopup({popup, onAction, onClose}) {
  const {width: screenW, height: screenH} = useWindowDimensions();
  if (!popup) {
    return null;
  }
  const p = popup;
  const width = cardWidth({screenW, screenH, ratio: p.media?.ratio});
  const dismiss = how => p.dismissible && onClose(how);
  const tap = (button, which) => {
    trackEvent('home_popup_cta_tap', {popup_id: p.id, popup_version: p.version, which, action: button.action || 'close'});
    onClose(null);
    if (button.action) {
      onAction(button.action);
    }
  };
  const hasText = !p.imageOnly && (p.kicker || p.title || p.body);
  const buttons = p.cta || p.secondaryCta;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={() => dismiss('back')}>
      <Animated.View entering={FadeIn.duration(220)} style={styles.scrimWrap}>
        <Pressable style={styles.scrim} onPress={() => dismiss('scrim')} accessible={false} />
        <Animated.View
          entering={ZoomIn.springify().damping(15)}
          style={[styles.card, {width}]}
          accessibilityViewIsModal
          accessibilityLabel={p.imageOnly ? p.title || 'Announcement' : undefined}>
          {p.media ? <Media media={p.media} width={width} /> : null}
          {hasText ? (
            <View style={[styles.text, !p.media && styles.textTop]}>
              {p.kicker ? (
                <Text style={styles.kicker} numberOfLines={1}>
                  {p.kicker}
                </Text>
              ) : null}
              {p.title ? <Text style={styles.title}>{p.title}</Text> : null}
              {p.body ? <Text style={styles.body}>{p.body}</Text> : null}
            </View>
          ) : null}
          {buttons ? (
            <View style={[styles.btns, !hasText && styles.btnsAfterMedia]}>
              {p.secondaryCta ? <Button variant="ghost" title={p.secondaryCta.label} onPress={() => tap(p.secondaryCta, 'secondary')} style={styles.flex} /> : null}
              {p.cta ? <Button title={p.cta.label} onPress={() => tap(p.cta, 'primary')} style={styles.flex} /> : null}
            </View>
          ) : null}
          {p.dismissible ? (
            <IconButton overPhoto={!!p.media} size={36} accessibilityLabel="Close" onPress={() => dismiss('close')} style={styles.close}>
              <Icon name="close" size={14} color={colors.white} />
            </IconButton>
          ) : null}
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  scrimWrap: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  scrim: {...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(5,5,7,0.72)'},
  card: {
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: colors.glassMid,
    borderWidth: 1,
    borderColor: colors.whiteA(0.1),
    zIndex: 2,
    elevation: 2,
  },
  media: {width: '100%', backgroundColor: colors.bg},
  text: {paddingHorizontal: 20, paddingTop: 18, gap: 6},
  textTop: {paddingTop: 26, paddingRight: 56},
  kicker: {
    fontFamily: fonts.extrabold,
    fontSize: 10.5,
    letterSpacing: ls(0.14, 10.5),
    color: colors.periwinkle,
    textTransform: 'uppercase',
    includeFontPadding: false,
  },
  title: {fontFamily: fonts.extrabold, fontSize: 21, lineHeight: 26, letterSpacing: ls(-0.01, 21), color: colors.white, includeFontPadding: false},
  body: {fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19.5, color: colors.textSoft},
  btns: {flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 16},
  btnsAfterMedia: {paddingTop: 14},
  close: {position: 'absolute', top: 12, right: 12},
});

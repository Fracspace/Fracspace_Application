// `.up` + `.files`: "Upload photos or videos" (gallery, up to 10) and the
// picked files with a remove button. Files upload after the listing is sent
// (api.uploadListingMedia), so nothing leaves the phone before Submit.
import React from 'react';
import {Image, StyleSheet, View} from 'react-native';
import * as ImagePicker from 'react-native-image-picker';
import Animated, {FadeIn, FadeOut, LinearTransition} from 'react-native-reanimated';
import {Icon, PressScale, Text, colors, fonts, useToast} from '@ui';
import {MAX_MEDIA, addMedia, addMediaNote, clock, fileSize, mediaLabel} from '../logic';

const OPTIONS = {
  mediaType: 'mixed',
  quality: 0.8,
  maxWidth: 2400,
  maxHeight: 2400,
  videoQuality: 'medium',
  assetRepresentationMode: 'compatible', // iOS: JPEG / MP4 rather than HEIC / HEVC
  includeExtra: false,
};

function FileRow({m, label, onRemove, disabled}) {
  const sub = [m.kind === 'video' ? clock(m.duration) : '', fileSize(m.size)].filter(Boolean).join(' · ');
  return (
    <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(160)} layout={LinearTransition.duration(220)} style={styles.file}>
      {m.kind === 'image' ? (
        <Image source={{uri: m.uri}} style={styles.thumb} />
      ) : (
        <View style={[styles.thumb, styles.vid]}>
          <Icon name="video" size={16} color={colors.periwinkle} />
        </View>
      )}
      <View style={styles.flex}>
        <Text style={styles.fn} numberOfLines={1}>
          {label}
        </Text>
        {sub ? <Text style={styles.fs}>{sub}</Text> : null}
      </View>
      <PressScale to={0.85} onPress={onRemove} disabled={disabled} accessibilityRole="button" accessibilityLabel={`Remove ${label}`} hitSlop={8} style={styles.rm}>
        <Icon name="close" size={13} color={colors.label} />
      </PressScale>
    </Animated.View>
  );
}

export function MediaField({media, onChange, disabled}) {
  const toast = useToast();
  const left = MAX_MEDIA - media.length;

  const pick = () => {
    if (left <= 0) {
      toast(`Up to ${MAX_MEDIA} files`);
      return;
    }
    ImagePicker.launchImageLibrary({...OPTIONS, selectionLimit: left}, res => {
      if (res?.didCancel) {
        return;
      }
      if (res?.errorCode) {
        toast(res.errorCode === 'permission' ? 'Allow photo access in Settings to add media' : 'Could not open your gallery');
        return;
      }
      const r = addMedia(media, res?.assets);
      onChange(r.list);
      const note = addMediaNote(r);
      if (note) {
        toast(note);
      }
    });
  };

  return (
    <View style={styles.wrap}>
      <PressScale to={0.98} onPress={pick} disabled={disabled} accessibilityRole="button" accessibilityLabel="Upload photos or videos" style={styles.up}>
        <View style={styles.uic}>
          <Icon name="upload" size={20} color={colors.periwinkle} />
        </View>
        <Text style={styles.ub}>{media.length ? 'Add more photos or videos' : 'Upload photos or videos'}</Text>
        <Text style={styles.hint}>{media.length ? `${media.length} of ${MAX_MEDIA} added` : `JPG, PNG, MP4 or MOV · up to ${MAX_MEDIA} files`}</Text>
      </PressScale>
      {media.length ? (
        <View style={styles.files}>
          {media.map((m, i) => (
            <FileRow key={m.key} m={m} label={mediaLabel(media, i)} disabled={disabled} onRemove={() => onChange(media.filter(x => x.key !== m.key))} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {gap: 8},
  flex: {flex: 1, minWidth: 0},
  up: {alignItems: 'center', gap: 6, paddingVertical: 18, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.2)', backgroundColor: '#141416'},
  uic: {width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(159,180,255,0.12)'},
  ub: {fontFamily: fonts.bold, fontSize: 13, color: colors.white},
  hint: {fontFamily: fonts.regular, fontSize: 11, color: '#8A8A8F'},
  files: {gap: 6},
  file: {flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.04)'},
  thumb: {width: 34, height: 34, borderRadius: 8, backgroundColor: '#232327'},
  vid: {alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(159,180,255,0.12)'},
  fn: {fontFamily: fonts.semibold, fontSize: 12, color: '#D4D4D8'},
  fs: {marginTop: 1, fontFamily: fonts.regular, fontSize: 10.5, color: '#8A8A8F'},
  rm: {width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center'},
});

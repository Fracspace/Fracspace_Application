// Photo card (board card 4, "Passport size photo"). Uploads through the
// profile photo's token route (POST /users/me/profile/photo, one JPEG/PNG up to
// 10 MB in the field `profile`, no email), shared with the Profile tab, so the
// customer's profile photo and KYC photo are the same picture. Whether the
// step is done comes from GET /users/me/kyc-photo (useKycPhoto).
import React, {useContext, useState} from 'react';
import {ActivityIndicator, Alert, Image, StyleSheet, View} from 'react-native';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import {Icon, Text, colors, fonts, useToast} from '@ui';
import {AppContext} from '@legacy/index';
import {PHOTO_CAMERA, PHOTO_LIBRARY, applyPhoto, errorText, uploadProfilePhoto} from '@features/profile';
import {K, KyButton, Why} from './parts';

/** `current`: the photo on file (url) or null; `onUploaded(url)` after a successful upload. */
export function PhotoStep({current, onUploaded}) {
  const {setGlobalState} = useContext(AppContext);
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(null); // the picked file while it uploads

  const upload = async asset => {
    if (!asset?.uri) {
      return;
    }
    setPreview(asset.uri);
    setUploading(true);
    try {
      const {message, url} = await uploadProfilePhoto(asset);
      const shown = url || asset.uri;
      setGlobalState?.(applyPhoto(shown));
      onUploaded?.(shown);
      toast(message);
    } catch (e) {
      Alert.alert('Photo not saved', errorText(e));
    } finally {
      setPreview(null);
      setUploading(false);
    }
  };

  const pick = from => {
    const launch = from === 'camera' ? launchCamera : launchImageLibrary;
    const opts = from === 'camera' ? {...PHOTO_CAMERA, cameraType: 'front'} : PHOTO_LIBRARY;
    launch(opts, res => {
      if (!res?.didCancel && !res?.errorCode) {
        upload(res?.assets?.[0]);
      }
    });
  };

  const choose = () =>
    Alert.alert(current ? 'Replace photo' : 'Upload photo', 'A clear photo of your face, facing the camera. JPEG or PNG, up to 10 MB.', [
      {text: 'Take photo', onPress: () => pick('camera')},
      {text: 'Choose from gallery', onPress: () => pick('library')},
      {text: 'Cancel', style: 'cancel'},
    ]);

  const shown = preview || current;
  return (
    <View>
      <Why>Your photo helps us match you with your documents for verification.</Why>
      <View style={st.wrap}>
        <View style={[st.box, current && !preview && st.boxOk]}>
          {shown ? <Image source={{uri: shown}} style={st.img} /> : <Icon name="user" size={30} color="#6B6B70" />}
        </View>
        <View style={st.flex}>
          <Text style={st.t}>{current ? 'Looks good!' : 'Photo guidelines'}</Text>
          {['Plain light background', 'Face clearly visible, no sunglasses', 'JPEG or PNG, up to 10 MB'].map(l => (
            <Text key={l} style={st.li}>
              • {l}
            </Text>
          ))}
        </View>
      </View>
      <KyButton
        title={current ? 'Replace photo' : 'Upload photo'}
        icon={uploading ? <ActivityIndicator size="small" color={colors.onInk} /> : null}
        onPress={choose}
        disabled={uploading}
      />
    </View>
  );
}

const st = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  wrap: {flexDirection: 'row', gap: 14, alignItems: 'center', padding: 12, borderRadius: 16, backgroundColor: K.field, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)'},
  box: {
    width: 78,
    height: 98,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(245,245,247,0.35)',
    backgroundColor: 'rgba(245,245,247,0.04)',
    overflow: 'hidden',
  },
  boxOk: {borderStyle: 'solid', borderWidth: 2, borderColor: K.ok},
  img: {width: '100%', height: '100%'},
  t: {fontFamily: fonts.bold, fontSize: 13, color: colors.white},
  li: {fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 18, color: colors.label, marginTop: 2},
});

// Photo card (board card 4, "Passport size photo"). Not a KYC check and not
// sent to /kyc: like the parked PhotoRow it reuses the profile photo upload
// (ProfilePic → /api/users/uploadProfilePic), so the customer is never asked
// for a photo twice. The backend has no separate KYC photo (backend spec,
// Phase 4B).
import React, {useContext, useState} from 'react';
import {ActivityIndicator, Alert, Image, StyleSheet, View} from 'react-native';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import {Icon, Text, colors, fonts} from '@ui';
import {AppContext, ProfilePic} from '@legacy/index';
import {ownPhoto} from '../logic';
import {K, KyButton, Why} from './parts';

// The old Profile's picker options (JPEG on iOS, quality 0.2).
const OPTIONS = {storageOptions: {skipBackup: true, path: 'images'}, mediaType: 'photo', selectionLimit: 1, quality: 0.2};

export function PhotoStep() {
  const {globalState, setGlobalState} = useContext(AppContext);
  const current = ownPhoto(globalState);
  const [uploading, setUploading] = useState(false);

  const upload = async asset => {
    if (!asset?.uri) {
      return;
    }
    const form = new FormData();
    form.append('email', globalState?.userDetails?.email || globalState?.userEmail);
    form.append('profile', {uri: asset.uri, type: asset.type || 'image/jpeg', name: asset.fileName || 'profile.jpg'});
    setUploading(true);
    try {
      const {data: res} = await ProfilePic(form);
      if (res?.success) {
        setGlobalState(prev => ({...prev, userProfile: asset.uri}));
      } else {
        Alert.alert('Photo not saved', res?.message || 'Please try again.');
      }
    } catch (e) {
      Alert.alert('Photo not saved', e?.response?.data?.message || 'Please check your connection and try again.');
    } finally {
      setUploading(false);
    }
  };

  const pick = from => {
    const launch = from === 'camera' ? launchCamera : launchImageLibrary;
    const opts = from === 'camera' ? {...OPTIONS, cameraType: 'front', saveToPhotos: false} : {...OPTIONS, assetRepresentationMode: 'compatible'};
    launch(opts, res => {
      if (!res?.didCancel && !res?.errorCode) {
        upload(res?.assets?.[0]);
      }
    });
  };

  const choose = () =>
    Alert.alert(current ? 'Replace photo' : 'Upload photo', 'A clear photo of your face, facing the camera.', [
      {text: 'Take photo', onPress: () => pick('camera')},
      {text: 'Choose from gallery', onPress: () => pick('library')},
      {text: 'Cancel', style: 'cancel'},
    ]);

  return (
    <View>
      <Why>Your photo helps us match you with your documents for verification.</Why>
      <View style={st.wrap}>
        <View style={[st.box, current && st.boxOk]}>
          {current ? <Image source={{uri: current}} style={st.img} /> : <Icon name="user" size={30} color="#6B6B70" />}
        </View>
        <View style={st.flex}>
          <Text style={st.t}>{current ? 'Looks good!' : 'Photo guidelines'}</Text>
          {['Plain light background', 'Face clearly visible, no sunglasses'].map(l => (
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

// "Profile photo" sheet: camera or gallery, with the old Profile's picker
// options (JPEG on iOS, quality 0.2). Hosted by the global Sheet host.
import React, {forwardRef, useImperativeHandle, useRef} from 'react';
import {StyleSheet, View} from 'react-native';
import * as ImagePicker from 'react-native-image-picker';
import {Icon, PressScale, Sheet, Text, colors, fonts} from '@ui';

const OPTIONS = {
  storageOptions: {skipBackup: true, path: 'images'},
  mediaType: 'photo',
  selectionLimit: 1,
  quality: 0.2,
};

function Choice({icon, label, onPress}) {
  return (
    <PressScale to={0.94} onPress={onPress} accessibilityRole="button" style={styles.ch}>
      <View style={styles.ci}>
        <Icon name={icon} size={26} color={colors.ink} />
      </View>
      <Text style={styles.cl}>{label}</Text>
    </PressScale>
  );
}

/** ref.open(). `onPicked(asset)` gets the chosen image. */
export const PhotoSheet = forwardRef(function PhotoSheet({onPicked}, ref) {
  const sheet = useRef(null);
  useImperativeHandle(ref, () => ({open: () => sheet.current?.present()}));

  const handle = res => {
    const asset = res?.didCancel ? null : res?.assets?.[0];
    if (asset) {
      sheet.current?.dismiss();
      onPicked(asset);
    }
  };
  const camera = () => ImagePicker.launchCamera(OPTIONS, handle);
  // Ask iOS for a JPEG rather than the original HEIC.
  const gallery = () => ImagePicker.launchImageLibrary({...OPTIONS, assetRepresentationMode: 'compatible'}, handle);

  return (
    <Sheet ref={sheet}>
      <Text variant="h3" center>
        Profile photo
      </Text>
      <View style={styles.row}>
        <Choice icon="camera" label="Camera" onPress={camera} />
        <Choice icon="image" label="Gallery" onPress={gallery} />
      </View>
    </Sheet>
  );
});

const styles = StyleSheet.create({
  row: {flexDirection: 'row', justifyContent: 'center', gap: 36, marginTop: 22, marginBottom: 6},
  ch: {alignItems: 'center', gap: 10},
  ci: {width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.whiteA(0.06), borderWidth: 1, borderColor: colors.borderStrong},
  cl: {fontFamily: fonts.semibold, fontSize: 13, color: colors.text},
});

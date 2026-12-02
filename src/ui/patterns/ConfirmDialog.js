import React from 'react';
import {Modal, Pressable, StyleSheet, View} from 'react-native';
import Animated, {ZoomIn} from 'react-native-reanimated';
import {colors, fonts} from '../theme';
import {Button} from '../primitives/Button';
import {Text} from '../primitives/Text';

/**
 * `.pw2`: centred confirm dialog (scrim tap = cancel).
 * `icon` is an element shown in the tinted disc; `tone` 'danger' tints it red.
 */
export function ConfirmDialog({visible, icon, tone = 'danger', title, message, cancelLabel = 'Cancel', confirmLabel = 'Yes', busy, onCancel, onConfirm}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <Pressable style={styles.scrim} onPress={busy ? undefined : onCancel} accessibilityLabel="Close">
        <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.dialog} onStartShouldSetResponder={() => true}>
          {icon ? <View style={[styles.disc, tone === 'danger' && styles.danger]}>{icon}</View> : null}
          <Text style={styles.title}>{title}</Text>
          {message ? (
            <Text variant="small" color="muted" center style={styles.text}>
              {message}
            </Text>
          ) : null}
          <View style={styles.btns}>
            <Button variant="ghost" title={cancelLabel} onPress={onCancel} disabled={busy} style={styles.flex} />
            <Button title={confirmLabel} onPress={onConfirm} loading={busy} style={styles.flex} />
          </View>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  scrim: {flex: 1, backgroundColor: 'rgba(5,5,7,0.65)', alignItems: 'center', justifyContent: 'center', padding: 24},
  dialog: {width: '100%', maxWidth: 310, paddingTop: 24, paddingHorizontal: 20, paddingBottom: 18, borderRadius: 28, backgroundColor: colors.glassMid, borderWidth: 1, borderColor: colors.whiteA(0.1), alignItems: 'center'},
  disc: {width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245,245,247,0.1)', marginBottom: 14},
  danger: {backgroundColor: 'rgba(255,120,110,0.12)'},
  title: {fontFamily: fonts.bold, fontSize: 18, color: colors.white, textAlign: 'center'},
  text: {marginTop: 6, lineHeight: 19},
  btns: {flexDirection: 'row', gap: 10, marginTop: 20, alignSelf: 'stretch'},
});

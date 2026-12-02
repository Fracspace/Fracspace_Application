import React, {forwardRef, useCallback} from 'react';
import {StyleSheet, View} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import BottomSheet, {BottomSheetBackdrop, BottomSheetModal, BottomSheetView} from '@gorhom/bottom-sheet';
import {colors, glassGradient, radii, spacing} from '../theme';

// `.sh` + `.scrim2` + `.grab2` from the boards, on top of @gorhom/bottom-sheet.
// Needs <SheetProvider> (BottomSheetModalProvider) above it; AppRoot adds it.

function SheetBackground({style}) {
  return (
    <View style={[style, styles.bg]}>
      <LinearGradient {...glassGradient} style={StyleSheet.absoluteFill} />
    </View>
  );
}

function Backdrop(props) {
  return <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.6} pressBehavior="close" />;
}

const common = {
  backgroundComponent: SheetBackground,
  handleIndicatorStyle: {width: 40, height: 5, borderRadius: 3, backgroundColor: colors.whiteA(0.18)},
  enableDynamicSizing: true,
  enablePanDownToClose: true,
};

/**
 * Modal sheet (withdraw, filters, confirmations). Open it with
 * `ref.current.present()` and close with `ref.current.dismiss()`.
 * Content sizes the sheet unless `snapPoints` is passed.
 */
export const Sheet = forwardRef(function Sheet({children, snapPoints, onDismiss, contentStyle}, ref) {
  const backdrop = useCallback(p => <Backdrop {...p} />, []);
  return (
    <BottomSheetModal ref={ref} {...common} snapPoints={snapPoints} enableDynamicSizing={!snapPoints} backdropComponent={backdrop} onDismiss={onDismiss}>
      <BottomSheetView style={[styles.content, contentStyle]}>{children}</BottomSheetView>
    </BottomSheetModal>
  );
});

/** Non-modal sheet that lives inside a screen (e.g. map + list). */
export const InlineSheet = forwardRef(function InlineSheet({children, snapPoints, index = 0, contentStyle}, ref) {
  return (
    <BottomSheet ref={ref} {...common} index={index} snapPoints={snapPoints} enableDynamicSizing={!snapPoints} enablePanDownToClose={false}>
      <BottomSheetView style={[styles.content, contentStyle]}>{children}</BottomSheetView>
    </BottomSheet>
  );
});

const styles = StyleSheet.create({
  bg: {
    overflow: 'hidden',
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  content: {paddingHorizontal: spacing.gutter, paddingBottom: 24},
});

import React, {forwardRef, useCallback, useContext, useEffect, useImperativeHandle, useRef, useState} from 'react';
import {BackHandler, StyleSheet, View} from 'react-native';
import {NavigationContext} from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import BottomSheet, {BottomSheetBackdrop, BottomSheetModal, BottomSheetView, useBottomSheetSpringConfigs} from '@gorhom/bottom-sheet';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, glassGradient, radii, spacing} from '../theme';

// `.sh` + `.scrim2` + `.grab2` from the boards, on top of @gorhom/bottom-sheet.
// Needs <SheetProvider> above it: src/app/UIProviders.js mounts one for the whole app.

function SheetBackground({style}) {
  return (
    <View style={[style, styles.bg]}>
      <LinearGradient {...glassGradient} style={StyleSheet.absoluteFill} />
    </View>
  );
}

function Backdrop(props) {
  // pressBehavior comes from Sheet (none while it can't be dismissed); it was
  // overridden here, so a tap above any sheet always closed it.
  return <BottomSheetBackdrop pressBehavior="close" {...props} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.6} />;
}

const common = {
  backgroundComponent: SheetBackground,
  // Sheet rises with the keyboard and returns to its own height when the
  // keyboard closes (without 'restore' it stayed tall and left a gap). The app
  // is edge-to-edge, so the window doesn't resize: keep the default adjustPan.
  keyboardBehavior: 'interactive',
  keyboardBlurBehavior: 'restore',
  handleIndicatorStyle: {width: 40, height: 5, borderRadius: 3, backgroundColor: colors.whiteA(0.18)},
  enableDynamicSizing: true,
  enablePanDownToClose: true,
};

/**
 * Modal sheet (withdraw, filters, confirmations). Open it with
 * `ref.current.present()` and close with `ref.current.dismiss()`.
 * Content sizes the sheet unless `snapPoints` is passed. `onOpen` fires once it
 * has settled open (focus inputs there, not with autoFocus).
 * `contentPanning={false}` stops the content from dragging the sheet (the
 * handle still does), so a list inside can scroll.
 */
export const Sheet = forwardRef(function Sheet({children, snapPoints, onDismiss, onOpen, dismissible = true, contentStyle, contentPanning = true}, ref) {
  const modal = useRef(null);
  const [open, setOpen] = useState(false);
  const backdrop = useCallback(p => <Backdrop {...p} pressBehavior={dismissible ? 'close' : 'none'} />, [dismissible]);
  const insets = useSafeAreaInsets();
  // Settles without the default spring's overshoot, so opening, resizing
  // between steps and rising with the keyboard all glide.
  const animationConfigs = useBottomSheetSpringConfigs({damping: 80, overshootClamping: true, restDisplacementThreshold: 0.1, restSpeedThreshold: 0.1, stiffness: 500});
  // The sheet host sits above navigation (UIProviders), so the screen
  // underneath can't see it. Without these, Android back navigated the screen
  // and the sheet stayed open on top of the next one.
  const navigation = useContext(NavigationContext);
  // True from present() until onDismiss. @gorhom 5.2.14: dismiss() on a sheet
  // that isn't shown leaves it "dismissing" for good, and it then ignores
  // present() (Withdraw did nothing after every other visit to Wallet). So a
  // sheet that isn't shown is never dismissed.
  const shown = useRef(false);
  const dismissIfShown = (...a) => {
    if (shown.current) {
      modal.current?.dismiss(...a);
    }
  };

  useImperativeHandle(ref, () => ({
    present: (...a) => {
      shown.current = true;
      modal.current?.present(...a);
    },
    dismiss: dismissIfShown,
    close: (...a) => modal.current?.close(...a),
    expand: (...a) => modal.current?.expand(...a),
    snapToIndex: (...a) => modal.current?.snapToIndex(...a),
  }));

  // Hardware back closes the sheet first (ignored while it can't be dismissed, e.g. submitting).
  useEffect(() => {
    if (!open) {
      return;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (dismissible) {
        dismissIfShown();
      }
      return true;
    });
    return () => sub.remove();
  }, [open, dismissible]);

  // Leaving the screen (tab switch, push, back) takes its sheet with it.
  useEffect(
    () =>
      navigation?.addListener?.('blur', () => {
        if (shown.current) {
          modal.current?.dismiss();
        }
      }),
    [navigation],
  );

  return (
    <BottomSheetModal
      ref={modal}
      {...common}
      enablePanDownToClose={dismissible}
      enableContentPanningGesture={contentPanning}
      animationConfigs={animationConfigs}
      snapPoints={snapPoints}
      enableDynamicSizing={!snapPoints}
      // A sheet never grows over the status bar: tall content stops 12pt below
      // it, and lists inside scroll instead (e.g. many bank accounts).
      topInset={insets.top + 12}
      backdropComponent={backdrop}
      onDismiss={() => {
        shown.current = false;
        setOpen(false);
        onDismiss?.();
      }}
      onChange={i => {
        setOpen(i >= 0);
        if (i >= 0) {
          onOpen?.();
        }
      }}>
      <BottomSheetView style={[styles.content, {paddingBottom: 24 + insets.bottom}, contentStyle]}>{children}</BottomSheetView>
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

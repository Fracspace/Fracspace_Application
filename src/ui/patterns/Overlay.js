// App-wide host for full-window overlays that must cover the tab bar but stay
// under sheets and toasts (e.g. Home's property peek ↔ full page, board `.pd`).
// Mounted once by src/app/UIProviders.js, inside the Sheet and Toast providers.
//
//   const overlay = useOverlay();
//   overlay.open('PropertyPeek', {list, index}, navigation);
//
// The view gets `{...params, onClose}`; it plays its own exit and then calls
// onClose. It renders with the opener's navigation context, so hooks such as
// useNavigation/useIsFocused work inside it. While the opener's screen is
// blurred (something pushed over it) the overlay is hidden, not unmounted, so
// going back shows it again where it was.
import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {NavigationContext} from '@react-navigation/native';

const OverlayCtx = createContext({open: () => {}, close: () => {}});

export const useOverlay = () => useContext(OverlayCtx);

export function OverlayProvider({views, children}) {
  const [cur, setCur] = useState(null);
  const [hidden, setHidden] = useState(false);

  const close = useCallback(() => {
    setCur(null);
    setHidden(false);
  }, []);
  const open = useCallback(
    (name, params, navigation) => {
      if (views?.[name]) {
        setHidden(false);
        setCur({name, params, navigation, key: Date.now()});
      }
    },
    [views],
  );

  const navigation = cur?.navigation;
  useEffect(() => {
    if (!navigation?.addListener) {
      return undefined;
    }
    const offBlur = navigation.addListener('blur', () => setHidden(true));
    const offFocus = navigation.addListener('focus', () => setHidden(false));
    return () => {
      offBlur();
      offFocus();
    };
  }, [navigation]);

  const value = useMemo(() => ({open, close}), [open, close]);
  const View_ = cur ? views[cur.name] : null;

  return (
    <OverlayCtx.Provider value={value}>
      {children}
      {View_ ? (
        <View style={[StyleSheet.absoluteFill, hidden && styles.hidden]} pointerEvents={hidden ? 'none' : 'box-none'}>
          <NavigationContext.Provider value={cur.navigation}>
            <View_ key={cur.key} {...cur.params} onClose={close} />
          </NavigationContext.Provider>
        </View>
      ) : null}
    </OverlayCtx.Provider>
  );
}

const styles = StyleSheet.create({
  hidden: {opacity: 0},
});

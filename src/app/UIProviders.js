// App-wide hosts for the new UI's bottom sheets, toasts and full-window
// overlays. Mounted once in App.js inside the NavigationContainer, so a sheet
// opened from any screen (tab screens included) draws above the floating tab
// bar. Overlays draw above the tab bar too, but under sheets and toasts.
import React from 'react';
import {SafeAreaProvider, initialWindowMetrics} from 'react-native-safe-area-context';
import {OverlayProvider, SheetProvider, ToastProvider} from '@ui';
import {PropertyPeek} from '@features/property';
import {useOnline} from '@services/net';
import {NEW_UI} from './config';

// Overlays opened by name with useOverlay().open(name, params, navigation).
const OVERLAYS = {PropertyPeek};

export default function UIProviders({children}) {
  if (!NEW_UI) {
    return children;
  }
  return <NewUIProviders>{children}</NewUIProviders>;
}

function NewUIProviders({children}) {
  // The offline screen covers toasts: hold them until it closes.
  const online = useOnline();
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <SheetProvider>
        <ToastProvider paused={!online}>
          <OverlayProvider views={OVERLAYS}>{children}</OverlayProvider>
        </ToastProvider>
      </SheetProvider>
    </SafeAreaProvider>
  );
}

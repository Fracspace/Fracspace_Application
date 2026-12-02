// App-wide hosts for the new UI's bottom sheets and toasts. Mounted once in
// App.js inside the NavigationContainer, so a sheet opened from any screen
// (tab screens included) draws above the floating tab bar.
import React from 'react';
import {SafeAreaProvider, initialWindowMetrics} from 'react-native-safe-area-context';
import {SheetProvider, ToastProvider} from '@ui';
import {NEW_UI} from './config';

export default function UIProviders({children}) {
  if (!NEW_UI) {
    return children;
  }
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <SheetProvider>
        <ToastProvider>{children}</ToastProvider>
      </SheetProvider>
    </SafeAreaProvider>
  );
}

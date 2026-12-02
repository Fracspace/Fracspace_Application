// Entry of the new UI, mounted in place of the legacy tab navigator when
// NEW_UI is on (see src/app/config.js and Screen/Navigation/NavigationStack.js).
// App.js still owns the outer providers: Redux, AppContext, gesture root,
// NavigationContainer, deep links, push notifications.
import React from 'react';
import {SheetProvider} from '@ui';
import {TabNavigator} from './navigation/TabNavigator';

export default function AppRoot() {
  return (
    <SheetProvider>
      <TabNavigator />
    </SheetProvider>
  );
}

// New screens that take over legacy routes when NEW_UI is on.
//
// Legacy navigators register routes as `component={uiScreen('Privacy', Privacy)}`:
// with NEW_UI off that is just the old component; with it on, the new screen
// answers the same route name, so every existing navigate('Privacy') call,
// push notification and deep link opens the new design.
import React from 'react';
import {SheetProvider, ToastProvider} from '@ui';
import {AboutScreen, PoliciesScreen, PrivacyDataScreen, PurchaseHistoryScreen} from '@features/profile';
import {NotificationsScreen} from '@features/notifications';
import {SavedScreen} from '@features/saved';
import {PostcardScreen} from '@features/postcard';
import {WalletScreen} from '@features/wallet';
import {CoOwnScreen, ExitScreen, InvestmentScreen, TransferScreen} from '@features/portfolio';
import {NEW_UI} from './config';

/**
 * Screens pushed on the root stack sit outside AppRoot, so each one gets the
 * sheet + toast providers itself.
 */
function withProviders(Screen, defaultParams) {
  function Wrapped(props) {
    const route = defaultParams ? {...props.route, params: {...defaultParams, ...props.route?.params}} : props.route;
    return (
      <SheetProvider>
        <ToastProvider>
          <Screen {...props} route={route} />
        </ToastProvider>
      </SheetProvider>
    );
  }
  Wrapped.displayName = `UI(${Screen.name})`;
  return Wrapped;
}

// Legacy route name → new screen.
const OVERRIDES = {
  TermsAndCondition: withProviders(PoliciesScreen, {tab: 'terms'}),
  Privacy: withProviders(PoliciesScreen, {tab: 'privacy'}),
  Aboutus: withProviders(AboutScreen),
  NotificationsScreen: withProviders(NotificationsScreen),
  Like: withProviders(SavedScreen),
  Blogs: withProviders(PostcardScreen),
  Owned: withProviders(CoOwnScreen), // Portfolio tab root
  Dashboard: withProviders(InvestmentScreen), // per-property, params {ownedProDetails}
  MonthlyInsight: withProviders(TransferScreen, {step: 'hub'}), // Exit & transfer hub
  Transfer: withProviders(TransferScreen, {step: 'choose'}),
  BookingHistory: withProviders(PurchaseHistoryScreen),
  WalletAmount: withProviders(WalletScreen), // inside the Wallet tab (verified users; others still see ProfileVerification)
};

/** The new screen for a legacy route when NEW_UI is on, else the legacy one. */
export function uiScreen(name, Legacy) {
  return (NEW_UI && OVERRIDES[name]) || Legacy;
}

// Routes that only exist in the new UI (registered on the root stack).
export const NEW_ROUTES = NEW_UI
  ? [
      {name: 'Policies', component: withProviders(PoliciesScreen)},
      {name: 'PrivacyData', component: withProviders(PrivacyDataScreen)},
      {name: 'Postcard', component: withProviders(PostcardScreen)},
      {name: 'ExitV2', component: withProviders(ExitScreen)},
    ]
  : [];

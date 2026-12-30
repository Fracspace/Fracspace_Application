// New screens that take over legacy routes when NEW_UI is on.
//
// Legacy navigators register routes as `component={uiScreen('Privacy', Privacy)}`:
// with NEW_UI off that is just the old component; with it on, the new screen
// answers the same route name, so every existing navigate('Privacy') call,
// push notification and deep link opens the new design.
import React from 'react';
import {AboutScreen, PoliciesScreen, PrivacyDataScreen, ProfileScreen, PurchaseHistoryScreen} from '@features/profile';
import {SiteVisitsScreen} from '@features/visits';
import {CompStayScreen} from '@features/compstay';
import {NotificationsScreen} from '@features/notifications';
import {SavedScreen} from '@features/saved';
import {PostcardScreen} from '@features/postcard';
import {WalletScreen, WithdrawalDetailScreen} from '@features/wallet';
import {BrandScreen, CoOwnScreen, DocumentScreen, ExitScreen, InvestmentScreen, TransferScreen} from '@features/portfolio';
import {ListingScreen, PhotoViewerScreen, PropertyScreen} from '@features/property';
import {BookScreen, BookingResultScreen} from '@features/book';
import {AltairaScreen} from '@features/altaira';
import {KycRoute} from '@features/kyc';
import {PassportScreen} from '@features/passport';
import {ListPropertyScreen} from '@features/listproperty';
import {MyPurchaseScreen, PurchaseAppPayScreen, PurchaseBankScreen, PurchaseDocumentScreen, PurchasePayScreen, PurchaseReceiptScreen, PurchaseResultScreen, withJourneySwitch} from '@features/journey';
import {NEW_UI} from './config';

/**
 * Applies default route params (e.g. which Policies tab to open). Sheets and
 * toasts are hosted once for the whole app by UIProviders (mounted in App.js),
 * so they draw above the tab bar.
 */
function withProviders(Screen, defaultParams) {
  if (!defaultParams) {
    return Screen;
  }
  function Wrapped(props) {
    return <Screen {...props} route={{...props.route, params: {...defaultParams, ...props.route?.params}}} />;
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
  PaidSuccessfully: withProviders(WithdrawalDetailScreen), // one withdrawal from Wallet → History, params {tranDetail}
  Home: withProviders(ListingScreen), // property listing (params {details} ignored: the list comes from Redux)
  Property: withProviders(PropertyScreen), // params {details, Id}
  Book: withProviders(BookScreen), // params {property, Id}; pays through the legacy PaymentPage
  PaymentSummary: withProviders(BookingResultScreen), // opened by the legacy PaymentPage after verify + record
  LableProperty: withProviders(AltairaScreen), // "Discover Altaira" (Home's Altaira tile)
  LablePropertyDis: withProviders(AltairaScreen), // params {data}
  IntroAnim: withProviders(AltairaScreen), // Android alias of LableProperty
  LabelsDescription: withProviders(AltairaScreen), // Android alias of LablePropertyDis
  Profile: withProviders(ProfileScreen), // Profile tab root (and the root-stack Profile route)
  SiteHistory: withProviders(SiteVisitsScreen), // params {site} optional; the screen loads the list itself
  Enquire: withProviders(CompStayScreen), // complimentary stay request, params {property: ownedItem} optional
  DisplayDoc: withProviders(DocumentScreen), // a PDF (agreement, profile documents), params {Link, title?}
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
      {name: 'PhotoViewer', component: withProviders(PhotoViewerScreen)}, // property photos, params {images, index, title}
      {name: 'Kyc', component: withProviders(KycRoute)}, // e-KYC from Profile (the Wallet tab hosts it for unverified users); old flow when switched off
      {name: 'Brand', component: withProviders(BrandScreen)}, // one portfolio card (Dreamscape / Fracspace), params {segment}
      {name: 'Passport', component: withProviders(PassportScreen)}, // Co-own Passport (Home's fracspace://passport, Portfolio's passport card)
      {name: 'ListProperty', component: withProviders(ListPropertyScreen)}, // List a Property, from Profile's card
      // Customer journey (My purchase). Entry points come in step 3; for now fracspace://purchase.
      {name: 'MyPurchase', component: withProviders(withJourneySwitch(MyPurchaseScreen))}, // params {caseId?}
      {name: 'PurchasePay', component: withProviders(withJourneySwitch(PurchasePayScreen))}, // params {caseId}
      {name: 'PurchaseAppPay', component: withProviders(withJourneySwitch(PurchaseAppPayScreen))}, // params {caseId, payment}
      {name: 'PurchaseBank', component: withProviders(withJourneySwitch(PurchaseBankScreen))}, // params {caseId}
      {name: 'PurchaseReceipt', component: withProviders(withJourneySwitch(PurchaseReceiptScreen))}, // params {caseId}
      {name: 'PurchaseResult', component: withProviders(withJourneySwitch(PurchaseResultScreen))}, // params {caseId, amount, reference, mode}
      {name: 'PurchaseDocument', component: withProviders(withJourneySwitch(PurchaseDocumentScreen))}, // params {documentId, title}
    ]
  : [];

/**
 * Routes that show a new (dark) screen when NEW_UI is on: their status bar
 * needs white icons. App.js passes this to the legacy status bar helper, whose
 * own list only knows the old screens (it gave the new Home black icons).
 */
export const NEW_UI_ROUTES = new Set(NEW_UI ? ['HomeV2', ...Object.keys(OVERRIDES), ...NEW_ROUTES.map(r => r.name)] : []);

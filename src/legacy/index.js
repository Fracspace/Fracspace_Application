// The only door from src/ into the old app (Screen/). Everything src/ needs
// from legacy code is re-exported here, so when a piece is rewritten only this
// file changes. Do not import from '../../Screen/…' anywhere else in src/.

// HTTP client ({success, message, data} unwrapping, auth headers, server clock)
export {request, ApiError, errText, serverNow, API_BASE} from '../../Screen/Version2_O/SpecialSection/api/client';

// App flags (GET /app/flags). Moves to src/services/flags when the Hub moves.
export {getFlag, subscribe as subscribeFlags, refresh as refreshFlags} from '../../Screen/flags/flagStore';
export {useFlag} from '../../Screen/flags/useFlag';

// Firebase analytics helpers
export {trackEvent, trackLead, trackScreen} from '../../Screen/utils/analytics';

// Session / user (email, profile, owned properties) lives in the old AppContext.
export {AppContext} from '../../Screen/Context/AppContext';

// Portfolio (Owned.js / Dashboard.js).
export {RentalData} from '../../Screen/Services/UserApi';

export {fetchProperties} from '../../Screen/redux/reducer/homeReducer';

// Launch splash pieces (the OTA "Updating" screen in src/services/ota sits on them).
export {LaunchBackdrop, LaunchLogo} from '../../Screen/components/LaunchSplash';

// Exit (Dashboard.js / MonthlyInsight.js): the question list. Everything else
// in exit, transfer, wallet, saved, notifications and purchase history uses
// /users/me token calls.
export {GetFeedbackFormForExit} from '../../Screen/Services/UserApi';
// Purchase history card rules.
export {
  BOOKING_STAGE,
  BOOKING_STATUS,
  normalizeBookingStatus,
  getBookingStageIndex,
  getRemainingCancellationDays,
  canCancelBooking,
} from '../../Screen/constants/bookingEnums';

// Property listing and detail (Home.js / Property.js).
export {PropertyDetailsById, UploadEnquiry} from '../../Screen/Services/UserApi';
export {videoSource} from '../../Screen/utils/videoSource';
export {refrerLink} from '../../Screen/redux/reducer/propertyReducer';

// BookFrac (Book.js → PaymentPage.js → PaymentSummaryScreen.js). The gateway
// page and its verify/record steps stay legacy; the new screens only start
// the payment and show the result.
export {PaymentPayU} from '../../Screen/Services/UserApi';
// In-app PayU CheckoutPro (the Stays helper; frac bookings pass their own hash signer).
export {openPayU} from '../../Screen/Version2_O/SpecialSection/StayReview/payu';
export {profileDetailsById, labelProperty} from '../../Screen/redux/reducer/propertyReducer';
export {trackPurchase, trackPaymentFailed, trackKycStep} from '../../Screen/utils/analytics';

// KYC photo step (developer builds only): the old uploadProfilePic, which has
// no token version yet. Logout and Delete Account stay the shared legacy hook,
// so the Home side menu and the new Profile behave the same.
export {ProfilePic} from '../../Screen/Services/UserApi';
export {default as useAccountActions} from '../../Screen/utils/useAccountActions';
// Push token upload: the call the old Home page made (see features/home/usePushToken).
export {updateFCMToken} from '../../Screen/Services/UserApi';
// The old document upload (ProfileVerification), redrawn dark in
// features/kyc/screens/DocumentsScreen: same endpoint, pickers and refresh.
export {Verification, ProfileDetails} from '../../Screen/Services/UserApi';
export {UPLOAD_PHOTO_OPTIONS} from '../../Screen/utils/photoPicker';
export {default as DocumentPicker} from '../../Screen/utils/documentPicker';

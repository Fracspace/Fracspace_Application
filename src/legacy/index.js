// The only door from src/ into the old app (Screen/). Everything src/ needs
// from legacy code is re-exported here, so when a piece is rewritten only this
// file changes. Do not import from '../../Screen/…' anywhere else in src/.

// HTTP client ({success, message, data} unwrapping, auth headers, server clock)
export {request, ApiError, errText, serverNow, API_BASE} from '../../Screen/Version2_O/SpecialSection/api/client';

// App flags (GET /app/flags). Moves to src/services/flags when the Hub moves.
export {getFlag, subscribe as subscribeFlags, refresh as refreshFlags} from '../../Screen/flags/flagStore';
export {useFlag} from '../../Screen/flags/useFlag';

// Firebase analytics helpers
export {trackEvent, trackScreen} from '../../Screen/utils/analytics';

// Session / user (email, profile, owned properties) lives in the old AppContext.
export {AppContext} from '../../Screen/Context/AppContext';

// Endpoints not yet moved to the shared client (old axios helpers, return {data}).
export {
  GetAllNotification,
  MonitorNotification,
  DeleteNotification,
  LikeData,
  Like as AddLike,
  DisLike,
} from '../../Screen/Services/UserApi';

// Wallet (same calls as Screen/Version2_O/WalletAmount.js).
export {
  GetWalletInfo,
  GetWalletTransaction,
  SendOtpForVerification,
  SendOtpForVerificationToEmail,
  VerifyOtp,
  VerifyOtpAndStoreMessageEmail,
  UploadBankData,
  SetPrimaryAccount,
  RequestForWithdrawal,
} from '../../Screen/Services/UserApi';

// Portfolio (Owned.js / Dashboard.js).
export {RentalData} from '../../Screen/Services/UserApi';
export {fetchProperties} from '../../Screen/redux/reducer/homeReducer';

// Exit, transfer (Dashboard.js / MonthlyInsight.js / Transfer.js) and purchase history (BookingHistory.js).
export {
  GetFeedbackFormForExit,
  SubmitFeedbackForm,
  SendConfirmationOTP,
  SendConfirmationOTPEmail,
  VerifyOtpAndStoreMessage,
  TransferPropertyOTP,
  TransferPropertyOTPVerify,
  TransferProperty,
  GetBookingDetails,
  GetBookingCancleedCoOwned,
} from '../../Screen/Services/UserApi';
export {profileDetails} from '../../Screen/redux/reducer/profileReducer';
export {
  BOOKING_STAGE,
  BOOKING_STATUS,
  normalizeBookingStatus,
  getBookingStageIndex,
  getRemainingCancellationDays,
  canCancelBooking,
} from '../../Screen/constants/bookingEnums';

// Property listing and detail (Home.js / Property.js).
export {PropertyDetailsById, SiteVisit, UploadEnquiry} from '../../Screen/Services/UserApi';
export {videoSource} from '../../Screen/utils/videoSource';
export {refrerLink} from '../../Screen/redux/reducer/propertyReducer';

// BookFrac (Book.js → PaymentPage.js → PaymentSummaryScreen.js). The gateway
// page and its verify/record steps stay legacy; the new screens only start
// the payment and show the result.
export {PaymentPayU} from '../../Screen/Services/UserApi';
export {profileDetailsById, labelProperty} from '../../Screen/redux/reducer/propertyReducer';
export {trackPurchase, trackPaymentFailed} from '../../Screen/utils/analytics';

// Profile tab, site visits, complimentary stays (Profile.js / SiteHistory.js /
// Enquire.js). Logout and Delete Account stay the shared legacy hook, so the
// Home side menu and the new Profile behave the same.
export {ProfileDetails, ProfilePic, SiteVisitHistory, StayBooking} from '../../Screen/Services/UserApi';
export {default as useAccountActions} from '../../Screen/utils/useAccountActions';

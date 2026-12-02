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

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

// Tab stacks the new tab bar still hosts until each tab is redesigned.
export {default as LegacyHomeStack} from '../../Screen/Navigation/HomeStack';
export {default as LegacyWalletTab} from '../../Screen/Navigation/VerificationOrWallet';
export {default as LegacyHubStack} from '../../Screen/Navigation/SpecialSectionStack';
export {default as LegacyPortfolioStack} from '../../Screen/Navigation/DashboardStack';
export {default as LegacyProfileStack} from '../../Screen/Navigation/ProfileStack';

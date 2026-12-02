// Legacy tab stacks the new tab bar still hosts until each tab is redesigned.
// Kept apart from index.js: these stacks import src/app/screens, so anything
// features import must not load them (import cycle).
export {default as LegacyHomeStack} from '../../Screen/Navigation/HomeStack';
export {default as LegacyWalletTab} from '../../Screen/Navigation/VerificationOrWallet';
export {default as LegacyHubStack} from '../../Screen/Navigation/SpecialSectionStack';
export {default as LegacyPortfolioStack} from '../../Screen/Navigation/DashboardStack';
export {default as LegacyProfileStack} from '../../Screen/Navigation/ProfileStack';


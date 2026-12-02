// Tab route names. They match the legacy tab navigator (Screen/Navigation/
// BottomNavigation.js) so every existing navigate('HomeStack', …) call, push
// notification and deep link keeps working while tabs move over one by one.
//
// `roots`: the screens inside the tab where the tab bar shows (it hides on
// pushed detail screens), same as BottomNavi's TAB_ROUTE_MAP.

export const TABS = [
  {name: 'HomeStack', label: 'Home', icon: 'home', screen: null, roots: ['HomeV2', 'HomePage', 'Home']},
  {
    name: 'VerificationOrWallet',
    label: 'Wallet',
    icon: 'wallet',
    screen: null,
    roots: ['VerificationOrWallet', 'ProfileVerification', 'WalletStack', 'WalletAmount'],
  },
  {name: 'SpecialSectionStack', label: 'Stays', centre: true, screen: 'Hub', roots: ['Hub']},
  {name: 'DashboardStack', label: 'Portfolio', icon: 'portfolio', screen: 'Owned', roots: ['Owned']},
  {name: 'ProfileStack', label: 'Profile', icon: 'profile', screen: 'Profile', roots: ['Profile']},
];

// Screens of the new UI, so navigate() calls use constants, not strings.
export const ROUTES = {
  homeV2: 'HomeV2',
};

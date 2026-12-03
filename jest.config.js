module.exports = {
  preset: 'react-native',
  // Also transform the libraries whose jest mocks ship as ESM/TS (used by the
  // KYC screen tests): Reanimated, Worklets, Gorhom bottom sheet.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|react-native-reanimated|react-native-worklets|@gorhom)/)',
  ],
};

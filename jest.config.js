module.exports = {
  preset: 'react-native',
  setupFiles: ['<rootDir>/jest/setup.js'],
  // Also transform the libraries whose jest mocks ship as ESM/TS (used by the
  // KYC screen tests): Reanimated, Worklets, Gorhom bottom sheet.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|react-native-reanimated|react-native-worklets|@gorhom)/)',
  ],
  // Session worktrees live in .claude/worktrees: without this Jest runs their
  // copies of every test too (and warns about a duplicate package name).
  modulePathIgnorePatterns: ['<rootDir>/.claude/'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/.claude/'],
};

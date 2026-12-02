// Folder rules for the new UI in src/ (see src/README.md).
const legacy = {group: ['**/Screen/**', '../../Screen/*'], message: 'Import legacy code through @legacy/index only.'};
const crossLayer = names => ({group: names, message: 'src/ui is the design system: it must not depend on app code.'});

module.exports = {
  root: true,
  extends: '@react-native',
  overrides: [
    {
      files: ['src/**/*.js'],
      excludedFiles: ['src/legacy/**'],
      rules: {'no-restricted-imports': ['error', {patterns: [legacy]}]},
    },
    {
      files: ['src/ui/**/*.js'],
      rules: {
        'no-restricted-imports': ['error', {patterns: [legacy, crossLayer(['@features/*', '@services/*', '@sdui', '@sdui/*', '@app/*', '@legacy/*', '@store/*'])]}],
      },
    },
    {
      files: ['src/features/*/**/*.js'],
      rules: {
        'no-restricted-imports': [
          'error',
          {patterns: [legacy, {group: ['@features/*/*'], message: "Import another feature through its index ('@features/<name>') only."}]},
        ],
      },
    },
  ],
};

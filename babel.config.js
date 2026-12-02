module.exports = api => {
  // Release bundles (Gradle/Xcode builds and Stallion OTA) are built with
  // BABEL_ENV=production. Strip console.* there: the app logs auth tokens, FCM
  // tokens, email, bank details and payment payloads, and release logs are
  // readable on the device.
  const isProduction = api.env('production');
  return {
    presets: ['module:@react-native/babel-preset'],
    plugins: [
      ...(isProduction ? ['transform-remove-console'] : []),
      // Short imports for the new UI in src/ (keep in sync with tsconfig.json paths).
      [
        'module-resolver',
        {
          root: ['.'],
          extensions: ['.ios.js', '.android.js', '.js', '.jsx', '.ts', '.tsx', '.json'],
          alias: {
            '@app': './src/app',
            '@ui': './src/ui',
            '@sdui': './src/sdui',
            '@features': './src/features',
            '@services': './src/services',
            '@legacy': './src/legacy',
            '@store': './src/store',
            '@hooks': './src/hooks',
            '@utils': './src/utils',
            '@assets': './src/assets',
          },
        },
      ],
      // Must stay last.
      'react-native-reanimated/plugin',
    ],
  };
};

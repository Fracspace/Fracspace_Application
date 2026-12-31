const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://facebook.github.io/metro/docs/configuration
 *
 * @type {import('metro-config').MetroConfig}
 */
// `bundle` (release builds, OTA) and the dev server keep separate caches. The
// server can transform files with dev=false but without NODE_ENV=production,
// which leaves console.log in them (babel.config.js); a release bundle must
// never pick those up.
const config = {
  cacheVersion: process.argv.includes('bundle') ? 'bundle' : 'server',
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);

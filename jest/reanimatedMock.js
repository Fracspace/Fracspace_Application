// Reanimated's own jest mock plus the few hooks src/ui uses that it leaves out.
// Use in a test: jest.mock('react-native-reanimated', () => require('../jest/reanimatedMock'));
const mock = require('react-native-reanimated/mock');

module.exports = {
  ...mock,
  useReducedMotion: () => true,
  useAnimatedReaction: () => {},
  cancelAnimation: () => {},
};

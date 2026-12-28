// Live status for the admin dashboard: the record's rules (presenceRecord.js)
// and the start / screen / action / stop flow (presence.js) with Firebase mocked.
import {
  actionName,
  canRetry,
  deviceBlock,
  fullRecord,
  offlineRecord,
  RETRY_AFTER_MS,
  screenName,
  stateFor,
  uidOf,
} from '../Screen/utils/presenceRecord';

// ---- Firebase / storage / network mocks
const mockCalls = [];
let mockConnectedCb = null;
let mockUser = null;
const mockStatusRef = {
  update: jest.fn(v => (mockCalls.push(['update', v]), Promise.resolve())),
  remove: jest.fn(() => (mockCalls.push(['remove']), Promise.resolve())),
  onDisconnect: jest.fn(() => ({
    update: jest.fn(v => (mockCalls.push(['onDisconnect.update', v]), Promise.resolve())),
    cancel: jest.fn(() => (mockCalls.push(['onDisconnect.cancel']), Promise.resolve())),
  })),
};
const mockConnectedRef = {
  on: jest.fn((_, cb) => ((mockConnectedCb = cb), cb)),
  off: jest.fn(() => (mockConnectedCb = null)),
};
const mockRefs = [];
jest.mock('@react-native-firebase/database', () => ({
  firebase: {
    app: () => ({
      database: () => ({ref: p => (mockRefs.push(p), p === '.info/connected' ? mockConnectedRef : mockStatusRef)}),
    }),
    database: {ServerValue: {TIMESTAMP: 'TS'}},
  },
}));
const mockSignIn = jest.fn(async () => {
  mockUser = {uid: 'u1'};
});
const mockSignOut = jest.fn(async () => {
  mockCalls.push(['signOut']);
  mockUser = null;
});
jest.mock('@react-native-firebase/auth', () => () => ({
  get currentUser() {
    return mockUser;
  },
  signInWithCustomToken: (...a) => mockSignIn(...a),
  signOut: (...a) => mockSignOut(...a),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn(async () => '"jwt"')}));
const mockGet = jest.fn();
jest.mock('../Screen/utils/config/api', () => ({get: (...a) => mockGet(...a)}));
jest.mock('../Screen/Context/AppContext', () => ({AppContext: require('react').createContext({})}));
jest.mock('react-native-device-info', () => ({getModel: () => 'Pixel 8', getVersion: () => '2.4.0'}));

const presence = require('../Screen/utils/presence');
const flush = () => new Promise(r => setImmediate(r));

describe('presence record', () => {
  it('trims screens and ignores unknown actions', () => {
    expect(screenName('PropertyDetails')).toBe('PropertyDetails');
    expect(screenName('x'.repeat(90))).toHaveLength(80);
    expect(screenName('')).toBeNull();
    expect(screenName(undefined)).toBeNull();
    expect(actionName('purchase')).toBe('purchase');
    expect(actionName('share')).toBeNull();
  });

  it('maps app state and device', () => {
    expect(stateFor('active')).toBe('active');
    expect(stateFor('background')).toBe('away');
    expect(stateFor('inactive')).toBe('away');
    expect(deviceBlock('android', 'Pixel 8', '2.4.0')).toEqual({platform: 'android', model: 'Pixel 8', appVersion: '2.4.0'});
    expect(deviceBlock('web', 'x', '1')).toBeNull();
    expect(deviceBlock('ios', 'y'.repeat(50), '')).toEqual({platform: 'ios', model: 'y'.repeat(40)});
  });

  it('builds a full record with no undefined values', () => {
    const rec = fullRecord({appState: 'active', screen: undefined, action: 'nope', device: null}, 'TS');
    expect(rec).toEqual({online: true, state: 'active', lastSeen: 'TS'});
    expect(fullRecord({appState: 'background', screen: 'Home', action: 'lead', device: {platform: 'ios'}}, 'TS')).toEqual({
      online: true,
      state: 'away',
      lastSeen: 'TS',
      currentScreen: 'Home',
      currentAction: 'lead',
      device: {platform: 'ios'},
    });
    expect(offlineRecord('TS')).toEqual({online: false, state: 'offline', lastSeen: 'TS'});
  });

  it('reads the uid and the retry window', () => {
    expect(uidOf({_id: 'abc'})).toBe('abc');
    expect(uidOf({_id: 42})).toBe('42');
    expect(uidOf({})).toBeNull();
    expect(uidOf(null)).toBeNull();
    expect(canRetry(0, 5)).toBe(true);
    expect(canRetry(1000, 1000 + RETRY_AFTER_MS - 1)).toBe(false);
    expect(canRetry(1000, 1000 + RETRY_AFTER_MS)).toBe(true);
  });
});

describe('presence flow', () => {
  beforeEach(async () => {
    await presence.stopPresence();
    mockCalls.length = 0;
    mockRefs.length = 0;
    mockUser = null;
    jest.clearAllMocks();
  });

  it('signs in with the backend token, then writes onDisconnect before the record', async () => {
    mockGet.mockResolvedValueOnce({data: {success: true, firebaseToken: 'ft'}});
    presence.presenceScreen('HomeScreen');
    await presence.startPresence('u1');
    expect(mockGet).toHaveBeenCalledWith('users/firebase-token', expect.objectContaining({
      headers: expect.objectContaining({Authorization: 'Bearer jwt'}),
    }));
    expect(mockSignIn).toHaveBeenCalledWith('ft');
    expect(mockRefs).toContain('status/u1');
    await mockConnectedCb({val: () => true});
    expect(mockCalls.map(c => c[0])).toEqual(['onDisconnect.update', 'update']);
    expect(mockCalls[1][1]).toMatchObject({online: true, currentScreen: 'HomeScreen', device: {platform: expect.any(String)}});

    mockCalls.length = 0;
    presence.presenceScreen('HomeScreen'); // same screen: no write
    presence.presenceScreen('PropertyDetails');
    presence.presenceAction('checkout_started');
    presence.presenceAction('unknown');
    expect(mockCalls).toEqual([
      ['update', {currentScreen: 'PropertyDetails', lastSeen: 'TS'}],
      ['update', {currentAction: 'checkout_started', lastSeen: 'TS'}],
    ]);
  });

  it('skips the backend when Firebase is already signed in as this user', async () => {
    mockUser = {uid: 'u1'};
    await presence.startPresence('u1');
    expect(mockGet).not.toHaveBeenCalled();
    expect(mockRefs).toContain('status/u1');
  });

  it('writes nothing when the token endpoint is missing', async () => {
    mockGet.mockRejectedValueOnce(Object.assign(new Error('404'), {response: {status: 404}}));
    await presence.startPresence('u1');
    expect(mockRefs).toEqual([]);
    presence.presenceScreen('Wallet');
    expect(mockCalls).toEqual([]);
  });

  it('logout cancels onDisconnect, removes the record, then signs out', async () => {
    mockUser = {uid: 'u1'};
    await presence.startPresence('u1');
    mockCalls.length = 0;
    await presence.stopPresence();
    expect(mockCalls.map(c => c[0])).toEqual(['onDisconnect.cancel', 'remove', 'signOut']);
    presence.presenceScreen('NewLogin');
    expect(mockCalls).toHaveLength(3);
  });

  it('a logout during a slow start leaves nothing behind', async () => {
    let release;
    mockGet.mockReturnValueOnce(new Promise(r => (release = r)));
    const p = presence.startPresence('u1');
    await flush();
    await presence.stopPresence();
    release({data: {success: true, firebaseToken: 'ft'}});
    await p;
    expect(mockSignIn).not.toHaveBeenCalled();
    expect(mockRefs).toEqual([]);
  });
});

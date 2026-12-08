let mockEmit;
let mockRefreshState;
jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: fn => {
    mockEmit = fn;
    return () => {};
  },
  refresh: () => Promise.resolve(mockRefreshState),
}));

const net = require('../index');

const ON = {isConnected: true, isInternetReachable: true};
const OFF = {isConnected: false, isInternetReachable: false};
const NO_INTERNET = {isConnected: true, isInternetReachable: false};
const UNKNOWN = {isConnected: true, isInternetReachable: null};

describe('isOfflineState', () => {
  it('counts Wi-Fi without internet as offline', () => {
    expect(net.isOfflineState(NO_INTERNET)).toBe(true);
    expect(net.isOfflineState(OFF)).toBe(true);
  });
  it('counts connected and not-yet-checked as online', () => {
    expect(net.isOfflineState(ON)).toBe(false);
    expect(net.isOfflineState(UNKNOWN)).toBe(false);
    expect(net.isOfflineState(null)).toBe(false);
  });
});

describe('online state', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    mockEmit(ON);
    jest.useRealTimers();
  });

  it('reports offline only after the grace period', () => {
    const back = jest.fn();
    const stop = net.onReconnect(back);
    mockEmit(OFF);
    jest.advanceTimersByTime(net.OFFLINE_AFTER_MS - 1);
    expect(net.isOnline()).toBe(true);
    jest.advanceTimersByTime(1);
    expect(net.isOnline()).toBe(false);
    mockEmit(ON);
    expect(net.isOnline()).toBe(true);
    expect(back).toHaveBeenCalledTimes(1);
    stop();
  });

  it('ignores a short drop (network switch) and fires no reconnect', () => {
    const back = jest.fn();
    const stop = net.onReconnect(back);
    mockEmit(OFF);
    jest.advanceTimersByTime(800);
    mockEmit(ON);
    jest.advanceTimersByTime(net.OFFLINE_AFTER_MS);
    expect(net.isOnline()).toBe(true);
    expect(back).not.toHaveBeenCalled();
    stop();
  });

  it('recheck() says whether the phone is online', async () => {
    mockEmit(NO_INTERNET);
    jest.advanceTimersByTime(net.OFFLINE_AFTER_MS);
    mockRefreshState = NO_INTERNET;
    await expect(net.recheck()).resolves.toBe(false);
    expect(net.isOnline()).toBe(false);
    mockRefreshState = ON;
    await expect(net.recheck()).resolves.toBe(true);
    expect(net.isOnline()).toBe(true);
  });
});

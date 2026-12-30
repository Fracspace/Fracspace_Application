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
    jest.advanceTimersByTime(net.offlineDelay(NO_INTERNET));
    mockRefreshState = NO_INTERNET;
    await expect(net.recheck()).resolves.toBe(false);
    expect(net.isOnline()).toBe(false);
    mockRefreshState = ON;
    await expect(net.recheck()).resolves.toBe(true);
    expect(net.isOnline()).toBe(true);
  });

  it('iOS: one failed Google check on a connected network waits for the re-check', () => {
    expect(net.offlineDelay(NO_INTERNET, 'ios')).toBe(net.IOS_NO_INTERNET_AFTER_MS);
    expect(net.offlineDelay(OFF, 'ios')).toBe(net.OFFLINE_AFTER_MS);
    expect(net.offlineDelay(NO_INTERNET, 'android')).toBe(net.OFFLINE_AFTER_MS);
    const back = jest.fn();
    const stop = net.onReconnect(back);
    mockEmit(NO_INTERNET);
    jest.advanceTimersByTime(net.offlineDelay(NO_INTERNET) - 1);
    mockEmit(ON); // the re-check 5s later passed
    expect(net.isOnline()).toBe(true);
    expect(back).not.toHaveBeenCalled();
    stop();
  });

  it('a network dropping during that wait shortens it', () => {
    mockEmit(NO_INTERNET);
    jest.advanceTimersByTime(500);
    mockEmit(OFF);
    jest.advanceTimersByTime(net.OFFLINE_AFTER_MS);
    expect(net.isOnline()).toBe(false);
  });

  it('more offline events do not restart the wait', () => {
    mockEmit(OFF);
    jest.advanceTimersByTime(1000);
    mockEmit(OFF);
    jest.advanceTimersByTime(1000);
    expect(net.isOnline()).toBe(false);
  });

  it('while offline, a just-joined network stays offline until its check passes', () => {
    const back = jest.fn();
    const stop = net.onReconnect(back);
    mockEmit(OFF);
    jest.advanceTimersByTime(net.OFFLINE_AFTER_MS);
    mockEmit(UNKNOWN);
    expect(net.isOnline()).toBe(false);
    mockEmit(NO_INTERNET); // Wi-Fi without internet: still offline, no reload
    jest.advanceTimersByTime(net.UNKNOWN_ONLINE_AFTER_MS);
    expect(net.isOnline()).toBe(false);
    mockEmit(UNKNOWN);
    mockEmit(ON);
    expect(net.isOnline()).toBe(true);
    expect(back).toHaveBeenCalledTimes(1);
    stop();
  });

  it('an unchecked network counts as online if no answer ever comes', () => {
    mockEmit(OFF);
    jest.advanceTimersByTime(net.OFFLINE_AFTER_MS);
    mockEmit(UNKNOWN);
    jest.advanceTimersByTime(net.UNKNOWN_ONLINE_AFTER_MS);
    expect(net.isOnline()).toBe(true);
  });
});

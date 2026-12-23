/* eslint-env jest */
// OTA on the first open: a Stallion download that starts right after launch
// holds the app on an "Updating" screen and restarts into the new bundle;
// late, slow, failed or link-opened launches carry on (update next cold start).
import React from 'react';
import {act, create} from 'react-test-renderer';

const mockListeners = new Set();
jest.mock('react-native-stallion', () => ({
  addEventListener: fn => mockListeners.add(fn),
  removeEventListener: fn => mockListeners.delete(fn),
  sync: jest.fn(),
  restart: jest.fn(),
}));
jest.mock('@legacy/index', () => {
  const {View} = require('react-native');
  return {LaunchBackdrop: ({children}) => <View>{children}</View>, LaunchLogo: () => null};
});

const Stallion = require('react-native-stallion');
const {INITIAL, MAX_DOWNLOAD_MS, START_WINDOW_MS, isUpdating, otaReducer} = require('../src/services/ota/logic');
const {LaunchUpdate} = require('../src/services/ota/LaunchUpdate');
const launch = require('../src/services/launch');

const ev = (type, extra) => ({type: 'stallion', data: {type, ...extra}});
const run = actions => actions.reduce(otaReducer, INITIAL);

describe('otaReducer', () => {
  it('download started → progress → complete → restart', () => {
    const s = run([ev('DOWNLOAD_STARTED_PROD'), ev('DOWNLOAD_PROGRESS_PROD', {progress: '0.4'})]);
    expect(s).toEqual({phase: 'downloading', progress: 0.4});
    expect(isUpdating(s)).toBe(true);
    expect(otaReducer(s, ev('DOWNLOAD_COMPLETE_PROD')).phase).toBe('restarting');
  });

  it('a resumed download (progress only, in percent) still counts', () => {
    expect(run([ev('DOWNLOAD_PROGRESS_PROD', {payload: {progress: 55}})])).toEqual({phase: 'downloading', progress: 0.55});
  });

  it('no download within the start window: carry on', () => {
    const s = run([{type: 'startTimeout'}]);
    expect(s.phase).toBe('done');
    // A download that starts later never takes over the screen.
    expect(otaReducer(s, ev('DOWNLOAD_STARTED_PROD')).phase).toBe('done');
    expect(otaReducer(s, ev('DOWNLOAD_COMPLETE_PROD')).phase).toBe('done');
  });

  it('the start window does not end a download under way', () => {
    expect(run([ev('DOWNLOAD_STARTED_PROD'), {type: 'startTimeout'}]).phase).toBe('downloading');
  });

  it('a slow or failed download lets the person in', () => {
    expect(run([ev('DOWNLOAD_STARTED_PROD'), {type: 'downloadTimeout'}]).phase).toBe('done');
    expect(run([ev('DOWNLOAD_STARTED_PROD'), ev('DOWNLOAD_ERROR_PROD')]).phase).toBe('done');
    expect(run([ev('SYNC_ERROR_PROD')]).phase).toBe('done');
  });

  it('a deep link or push launch never restarts', () => {
    expect(run([ev('DOWNLOAD_STARTED_PROD'), {type: 'linked'}, ev('DOWNLOAD_COMPLETE_PROD')]).phase).toBe('done');
  });

  it('restarting is final; other events are ignored', () => {
    const s = run([ev('DOWNLOAD_COMPLETE_PROD')]);
    expect(otaReducer(s, {type: 'linked'})).toBe(s);
    expect(run([ev('INSTALLED_PROD')])).toEqual(INITIAL);
  });
});

describe('LaunchUpdate', () => {
  const emit = data => act(() => mockListeners.forEach(fn => fn(data)));
  let tree;
  beforeEach(() => {
    jest.useFakeTimers();
    global.__DEV__ = false;
    launch._reset();
    mockListeners.clear();
    Stallion.sync.mockClear();
    Stallion.restart.mockClear();
  });
  afterEach(() => {
    act(() => tree?.unmount());
    jest.useRealTimers();
    global.__DEV__ = true;
  });
  const mount = () => act(() => {
    tree = create(<LaunchUpdate />);
  });
  const text = () => tree.root.findAll(n => typeof n.props.children === 'string').map(n => n.props.children).join('|');

  it('syncs at launch and shows nothing without an update', () => {
    mount();
    expect(Stallion.sync).toHaveBeenCalledTimes(1);
    expect(tree.toJSON()).toBeNull();
    act(() => jest.advanceTimersByTime(START_WINDOW_MS));
    expect(tree.toJSON()).toBeNull();
    expect(launch.getLaunchState().blocks).not.toContain('ota');
  });

  it('covers the app while downloading, then restarts', () => {
    mount();
    emit({type: 'DOWNLOAD_STARTED_PROD'});
    expect(text()).toContain('Updating to the latest version');
    expect(launch.getLaunchState().blocks).toContain('ota');
    emit({type: 'DOWNLOAD_COMPLETE_PROD'});
    expect(Stallion.restart).toHaveBeenCalledTimes(1);
  });

  it('gives up after the cap and lets the person in', () => {
    mount();
    emit({type: 'DOWNLOAD_STARTED_PROD'});
    act(() => jest.advanceTimersByTime(MAX_DOWNLOAD_MS));
    expect(tree.toJSON()).toBeNull();
    emit({type: 'DOWNLOAD_COMPLETE_PROD'});
    expect(Stallion.restart).not.toHaveBeenCalled();
  });

  it('never restarts a launch opened by a link', () => {
    launch.noteLinkOpen('push');
    mount();
    emit({type: 'DOWNLOAD_STARTED_PROD'});
    emit({type: 'DOWNLOAD_COMPLETE_PROD'});
    expect(tree.toJSON()).toBeNull();
    expect(Stallion.restart).not.toHaveBeenCalled();
  });

  it('does nothing in development', () => {
    global.__DEV__ = true;
    mount();
    expect(Stallion.sync).not.toHaveBeenCalled();
    emit({type: 'DOWNLOAD_COMPLETE_PROD'});
    expect(Stallion.restart).not.toHaveBeenCalled();
  });
});

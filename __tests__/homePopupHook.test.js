// When the Home popup shows (features/home/popupHooks.js): after the splash,
// online, not on a link/push launch, once its media has downloaded, and at
// most once per launch.
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {Image} from 'react-native';

jest.mock('../src/features/home/api', () => ({fetchPopups: jest.fn()}));
jest.mock('../src/services/storage', () => ({readJSON: jest.fn(() => Promise.resolve(null)), writeJSON: jest.fn(() => Promise.resolve())}));
jest.mock('../src/services/analytics', () => ({trackEvent: jest.fn()}));
jest.mock('../src/hooks/useSession', () => ({useSession: () => ({email: 'a@x.com'})}));
let mockOnline = true;
jest.mock('../src/services/net', () => ({useOnline: () => mockOnline}));

const POPUP = {
  id: 'p1',
  version: 1,
  frequency: 'once',
  title: 'Hello',
  media: {type: 'image', url: 'https://cdn.fracspace.com/a.jpg', aspect: '4:5'},
  cta: {label: 'Open', action: 'fracspace://listing'},
};
const RESPONSE = {screen: 'home', version: 1, nextChangeAt: null, popups: [POPUP], refreshAfterSec: 300, serverTime: new Date().toISOString()};

import * as api from '../src/features/home/api';
import * as storage from '../src/services/storage';
import * as analytics from '../src/services/analytics';
import * as launch from '../src/services/launch';
import {_resetPopupLaunch, useHomePopup} from '../src/features/home/popupHooks';

function load() {
  jest.clearAllMocks();
  launch._reset();
  _resetPopupLaunch();
}

function mount(focused = true) {
  const out = {};
  function Probe({f}) {
    Object.assign(out, useHomePopup(f));
    return null;
  }
  let r;
  act(() => {
    r = TestRenderer.create(<Probe f={focused} />);
  });
  return {out, update: f => act(() => r.update(<Probe f={f} />)), unmount: () => act(() => r.unmount())};
}

async function settle() {
  await act(async () => {
    jest.advanceTimersByTime(1300);
  });
  for (let i = 0; i < 6; i++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

beforeEach(() => {
  jest.useFakeTimers();
  mockOnline = true;
  load();
  api.fetchPopups.mockResolvedValue(RESPONSE);
  Image.prefetch = jest.fn(() => Promise.resolve(true));
});
afterEach(() => {
  jest.useRealTimers();
});

test('waits for the splash, then shows once and records it', async () => {
  const m = mount();
  await settle();
  expect(api.fetchPopups).not.toHaveBeenCalled();
  act(() => launch.setLaunchBlock('splash', false));
  await settle();
  expect(m.out.popup?.id).toBe('p1');
  expect(storage.writeJSON).toHaveBeenCalledWith('homePopupsSeen:v1:a@x.com', {'p1@1': expect.objectContaining({shows: 1})});
  expect(analytics.trackEvent).toHaveBeenCalledWith('home_popup_shown', expect.objectContaining({popup_id: 'p1'}));
  act(() => m.out.close('close'));
  expect(m.out.popup).toBeNull();
  await settle();
  expect(api.fetchPopups).toHaveBeenCalledTimes(1); // one per launch
  m.unmount();
});

test('never on a link or push launch', async () => {
  act(() => {
    launch.noteLinkOpen('notification');
    launch.setLaunchBlock('splash', false);
  });
  const m = mount();
  await settle();
  expect(api.fetchPopups).not.toHaveBeenCalled();
  expect(m.out.popup).toBeNull();
  m.unmount();
});

test('never offline or over the update popup', async () => {
  mockOnline = false;
  act(() => launch.setLaunchBlock('splash', false));
  const m = mount();
  await settle();
  expect(api.fetchPopups).not.toHaveBeenCalled();
  m.unmount();

  mockOnline = true;
  act(() => launch.setLaunchBlock('update', true));
  const n = mount();
  await settle();
  expect(api.fetchPopups).not.toHaveBeenCalled();
  n.unmount();
});

test('media that fails to download → nothing shows, nothing recorded', async () => {
  Image.prefetch = jest.fn(() => Promise.reject(new Error('404')));
  act(() => launch.setLaunchBlock('splash', false));
  const m = mount();
  await settle();
  expect(m.out.popup).toBeNull();
  expect(storage.writeJSON).not.toHaveBeenCalled();
  expect(analytics.trackEvent).toHaveBeenCalledWith('home_popup_media_fail', expect.objectContaining({popup_id: 'p1'}));
  m.unmount();
});

test('already seen (once) → nothing', async () => {
  storage.readJSON.mockResolvedValueOnce({'p1@1': {shows: 1, lastShownAt: Date.now()}});
  act(() => launch.setLaunchBlock('splash', false));
  const m = mount();
  await settle();
  expect(m.out.popup).toBeNull();
  m.unmount();
});

test('not while Home is out of focus; closes if Home loses focus', async () => {
  act(() => launch.setLaunchBlock('splash', false));
  const m = mount(false);
  await settle();
  expect(api.fetchPopups).not.toHaveBeenCalled();
  m.update(true);
  await settle();
  expect(m.out.popup?.id).toBe('p1');
  m.update(false);
  expect(m.out.popup).toBeNull();
  expect(analytics.trackEvent).toHaveBeenCalledWith('home_popup_dismiss', expect.objectContaining({how: 'away'}));
  m.unmount();
});

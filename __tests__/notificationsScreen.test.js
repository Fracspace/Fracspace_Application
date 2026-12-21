// Notifications screen: "Delete all read" asks first; only Delete calls
// DELETE /users/me/notifications/read. The per-row trash deletes at once.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-reanimated', () => require('../jest/reanimatedMock'));
jest.mock('@gorhom/bottom-sheet', () => require('@gorhom/bottom-sheet/mock'));
jest.mock('react-native-svg', () => {
  const mk = n => n;
  return {__esModule: true, default: mk('Svg'), Svg: mk('Svg'), Path: mk('Path'), Rect: mk('Rect'), Circle: mk('Circle'), G: mk('G'), Line: mk('Line')};
});
jest.mock('react-native-linear-gradient', () => 'LinearGradient');
jest.mock('react-native-device-info', () => ({getVersion: () => '1.0.0'}));
jest.mock('react-native-safe-area-context', () => {
  const {View} = require('react-native');
  return {SafeAreaView: View, useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0})};
});
jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {useNavigation: () => ({navigate: jest.fn(), goBack: jest.fn()}), useFocusEffect: cb => React.useEffect(cb, [cb]), NavigationContext: React.createContext(undefined)};
});
jest.mock('@hooks/useSession', () => {
  const owned = [];
  return {useSession: () => ({verified: true, ownedProperties: owned, email: 'a@b.c'})};
});
jest.mock('@hooks/useReconnect', () => ({useReconnect: () => {}}));
jest.mock('../src/features/notifications/api', () => {
  const actual = jest.requireActual('../src/features/notifications/api');
  return {
    groupLabel: actual.groupLabel,
    fetchNotifications: jest.fn(),
    markRead: jest.fn(() => Promise.resolve(true)),
    markAllRead: jest.fn(() => Promise.resolve(true)),
    deleteNotification: jest.fn(() => Promise.resolve(true)),
    deleteReadNotifications: jest.fn(() => Promise.resolve(2)),
  };
});
jest.mock('@services/http/client', () => ({request: jest.fn()}));

import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {ToastProvider} from '@ui';
import * as api from '../src/features/notifications/api';
import {notificationsOf} from '../src/features/notifications/logic';
import {NotificationsScreen} from '../src/features/notifications/screens/NotificationsScreen';

const ago = d => new Date(Date.now() - d * 86400000).toISOString();
const rows = notificationsOf({
  notifications: [
    {id: 'r1', title: 'Old payout', category: 'payout', relatedTo: 'finance', date: ago(3), read: true},
    {id: 'r2', title: 'Newsletter', category: 'update', relatedTo: 'newsletter', date: ago(5), read: true},
    {id: 'u1', title: 'New offer', category: 'offer', date: ago(1), read: false},
  ],
});

const textOf = n => (typeof n === 'string' ? n : (n?.children || []).map(textOf).join(''));
const labels = tree => tree.root.findAllByType(Text).map(t => textOf(t));
const tap = async (tree, label) => {
  const hit = tree.root.findAll(n => typeof n.props.onPress === 'function' && (n.props.accessibilityLabel === label || n.findAllByType(Text).some(t => textOf(t) === label)));
  if (!hit.length) {
    throw new Error(`Nothing to tap for "${label}" in: ${labels(tree).join(' | ')}`);
  }
  await act(async () => {
    hit[hit.length - 1].props.onPress();
  });
};

const mounted = [];
async function mount() {
  api.fetchNotifications.mockResolvedValue(rows);
  let tree;
  await act(async () => {
    tree = renderer.create(
      <ToastProvider>
        <NotificationsScreen />
      </ToastProvider>,
    );
  });
  mounted.push(tree);
  return tree;
}

beforeEach(() => jest.clearAllMocks());
// Unmount so the toasts' hide timers don't render after the test ends.
afterEach(() => {
  act(() => mounted.splice(0).forEach(t => t.unmount()));
});

describe('Delete all read', () => {
  it('asks first; Cancel calls nothing and keeps the rows', async () => {
    const tree = await mount();
    expect(labels(tree)).not.toContain('Delete all read notifications?');
    await tap(tree, 'Delete all read');
    expect(labels(tree)).toContain('Delete all read notifications?');
    expect(labels(tree)).toContain('This removes them from your list. You can’t undo this.');
    await tap(tree, 'Cancel');
    expect(api.deleteReadNotifications).not.toHaveBeenCalled();
    expect(labels(tree)).toEqual(expect.arrayContaining(['Old payout', 'Newsletter', 'New offer']));
  });

  it('Delete calls DELETE /read once and drops the read rows', async () => {
    const tree = await mount();
    await tap(tree, 'Delete all read');
    api.fetchNotifications.mockResolvedValue(rows.filter(n => n.unread));
    await tap(tree, 'Delete');
    expect(api.deleteReadNotifications).toHaveBeenCalledTimes(1);
    expect(labels(tree)).not.toContain('Old payout');
    expect(labels(tree)).toContain('New offer');
  });
});

it('the row trash deletes that one at once, without asking', async () => {
  const tree = await mount();
  const trash = tree.root.findAll(n => n.props.accessibilityLabel === 'Delete notification' && typeof n.props.onPress === 'function');
  await act(async () => {
    trash[0].props.onPress();
  });
  expect(api.deleteNotification).toHaveBeenCalledWith('u1');
  expect(labels(tree)).not.toContain('Delete all read notifications?');
  expect(labels(tree)).not.toContain('New offer');
});

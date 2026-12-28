// Rollback switches: the new e-KYC (`account.ekyc`) and the customer journey
// (`account.purchase`) can be turned off from GET /app/flags, sending
// customers back to the old ProfileVerification and to Home.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@legacy/index', () => ({
  request: jest.fn(() => Promise.reject(new Error('no network in tests'))),
  AppContext: jest.requireActual('react').createContext({}),
}));
jest.mock('@services/flags', () => ({useFlag: key => global.__flags[key] ?? 'live'}));
jest.mock('@react-navigation/native', () => ({useNavigation: () => global.__nav, useFocusEffect: () => {}}));
jest.mock('../src/features/kyc/screens/KycScreen', () => ({KycScreen: () => 'KYC_SCREEN'}));

import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {request} from '@legacy/index';
import {EKYC_FLAG, ekycOn} from '../src/features/kyc/config';
import {KycRoute} from '../src/features/kyc/screens/KycRoute';
import {journeyClosed} from '../src/features/journey/logic';
import {__resetPurchaseFlag, getPurchaseFlag, getServedPurchaseFlag, refreshPurchaseFlag} from '../src/features/journey/flag';
import {withJourneySwitch} from '../src/features/journey/components/JourneySwitch';
import {FALLBACK} from '../Screen/flags/registry';

beforeEach(() => {
  global.__flags = {};
  global.__nav = {navigate: jest.fn()};
  request.mockReset();
  request.mockImplementation(() => Promise.reject(new Error('no network in tests')));
  __resetPurchaseFlag();
});

describe('new e-KYC switch', () => {
  test('on unless the flag is hidden or the code switch is off', () => {
    expect(ekycOn('live')).toBe(true);
    expect(ekycOn(undefined)).toBe(true);
    expect(ekycOn('coming_soon')).toBe(true);
    expect(ekycOn('hidden')).toBe(false);
    expect(ekycOn('live', false)).toBe(false);
  });

  test('the flag defaults to live, so phones without an answer keep the new KYC', () => {
    expect(EKYC_FLAG).toBe('account.ekyc');
    expect(FALLBACK[EKYC_FLAG]).toBe('live');
  });

  test('the Kyc route opens the new KYC while on', () => {
    let r;
    act(() => {
      r = renderer.create(<KycRoute />);
    });
    expect(r.toJSON()).toBe('KYC_SCREEN');
    expect(global.__nav.navigate).not.toHaveBeenCalled();
  });

  test('switched off, the Kyc route goes to the Wallet tab (old ProfileVerification)', () => {
    global.__flags[EKYC_FLAG] = 'hidden';
    let r;
    act(() => {
      r = renderer.create(<KycRoute />);
    });
    expect(r.toJSON()).toBeNull();
    expect(global.__nav.navigate).toHaveBeenCalledWith('BottomNavigations', {screen: 'VerificationOrWallet'});
  });

});

describe('customer journey switch', () => {
  const flags = v => () => Promise.resolve({flags: {'account.purchase': v}});

  test('closed only when the server really answered hidden', () => {
    expect(journeyClosed('hidden')).toBe(true);
    expect(journeyClosed('live')).toBe(false);
    expect(journeyClosed(null)).toBe(false);
  });

  test('served follows real answers; a failed call keeps the last one', async () => {
    expect(getServedPurchaseFlag()).toBeNull();
    request.mockImplementationOnce(flags('live'));
    await refreshPurchaseFlag();
    expect(getServedPurchaseFlag()).toBe('live');
    await refreshPurchaseFlag(); // fails
    expect(getPurchaseFlag()).toBe('live'); // Home keeps the purchase header
    expect(getServedPurchaseFlag()).toBe('live'); // and open purchase screens stay
    request.mockImplementationOnce(flags('hidden'));
    await refreshPurchaseFlag();
    expect(getServedPurchaseFlag()).toBe('hidden');
  });

  const Screen = () => 'PURCHASE';
  const Guarded = withJourneySwitch(Screen);

  test('a purchase screen opens while live or before any answer', async () => {
    request.mockImplementationOnce(flags('live')); // the mount's read
    let r;
    act(() => {
      r = renderer.create(<Guarded />);
    });
    expect(r.toJSON()).toBe('PURCHASE');
    await act(() => refreshPurchaseFlag());
    expect(getServedPurchaseFlag()).toBe('live');
    expect(r.toJSON()).toBe('PURCHASE');
    await act(() => refreshPurchaseFlag()); // network blip
    expect(r.toJSON()).toBe('PURCHASE');
    expect(global.__nav.navigate).not.toHaveBeenCalled();
  });

  test('switched off, an open purchase screen closes to Home', async () => {
    request.mockImplementationOnce(flags('live')); // the mount's read
    let r;
    act(() => {
      r = renderer.create(<Guarded />);
    });
    await act(() => refreshPurchaseFlag());
    expect(r.toJSON()).toBe('PURCHASE');
    request.mockImplementationOnce(flags('hidden'));
    await act(() => refreshPurchaseFlag());
    expect(r.toJSON()).toBeNull();
    expect(global.__nav.navigate).toHaveBeenCalledWith('BottomNavigations', {screen: 'HomeStack'});
  });
});

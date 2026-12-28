// Walks the new-UI KYC screen through the mock backend (KYC_MOCK in
// src/features/kyc/api.js): PAN → Aadhaar (DigiLocker sheet) → bank → result.
// Ported from the parked e-KYC branch (4d158a3); the steps now open in place
// as cards of one screen (board "B · 20 · Digital KYC").
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-reanimated', () => require('../jest/reanimatedMock'));
jest.mock('@gorhom/bottom-sheet', () => require('@gorhom/bottom-sheet/mock'));
jest.mock('react-native-svg', () => {
  const mk = n => n;
  return {__esModule: true, default: mk('Svg'), Svg: mk('Svg'), Path: mk('Path'), Rect: mk('Rect'), Circle: mk('Circle')};
});
jest.mock('react-native-linear-gradient', () => 'LinearGradient');
jest.mock('react-native-webview', () => ({WebView: 'WebView'}));
jest.mock('react-native-device-info', () => ({getVersion: () => '1.0.0'}));
jest.mock('react-native-image-picker', () => ({launchCamera: jest.fn(), launchImageLibrary: jest.fn()}));
jest.mock('react-native-safe-area-context', () => {
  const {View} = require('react-native');
  return {SafeAreaView: View, useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0})};
});
jest.mock('@legacy/index', () => ({
  request: jest.fn(() => Promise.reject(new Error('no network in tests'))),
  ApiError: jest.requireActual('../Screen/Version2_O/SpecialSection/api/client').ApiError,
  AppContext: jest.requireActual('../Screen/Context/AppContext').AppContext,
  ProfilePic: jest.fn(),
  trackKycStep: jest.fn(),
}));
jest.mock('@features/profile', () => {
  const logic = jest.requireActual('../src/features/profile/logic');
  return {
    PHOTO_CAMERA: logic.PHOTO_CAMERA,
    PHOTO_LIBRARY: logic.PHOTO_LIBRARY,
    uploadProfilePhoto: jest.fn(),
    errorText: e => e?.message || 'Something went wrong',
    applyPhoto: url => prev => ({...prev, userProfile: url, userDetails: {...prev?.userDetails, profilePicture: url}}),
  };
});
jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {useNavigation: () => global.__nav, useFocusEffect: cb => React.useEffect(cb, [cb]), NavigationContext: React.createContext(undefined)};
});

import React from 'react';
import {Text, TextInput} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {AppContext} from '../Screen/Context/AppContext';
import {KycScreen} from '../src/features/kyc/screens/KycScreen';
import {KYC_MOCK} from '../src/features/kyc/api';

KYC_MOCK.on = true;

jest.setTimeout(30000);
const sleep = ms => act(() => new Promise(r => setTimeout(r, ms)));

/** Every visible string, one entry per outermost <Text> (nested Text joined). */
const strings = node => {
  const out = [];
  const walk = (n, inText) => {
    if (typeof n === 'string') {
      return n;
    }
    if (!n || typeof n !== 'object') {
      return '';
    }
    const isText = n.type === Text;
    const kids = (n.children || []).map(c => walk(c, inText || isText)).join('');
    if (isText && !inText) {
      out.push(kids);
      return '';
    }
    return isText || inText ? kids : '';
  };
  walk(node, false);
  return out;
};
const texts = tree => strings(tree.root || tree).join(' | ');
const button = (tree, label) => {
  const b = tree.root.findAll(n => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function' && texts(n).includes(label));
  if (!b.length) {
    throw new Error(`No button "${label}" in: ${texts(tree)}`);
  }
  return b[0];
};
const press = (tree, label) => act(async () => button(tree, label).props.onPress());
const type = (tree, i, value) => act(() => tree.root.findAllByType(TextInput)[i].props.onChangeText(value));

it('walks PAN → Aadhaar → bank to the result', async () => {
  global.__nav = {navigate: jest.fn(), goBack: jest.fn()};
  const ctx = {globalState: {userName: 'Ananya', userEmail: 'a@b.c', userDetails: {email: 'a@b.c'}}, setGlobalState: jest.fn()};
  let tree;
  act(() => {
    tree = renderer.create(
      <AppContext.Provider value={ctx}>
        <KycScreen />
      </AppContext.Provider>,
    );
  });
  await sleep(700);
  let t = texts(tree);
  expect(t).toContain('Digital KYC');
  expect(t).toContain('0 of 4 verified');
  expect(t).toContain('Start KYC');
  expect(t).toContain('Passport size photo');

  // PAN is open first.
  await type(tree, 0, 'abc12');
  expect(texts(tree)).toContain('The first 5 characters are letters');
  await type(tree, 0, 'abcde 1234 f');
  expect(tree.root.findByType(TextInput).props.value).toBe('ABCDE1234F');
  await press(tree, 'Verify PAN');
  await sleep(2000);
  t = texts(tree);
  expect(t).toContain('1 of 4 verified');
  expect(t).toContain('Aadhaar confirms your identity and address'); // Aadhaar opened next

  await press(tree, 'Verify Aadhaar');
  await sleep(800);
  const web = tree.root.findByType('WebView');
  let allowed;
  act(() => {
    allowed = web.props.onShouldStartLoadWithRequest({url: 'https://portal.fracspace.com/kyc/return?verification_id=x&mock=allow'});
  });
  expect(allowed).toBe(false);
  expect(texts(tree)).toContain('Checking your Aadhaar…');
  await sleep(1700);
  t = texts(tree);
  expect(t).toContain('2 of 4 verified');
  expect(t).toContain('Account number'); // bank opened next

  await type(tree, 0, '50100001191');
  await type(tree, 1, '50100001192');
  expect(texts(tree)).toContain('Account numbers don’t match');
  await type(tree, 1, '50100001191');
  await type(tree, 2, 'yesb1000123');
  expect(texts(tree)).toContain('The 5th character is always 0 (zero)');
  await type(tree, 2, 'yesb0000123');
  await press(tree, 'Verify with ₹1'); // resolves once the mock bank answers
  await sleep(100);
  t = texts(tree);
  expect(t).toContain('We’ve received your details!');
  expect(t).toContain('Thank you, Ananya, for your patience');
  expect(t).toContain('XXXXXX234F');
  expect(t).toContain('XXXX XXXX 7302');
  expect(t).toContain('XXXXXX1191 · YES BANK');
  await press(tree, 'Explore properties');
  expect(global.__nav.navigate).toHaveBeenCalledWith('BottomNavigations', {screen: 'HomeStack'}); // works from the root-stack Kyc route too
  act(() => tree.unmount());
});

// Edge cases for the new-UI KYC screen and its steps. The KYC API is replaced
// with jest fakes, so each test decides exactly what the server answers
// (failures, review, every error code, DigiLocker outcomes) without paid
// checks. Ported from the parked e-KYC branch (8c41fbb): same behaviour, the
// steps now open in place as cards (board "B · 20 · Digital KYC").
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
jest.mock('../src/features/kyc/api', () => ({
  DIGILOCKER_RETURN: 'https://portal.fracspace.com/kyc/return',
  KYC_MOCK: {on: false},
  setMockDigilockerOutcome: jest.fn(),
  getKyc: jest.fn(),
  verifyPan: jest.fn(),
  startDigilocker: jest.fn(),
  syncDigilocker: jest.fn(),
  verifyBank: jest.fn(),
  getKycPhoto: jest.fn(() => Promise.resolve(null)),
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
import {Linking, Text, TextInput} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {AppContext} from '../Screen/Context/AppContext';
import {ApiError} from '../Screen/Version2_O/SpecialSection/api/client';
import * as api from '../src/features/kyc/api';
import {checkError, setKyc, useKyc} from '../src/features/kyc/store';
import {continueLabel} from '../src/features/kyc/labels';
import {blockedBy, ifscIssue, kycPhotoOf, nextStep, panIssue, photoState, trustLine} from '../src/features/kyc/logic';
import {uploadProfilePhoto} from '@features/profile';
import {PhotoStep} from '../src/features/kyc/components/PhotoStep';
import {launchImageLibrary} from 'react-native-image-picker';
import {Alert} from 'react-native';
import {KycScreen} from '../src/features/kyc/screens/KycScreen';
import {PanStep} from '../src/features/kyc/components/PanStep';
import {BankStep} from '../src/features/kyc/components/BankStep';
import {AadhaarStep} from '../src/features/kyc/components/AadhaarStep';
import {ResultPanel} from '../src/features/kyc/components/ResultPanel';

// ---------- helpers ----------
const RETURN = 'https://portal.fracspace.com/kyc/return?verification_id=v1';
const flush = () => act(async () => {});
const mounted = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(t => t.unmount()));
  jest.clearAllMocks();
  jest.useRealTimers();
});

// The screen reads the store with useKyc(), which ties it (and the steps
// locked for today) to the signed-in account. A step mounted on its own gets
// the same, as it does inside the screen.
function Owner({children}) {
  useKyc({refreshOnFocus: false});
  return children;
}

let userSeq = 0;
/** Each mount is a new account, so the shared KYC store starts empty. */
function mount(element, {email, verified} = {}) {
  const nav = {navigate: jest.fn(), goBack: jest.fn()};
  global.__nav = nav;
  const ctx = {
    globalState: {userEmail: email || `u${++userSeq}@test.in`, userName: 'Ananya', userDetails: verified ? {verification: true} : {}},
    setGlobalState: jest.fn(),
  };
  let tree;
  act(() => {
    tree = renderer.create(
      <AppContext.Provider value={ctx}>
        <Owner>{element}</Owner>
      </AppContext.Provider>,
    );
  });
  mounted.push(tree);
  return {tree, nav, ctx};
}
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
const buttons = (tree, label) =>
  tree.root.findAll(n => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function' && texts(n).includes(label));
const button = (tree, label) => {
  const b = buttons(tree, label);
  if (!b.length) {
    throw new Error(`No button "${label}" in: ${texts(tree)}`);
  }
  return b[0];
};
const press = (tree, label) => act(async () => button(tree, label).props.onPress());
const inputs = tree => tree.root.findAllByType(TextInput);
const type = (tree, i, v) => act(() => inputs(tree)[i].props.onChangeText(v));
const isDisabled = node => !!(node.props.disabled || node.props.accessibilityState?.disabled);

const step = (kind, status = 'not_started', message = null) => ({type: kind, label: kind, required: true, status, message});
const kycOf = over => ({
  status: 'not_started',
  customerType: 'resident_individual',
  canRunChecks: true,
  available: true,
  nextStep: 'pan',
  steps: [step('pan'), step('aadhaar'), step('bank')],
  identity: {name: 'ANANYA RAO', panMasked: null, aadhaarLast4: null, bank: null},
  verifiedAt: null,
  rejectionReason: null,
  ...over,
});
const err = (status, message) => new ApiError(status, message);

// ---------- logic ----------
describe('checkError', () => {
  it('maps each status the API documents', () => {
    jest.useFakeTimers();
    api.getKyc.mockResolvedValue(kycOf());
    expect(checkError(err(400, 'PAN format is wrong'), 'pan')).toEqual({field: 'PAN format is wrong'});
    expect(checkError(err(409), 'pan').note).toBe('A check is already running - wait a moment');
    expect(checkError(err(429), 'bank')).toMatchObject({locked: true});
    expect(checkError(err(503), 'pan')).toMatchObject({off: true});
    expect(checkError(err(0, 'No internet connection. Check your network and try again.'), 'pan').note).toMatch(/No internet/);
    expect(checkError(err(500), 'pan').note).toBe('Something went wrong. Please try again.');
  });
});

describe('logic', () => {
  it('validation messages', () => {
    expect(panIssue('abc12'.toUpperCase())).toBe('The first 5 characters are letters');
    expect(panIssue('ABCDEF')).toBe('Characters 6 to 9 are numbers');
    expect(panIssue('ABCDE12345')).toBe('The last character is a letter');
    expect(ifscIssue('YESB1')).toBe('The 5th character is always 0 (zero)');
    expect(ifscIssue('1ESB')).toBe('The first 4 characters are letters (the bank code)');
  });

  it('next step skips one locked for today; later steps wait for earlier ones', () => {
    const k = kycOf({nextStep: 'aadhaar', steps: [step('pan', 'passed'), step('aadhaar'), step('bank')]});
    expect(nextStep(k).type).toBe('aadhaar');
    expect(blockedBy(k, 'bank').type).toBe('aadhaar');
    expect(blockedBy(k, 'pan')).toBeNull();
    expect(nextStep({...k, canRunChecks: false})).toBeNull();
  });

  it('continue labels name where the flow goes next', () => {
    expect(continueLabel(kycOf({nextStep: 'aadhaar'}))).toBe('Continue to Aadhaar');
    expect(continueLabel(kycOf({status: 'verified'}))).toBe('Finish');
  });

  it('trust line names only the sources used', () => {
    expect(trustLine([step('pan'), step('bank')])).toBe('Your details are checked directly with Income Tax and your bank.');
  });
});

// ---------- overview ----------
describe('Overview', () => {
  it('shows the error and retries when /me fails', async () => {
    api.getKyc.mockRejectedValueOnce(err(0, 'No internet connection. Check your network and try again.'));
    const {tree} = mount(<KycScreen />);
    await flush();
    expect(texts(tree)).toContain('No internet connection');
    api.getKyc.mockResolvedValueOnce(kycOf());
    await press(tree, 'Try again');
    await flush();
    expect(texts(tree)).toContain('0 of 4 verified');
  });

  it('KYC switched off: says so and offers no step', async () => {
    api.getKyc.mockResolvedValue(kycOf({available: false}));
    const {tree} = mount(<KycScreen />);
    await flush();
    expect(texts(tree)).toContain('Verification isn’t available right now');
    expect(buttons(tree, 'Verify PAN')).toHaveLength(0);
    expect(buttons(tree, 'Start KYC')).toHaveLength(0);
  });

  it('NRI: only the two steps the API sends', async () => {
    api.getKyc.mockResolvedValue(kycOf({customerType: 'nri', steps: [step('pan'), step('bank')]}));
    const {tree} = mount(<KycScreen />);
    await flush();
    const t = texts(tree);
    expect(t).toContain('0 of 3 verified');
    expect(t).not.toContain('Aadhaar');
    expect(t).not.toContain('AADHAAR');
    expect(t).toContain('checked directly with Income Tax and your bank.');
  });

  it('opens the first step to do; a later step is locked until then', async () => {
    api.getKyc.mockResolvedValue(kycOf());
    const {tree} = mount(<KycScreen />);
    await flush();
    expect(buttons(tree, 'Verify PAN')).toHaveLength(1);
    expect(isDisabled(button(tree, 'Bank details'))).toBe(true);
    await press(tree, 'Bank details'); // board: a toast says why; the card stays shut
    expect(texts(tree)).not.toContain('Re-enter account number');
  });

  it('a needs_review step shows as received; a failed one shows its message and Retry', async () => {
    api.getKyc.mockResolvedValue(
      kycOf({
        status: 'in_progress',
        nextStep: 'aadhaar',
        steps: [step('pan', 'needs_review'), step('aadhaar', 'failed', 'No Aadhaar is linked to this DigiLocker account'), step('bank')],
      }),
    );
    const {tree} = mount(<KycScreen />);
    await flush();
    let t = texts(tree);
    expect(t).toContain('Received · our team will check this');
    expect(t).toContain('No Aadhaar is linked to this DigiLocker account');
    expect(t).toContain('Retry');
    // Dock and the open card both offer the retry.
    expect(buttons(tree, 'Try again with DigiLocker').length).toBeGreaterThanOrEqual(1);
    await press(tree, 'PAN verification');
    t = texts(tree);
    expect(t).toContain('PAN received');
    expect(t).toContain('Our team will check this one. You can carry on.');
  });

  it('checks paused by the server: explains, no button, cards locked', async () => {
    api.getKyc.mockResolvedValue(kycOf({status: 'in_progress', canRunChecks: false}));
    const {tree} = mount(<KycScreen />);
    await flush();
    expect(texts(tree)).toContain('A check is in progress');
    expect(buttons(tree, 'Verify PAN')).toHaveLength(0);
    expect(buttons(tree, 'Start KYC')).toHaveLength(0);
    expect(isDisabled(button(tree, 'Bank details'))).toBe(true);
  });

  it.each([
    // Checks done but the account not approved yet: the 1–2 working days screen.
    ['pending_review', false, 'We’ve received your details!'],
    ['verified', false, 'We’ve received your details!'],
    ['verified', true, 'KYC completed!'],
  ])('%s (account verified: %s) shows the result instead of the steps', async (status, verified, title) => {
    api.getKyc.mockResolvedValue(kycOf({status, canRunChecks: false, nextStep: null}));
    const {tree} = mount(<KycScreen />, {verified});
    await flush();
    expect(texts(tree)).toContain(title);
    expect(texts(tree).includes('1–2 working days')).toBe(!verified);
    expect(texts(tree)).not.toContain('verified |');
    expect(texts(tree)).not.toContain('PAN verification');
  });

  it('rejected shows the staff reason and Contact us', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    api.getKyc.mockResolvedValue(kycOf({status: 'rejected', canRunChecks: false, rejectionReason: 'Bank account is not in your name.'}));
    const {tree} = mount(<KycScreen />);
    await flush();
    expect(texts(tree)).toContain('Bank account is not in your name.');
    await press(tree, 'Contact us');
    expect(open.mock.calls[0][0]).toMatch(/^mailto:support@fracspace\.com/);
  });

  it('never shows the previous account’s data after switching user', async () => {
    api.getKyc.mockResolvedValueOnce(kycOf({status: 'verified', canRunChecks: false}));
    const a = mount(<KycScreen />, {email: 'a@test.in'});
    await flush();
    expect(texts(a.tree)).toContain('We’ve received your details!');
    act(() => a.tree.unmount());
    let resolveB;
    api.getKyc.mockReturnValueOnce(new Promise(r => (resolveB = r)));
    const b = mount(<KycScreen />, {email: 'b@test.in'});
    await flush();
    expect(texts(b.tree)).not.toContain('KYC completed!'); // spinner, not A's result
    expect(api.getKyc).toHaveBeenCalledTimes(2);
    await act(async () => resolveB(kycOf()));
    expect(texts(b.tree)).toContain('0 of 4 verified');
  });

  it('a failed first load for the next account shows Try again, not an endless spinner', async () => {
    api.getKyc.mockResolvedValueOnce(kycOf({status: 'verified', canRunChecks: false}));
    const a = mount(<KycScreen />, {email: 'c@test.in'});
    await flush();
    act(() => a.tree.unmount());
    api.getKyc.mockRejectedValueOnce(err(0, 'No internet connection. Check your network and try again.'));
    const b = mount(<KycScreen />, {email: 'd@test.in'});
    await flush();
    expect(texts(b.tree)).toContain('No internet connection');
    expect(texts(b.tree)).not.toContain('KYC completed!');
    expect(buttons(b.tree, 'Try again')).toHaveLength(1);
  });
});

// ---------- PAN ----------
describe('PAN', () => {
  const passed = kycOf({status: 'in_progress', nextStep: 'aadhaar', steps: [step('pan', 'passed'), step('aadhaar'), step('bank')], identity: {name: 'ANANYA RAO', panMasked: 'XXXXXX234D'}});
  const mountPan = () => {
    const onDone = jest.fn();
    const onOff = jest.fn();
    return {...mount(<PanStep onDone={onDone} onOff={onOff} />), onDone, onOff};
  };

  it('bad formats never reach the server', async () => {
    const {tree} = mountPan();
    for (const v of ['ABCDE1234', '12345ABCDE', 'ABCD12345F', 'ABCDE12345']) {
      await type(tree, 0, v);
      await press(tree, 'Verify PAN');
    }
    expect(api.verifyPan).not.toHaveBeenCalled();
    expect(isDisabled(button(tree, 'Verify PAN'))).toBe(true);
  });

  it('a double tap sends one check', async () => {
    let resolve;
    api.verifyPan.mockReturnValue(new Promise(r => (resolve = r)));
    const {tree, onDone} = mountPan();
    await type(tree, 0, 'abcde1234d');
    const b = button(tree, 'Verify PAN');
    await act(async () => {
      b.props.onPress();
      b.props.onPress();
    });
    expect(api.verifyPan).toHaveBeenCalledTimes(1);
    expect(api.verifyPan).toHaveBeenCalledWith('ABCDE1234D');
    await act(async () => resolve({check: {status: 'passed'}, kyc: passed}));
    expect(onDone).toHaveBeenCalledWith(passed, 'passed');
  });

  it('server says failed: message under the field, value kept, try limit shown', async () => {
    api.verifyPan.mockResolvedValue({check: {status: 'failed', message: 'PAN could not be verified. Please check the number and try again.'}, kyc: kycOf()});
    const {tree, onDone} = mountPan();
    await type(tree, 0, 'DEFPV0126D');
    await press(tree, 'Verify PAN');
    expect(texts(tree)).toContain('PAN could not be verified');
    expect(texts(tree)).toContain('You can try 5 times a day.');
    expect(inputs(tree)[0].props.value).toBe('DEFPV0126D');
    expect(onDone).not.toHaveBeenCalled();
    await type(tree, 0, 'DEFPV0126');
    expect(texts(tree)).not.toContain('PAN could not be verified'); // clears as they fix it
  });

  it('needs_review: received, carry on', async () => {
    const review = {...passed, steps: [step('pan', 'needs_review'), step('aadhaar'), step('bank')]};
    api.verifyPan.mockResolvedValue({check: {status: 'needs_review'}, kyc: review});
    const {tree, onDone} = mountPan();
    await type(tree, 0, 'ABCPV1234D');
    await press(tree, 'Verify PAN');
    expect(onDone).toHaveBeenCalledWith(review, 'needs_review');
  });

  it('400: the API’s text goes under the field', async () => {
    api.verifyPan.mockRejectedValue(err(400, 'Enter a valid PAN'));
    const {tree} = mountPan();
    await type(tree, 0, 'ABCPV1234D');
    await press(tree, 'Verify PAN');
    expect(texts(tree)).toContain('Enter a valid PAN');
  });

  it('429: locks the step for today; no more calls', async () => {
    api.verifyPan.mockRejectedValue(err(429, 'Too many attempts today - please try again tomorrow'));
    const {tree} = mountPan();
    await type(tree, 0, 'ABCPV1234D');
    await press(tree, 'Verify PAN');
    expect(texts(tree)).toContain('Too many attempts today');
    expect(inputs(tree)[0].props.editable).toBe(false);
    expect(isDisabled(button(tree, 'Verify PAN'))).toBe(true);
    await press(tree, 'Verify PAN');
    expect(api.verifyPan).toHaveBeenCalledTimes(1);
  });

  it('409: says a check is running and refreshes status after 5 s', async () => {
    jest.useFakeTimers();
    api.verifyPan.mockRejectedValue(err(409, 'A check is already running - wait a moment'));
    api.getKyc.mockResolvedValue(kycOf());
    const {tree} = mountPan();
    await type(tree, 0, 'ABCPV1235D');
    await press(tree, 'Verify PAN');
    expect(texts(tree)).toContain('A check is already running');
    expect(api.getKyc).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(5000));
    expect(api.getKyc).toHaveBeenCalled();
  });

  it('503: KYC switched off, tells the screen', async () => {
    api.verifyPan.mockRejectedValue(err(503, 'KYC is switched off'));
    api.getKyc.mockResolvedValue(kycOf({available: false}));
    const {tree, onOff} = mountPan();
    await type(tree, 0, 'ABCPV1236D');
    await press(tree, 'Verify PAN');
    expect(onOff).toHaveBeenCalled();
  });

  it('no answer (offline / timeout): says so and re-checks status instead of pushing a paid retry', async () => {
    jest.useFakeTimers();
    api.verifyPan.mockRejectedValue(err(0, 'No internet connection. Check your network and try again.'));
    api.getKyc.mockResolvedValue(kycOf());
    const {tree} = mountPan();
    await type(tree, 0, 'ABCPV1237D');
    await press(tree, 'Verify PAN');
    expect(texts(tree)).toContain('No internet connection');
    await act(async () => jest.advanceTimersByTime(3000));
    expect(api.getKyc).toHaveBeenCalled();
  });
});

// ---------- Bank ----------
describe('Bank', () => {
  const mountBank = () => {
    const onDone = jest.fn();
    return {...mount(<BankStep onDone={onDone} onOff={jest.fn()} />), onDone};
  };
  const fill = async (tree, a, b, ifsc) => {
    await type(tree, 0, a);
    await type(tree, 1, b);
    await type(tree, 2, ifsc);
  };

  it.each([
    ['mismatched numbers', '026291800001191', '026291800001190', 'YESB0000262', 'Account numbers don’t match'],
    ['5th IFSC character not zero', '026291800001191', '026291800001191', 'YESB1000262', 'The 5th character is always 0 (zero)'],
    ['IFSC starts with digits', '026291800001191', '026291800001191', '1ESB0000262', 'The first 4 characters are letters'],
    ['IFSC too short', '026291800001191', '026291800001191', 'YESB00002', null],
    ['account too short', '12345', '12345', 'YESB0000262', null],
  ])('%s: blocked before any call', async (_, a, b, ifsc, msg) => {
    const {tree} = mountBank();
    await fill(tree, a, b, ifsc);
    if (msg) {
      expect(texts(tree)).toContain(msg);
    }
    expect(isDisabled(button(tree, 'Verify with ₹1'))).toBe(true);
    await press(tree, 'Verify with ₹1');
    expect(api.verifyBank).not.toHaveBeenCalled();
  });

  it('keeps leading zeros, shows the ₹1 drop and sends one check on a double tap', async () => {
    let resolve;
    api.verifyBank.mockReturnValue(new Promise(r => (resolve = r)));
    const {tree, onDone} = mountBank();
    await fill(tree, '026291800001191', '026291800001191', 'yesb0000262');
    const b = button(tree, 'Verify with ₹1');
    await act(async () => {
      b.props.onPress();
      b.props.onPress();
    });
    expect(api.verifyBank).toHaveBeenCalledTimes(1);
    expect(api.verifyBank).toHaveBeenCalledWith('026291800001191', 'YESB0000262');
    expect(texts(tree)).toContain('Sending ₹1 to your account…');
    expect(texts(tree)).toContain('••••1191 · YESB0000262');
    const k = kycOf({status: 'in_progress', nextStep: 'aadhaar', identity: {bank: {accountMasked: 'XXXXXX1191', bankName: 'YES BANK'}}});
    await act(async () => resolve({check: {status: 'passed'}, kyc: k}));
    expect(onDone).toHaveBeenCalledWith(k, 'passed');
  });

  it('server says failed: shows its message and keeps the values', async () => {
    api.verifyBank.mockResolvedValue({check: {status: 'failed', message: 'Account number is not valid for this IFSC'}, kyc: kycOf()});
    const {tree, onDone} = mountBank();
    await fill(tree, '026291800001190', '026291800001190', 'YESB0000262');
    await press(tree, 'Verify with ₹1');
    expect(texts(tree)).toContain('Account number is not valid for this IFSC');
    expect(inputs(tree)[0].props.value).toBe('026291800001190');
    expect(inputs(tree)[2].props.value).toBe('YESB0000262');
    expect(onDone).not.toHaveBeenCalled();
  });

  it('needs_review (e.g. NRE account or name mismatch): received', async () => {
    const k = kycOf({status: 'pending_review', canRunChecks: false});
    api.verifyBank.mockResolvedValue({check: {status: 'needs_review'}, kyc: k});
    const {tree, onDone} = mountBank();
    await fill(tree, '026291800001191', '026291800001191', 'YESB0000262');
    await press(tree, 'Verify with ₹1');
    expect(onDone).toHaveBeenCalledWith(k, 'needs_review');
  });

  it('the re-enter field can’t be pasted into', () => {
    const {tree} = mountBank();
    expect(inputs(tree)[1].props.contextMenuHidden).toBe(true);
  });
});

// ---------- Aadhaar / DigiLocker ----------
describe('Aadhaar', () => {
  const session = {url: 'https://digilocker.gov.in/x', verificationId: 'v1', expiresAt: null};
  const mountAadhaar = props => {
    const onDone = jest.fn();
    return {...mount(<AadhaarStep onDone={onDone} onOff={jest.fn()} {...props} />), onDone};
  };
  const openSheet = async tree => {
    await press(tree, 'Verify Aadhaar');
    return tree.root.findByType('WebView');
  };

  it('DigiLocker failed to start (502): shows why and offers Try again', async () => {
    api.startDigilocker.mockRejectedValue(err(502, 'DigiLocker could not be started. Please try again.'));
    const {tree} = mountAadhaar();
    await press(tree, 'Verify Aadhaar');
    expect(texts(tree)).toContain('DigiLocker could not be started');
    expect(buttons(tree, 'Try again with DigiLocker')).toHaveLength(1);
  });

  it('only web links load in the sheet; app links (intent://) are ignored', async () => {
    api.startDigilocker.mockResolvedValue(session);
    const {tree} = mountAadhaar();
    const web = await openSheet(tree);
    const go = url => web.props.onShouldStartLoadWithRequest({url});
    expect(go('https://digilocker.meripehchaan.gov.in/signin')).toBe(true);
    expect(go('intent://digilocker#Intent;scheme=dl;end')).toBe(false);
    expect(go('market://details?id=com.digilocker.android')).toBe(false);
  });

  it('the return URL closes the sheet and syncs once, even if both callbacks fire', async () => {
    api.startDigilocker.mockResolvedValue(session);
    const k = kycOf({status: 'in_progress', nextStep: 'bank', identity: {aadhaarLast4: '7302'}});
    api.syncDigilocker.mockResolvedValue({pending: false, check: {status: 'passed'}, kyc: k});
    const {tree, onDone} = mountAadhaar();
    const web = await openSheet(tree);
    await act(async () => {
      expect(web.props.onShouldStartLoadWithRequest({url: RETURN})).toBe(false);
      web.props.onNavigationStateChange({url: RETURN, canGoBack: true});
    });
    expect(api.syncDigilocker).toHaveBeenCalledTimes(1);
    expect(api.syncDigilocker).toHaveBeenCalledWith('v1');
    expect(onDone).toHaveBeenCalledWith(k, 'passed');
    expect(tree.root.find(n => n.props.onRequestClose && n.props.presentationStyle).props.visible).toBe(false);
  });

  it('no Aadhaar on that DigiLocker account: back to the intro with the reason', async () => {
    api.startDigilocker.mockResolvedValue(session);
    api.syncDigilocker.mockResolvedValue({pending: false, check: {status: 'failed', message: 'No Aadhaar is linked to this DigiLocker account'}, kyc: kycOf()});
    const {tree, onDone} = mountAadhaar();
    const web = await openSheet(tree);
    await act(async () => web.props.onShouldStartLoadWithRequest({url: RETURN}));
    expect(texts(tree)).toContain('No Aadhaar is linked to this DigiLocker account');
    expect(buttons(tree, 'Try again with DigiLocker')).toHaveLength(1);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('still pending after 6 tries (~15 s): "Still checking", carry on', async () => {
    jest.useFakeTimers();
    api.startDigilocker.mockResolvedValue(session);
    api.getKyc.mockResolvedValue(kycOf());
    api.syncDigilocker.mockResolvedValue({pending: true, check: {status: 'started'}, kyc: kycOf({status: 'in_progress', steps: [step('pan'), step('aadhaar', 'started'), step('bank')]})});
    const {tree} = mountAadhaar();
    const web = await openSheet(tree);
    await act(async () => web.props.onShouldStartLoadWithRequest({url: RETURN}));
    expect(texts(tree)).toContain('Checking your Aadhaar…');
    for (let i = 0; i < 6; i++) {
      await act(async () => jest.advanceTimersByTime(3000));
    }
    expect(api.syncDigilocker).toHaveBeenCalledTimes(6);
    expect(texts(tree)).toContain('Still checking');
    await press(tree, 'Check again');
    expect(api.getKyc).toHaveBeenCalled();
  });

  it('closing the sheet (✕ or Android back on the first page) returns to the intro and refreshes', async () => {
    api.startDigilocker.mockResolvedValue(session);
    api.getKyc.mockResolvedValue(kycOf());
    const {tree} = mountAadhaar();
    await openSheet(tree);
    const sheet = () => tree.root.find(n => n.props.onRequestClose && n.props.presentationStyle);
    expect(sheet().props.visible).toBe(true);
    await act(async () => sheet().props.onRequestClose());
    expect(sheet().props.visible).toBe(false);
    expect(api.getKyc).toHaveBeenCalled();
    expect(api.syncDigilocker).not.toHaveBeenCalled();
  });

  it('a step that failed earlier shows its reason before they start', () => {
    const {tree} = mountAadhaar({step: step('aadhaar', 'expired', 'Session expired. Please try again.')});
    expect(texts(tree)).toContain('Session expired. Please try again.');
    expect(buttons(tree, 'Try again with DigiLocker')).toHaveLength(1);
  });

  it('429 on start locks the step', async () => {
    api.startDigilocker.mockRejectedValue(err(429, 'Too many attempts today - please try again tomorrow'));
    const {tree} = mountAadhaar();
    await press(tree, 'Verify Aadhaar');
    expect(texts(tree)).toContain('Too many attempts today');
    expect(isDisabled(button(tree, 'DigiLocker'))).toBe(true);
  });
});

// ---------- Result ----------
describe('Result', () => {
  it('rejected: reason, and no summary of numbers', () => {
    const {tree} = mount(
      <ResultPanel kyc={kycOf({status: 'rejected', rejectionReason: 'PAN name differs from Aadhaar.', identity: {panMasked: 'XXXXXX234D'}})} />,
    );
    const t = texts(tree);
    expect(t).toContain('PAN name differs from Aadhaar.');
    expect(t).not.toContain('XXXXXX234D');
  });

  it('a check answered on another screen updates the overview at once', async () => {
    api.getKyc.mockReturnValue(new Promise(() => {}));
    const {tree} = mount(<KycScreen />, {email: 'e@test.in'});
    act(() => setKyc(kycOf({status: 'verified', canRunChecks: false, identity: {name: 'ANANYA RAO', panMasked: 'XXXXXX234D'}})));
    expect(texts(tree)).toContain('Thank you, Ananya, for your patience');
    expect(texts(tree)).toContain('XXXXXX234D');
  });
});

// ---------- Photo (GET /users/me/kyc-photo + the profile photo upload) ----------
describe('Photo', () => {
  const url = 'https://cdn.fracspace.com/profile/p1.jpg';

  it('kycPhotoOf / photoState: the server decides; the profile photo stands in without it', () => {
    expect(kycPhotoOf({required: true, done: true, url, uploadWith: 'POST /api/v1/users/me/profile/photo'})).toEqual({required: true, done: true, url});
    expect(kycPhotoOf({required: true})).toBeNull();
    expect(kycPhotoOf({required: false, done: false, url: 'https://x/defaultProfile/a.png'})).toEqual({required: false, done: false, url: null});
    const gs = {userProfile: url};
    expect(photoState(null, gs)).toEqual({required: true, done: true, url});
    expect(photoState(null, {})).toEqual({required: true, done: false, url: null});
    expect(photoState({required: true, done: false, url: null}, gs)).toEqual({required: true, done: false, url: null});
  });

  it('server says done: the card is done and counts', async () => {
    api.getKyc.mockResolvedValue(kycOf());
    api.getKycPhoto.mockResolvedValueOnce({required: true, done: true, url});
    const {tree} = mount(<KycScreen />);
    await flush();
    expect(api.getKycPhoto).toHaveBeenCalled();
    expect(texts(tree)).toContain('1 of 4 verified');
    expect(texts(tree)).toContain('Photo uploaded');
  });

  it('photo not required: no card, not counted', async () => {
    api.getKyc.mockResolvedValue(kycOf());
    api.getKycPhoto.mockResolvedValueOnce({required: false, done: false, url: null});
    const {tree} = mount(<KycScreen />);
    await flush();
    expect(texts(tree)).toContain('0 of 3 verified');
    expect(texts(tree)).not.toContain('Passport size photo');
  });

  it('uploads through the token route and shows the new photo everywhere', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((t, m, opts) => opts?.[1]?.onPress());
    launchImageLibrary.mockImplementation((opts, cb) => cb({assets: [{uri: 'file://a.jpg', type: 'image/jpeg', fileName: 'a.jpg'}]}));
    uploadProfilePhoto.mockResolvedValue({message: 'Profile picture uploaded successfully', url});
    const onUploaded = jest.fn();
    const {tree, ctx} = mount(<PhotoStep current={null} onUploaded={onUploaded} />);
    await press(tree, 'Upload photo');
    await flush();
    expect(launchImageLibrary.mock.calls[0][0]).toMatchObject({assetRepresentationMode: 'compatible'});
    expect(uploadProfilePhoto).toHaveBeenCalledWith({uri: 'file://a.jpg', type: 'image/jpeg', fileName: 'a.jpg'});
    expect(onUploaded).toHaveBeenCalledWith(url);
    const update = ctx.setGlobalState.mock.calls[0][0];
    expect(update({userDetails: {email: 'a'}})).toMatchObject({userProfile: url, userDetails: {profilePicture: url}});
    alert.mockRestore();
  });

  it('a refused photo shows the server message as it is', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((t, m, opts) => opts?.[1]?.onPress());
    launchImageLibrary.mockImplementation((opts, cb) => cb({assets: [{uri: 'file://a.png', type: 'image/png'}]}));
    uploadProfilePhoto.mockRejectedValue(new Error('The photo is too big: 10 MB at most'));
    const onUploaded = jest.fn();
    const {tree} = mount(<PhotoStep current={null} onUploaded={onUploaded} />);
    await press(tree, 'Upload photo');
    await flush();
    expect(alert).toHaveBeenLastCalledWith('Photo not saved', 'The photo is too big: 10 MB at most');
    expect(onUploaded).not.toHaveBeenCalled();
    alert.mockRestore();
  });
});

describe("DigiLocker's own error page (28 Dec)", () => {
  const {isDigilockerError, DIGILOCKER_ERROR_PROBE} = require('../src/features/kyc/logic');
  const msg = (url, text) => JSON.stringify({kind: 'dl-page', url, text});
  test('the bare JSON error after consent is caught', () => {
    expect(isDigilockerError(msg('https://api.digitallocker.gov.in/public/oauth2/consent_callback?payload=x', '{"error":"internal_server_error","error_description":"Internal server error"}'))).toBe(true);
    expect(isDigilockerError(msg('https://consent.digilocker.gov.in/x', '{"status":"error"}'))).toBe(true);
  });
  test('other pages, other sites and junk are left alone', () => {
    expect(isDigilockerError(msg('https://verification.cashfree.com/dgl', '{"error":"x"}'))).toBe(false);
    expect(isDigilockerError(msg('https://evil.com/?digilocker.gov.in', '{"error":"x"}'))).toBe(false);
    expect(isDigilockerError(msg('https://accounts.digitallocker.gov.in/', 'Sign up'))).toBe(false);
    expect(isDigilockerError(msg('https://accounts.digitallocker.gov.in/', '{"ok":true}'))).toBe(false);
    expect(isDigilockerError('not json')).toBe(false);
    expect(isDigilockerError(null)).toBe(false);
  });
  test('the page leaving is told apart from an error page', () => {
    const {isPageLeaving, DIGILOCKER_PAGE_TIMEOUT_MS} = require('../src/features/kyc/logic');
    expect(isPageLeaving(JSON.stringify({kind: 'dl-leave'}))).toBe(true);
    expect(isPageLeaving(msg('https://api.digitallocker.gov.in/x', '{"error":"x"}'))).toBe(false);
    expect(isPageLeaving('nope')).toBe(false);
    expect(isDigilockerError(JSON.stringify({kind: 'dl-leave'}))).toBe(false);
    expect(DIGILOCKER_PAGE_TIMEOUT_MS).toBe(45000);
  });
  test('the probe ends in true (required by react-native-webview)', () => {
    expect(DIGILOCKER_ERROR_PROBE.trim().endsWith('true;')).toBe(true);
  });
});

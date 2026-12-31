// Customer journey (My purchase): the switch, the multipart call, and the
// screens against the in-memory mock (JOURNEY_MOCK in src/features/journey/api.js).
// Never touches apitest (production).
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@features/portfolio', () => ({refreshPortfolio: jest.fn(() => Promise.resolve())}));
jest.mock('react-native-reanimated', () => require('../jest/reanimatedMock'));
jest.mock('@gorhom/bottom-sheet', () => require('@gorhom/bottom-sheet/mock'));
jest.mock('react-native-svg', () => {
  const mk = n => n;
  return {__esModule: true, default: mk('Svg'), Svg: mk('Svg'), Path: mk('Path'), Rect: mk('Rect'), Circle: mk('Circle')};
});
jest.mock('react-native-linear-gradient', () => 'LinearGradient');
jest.mock('@react-native-community/blur', () => ({BlurView: 'BlurView'}));
jest.mock('react-native-webview', () => ({WebView: 'WebView'}));
jest.mock('react-native-date-picker', () => 'DatePicker');
jest.mock('react-native-device-info', () => ({getVersion: () => '1.0.0'}));
jest.mock('react-native-image-picker', () => ({launchCamera: jest.fn(), launchImageLibrary: jest.fn()}));
jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(),
  types: {pdf: 'application/pdf', images: 'image/*'},
  isErrorWithCode: () => false,
  errorCodes: {OPERATION_CANCELED: 'OPERATION_CANCELED'},
}));
jest.mock('react-native-safe-area-context', () => {
  const {View} = require('react-native');
  return {SafeAreaView: View, useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0})};
});
jest.mock('@legacy/index', () => ({
  request: jest.fn(() => Promise.reject(new Error('no network in tests'))),
  ApiError: jest.requireActual('../Screen/Version2_O/SpecialSection/api/client').ApiError,
  AppContext: jest.requireActual('../Screen/Context/AppContext').AppContext,
  useAccountActions: () => ({logOut: global.__logOut}),
  openPayU: jest.fn(() => new Promise(() => {})), // a checkout that never reports back
}));
jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {useNavigation: () => global.__nav, useFocusEffect: cb => React.useEffect(cb, [cb]), NavigationContext: React.createContext(undefined)};
});

import React from 'react';
import {Alert, Text, TextInput} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {request, ApiError} from '@legacy/index';
import {launchImageLibrary} from 'react-native-image-picker';
import {AppContext} from '../Screen/Context/AppContext';
import {JOURNEY_MOCK, MOCK_PAYU_RETURN, resetJourneyMock, startAppPayment, submitTransfer} from '../src/features/journey/api';
import {__resetPurchaseFlag, getPurchaseFlag, refreshPurchaseFlag} from '../src/features/journey/flag';
import {__resetJourney} from '../src/features/journey/store';
import {MyPurchaseScreen} from '../src/features/journey/screens/MyPurchaseScreen';
import {PurchasePayScreen} from '../src/features/journey/screens/PurchasePayScreen';
import {PurchaseBankScreen} from '../src/features/journey/screens/PurchaseBankScreen';
import {PurchaseReceiptScreen} from '../src/features/journey/screens/PurchaseReceiptScreen';
import {PurchaseResultScreen} from '../src/features/journey/screens/PurchaseResultScreen';
import {PurchaseAppPayScreen, STUCK_MS} from '../src/features/journey/screens/PurchaseAppPayScreen';
import {SIGN_POLL_MS, SIGN_WAIT_MS} from '../src/features/journey/screens/MyPurchaseScreen';
import {MOCK_SIGN_RETURN} from '../src/features/journey/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.setTimeout(20000);
const sleep = ms => act(() => new Promise(r => setTimeout(r, ms)));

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

const ctx = {globalState: {userEmail: 'a@b.c', userDetails: {email: 'a@b.c'}}, setGlobalState: jest.fn()};
function mount(Screen, params) {
  let tree;
  act(() => {
    tree = renderer.create(
      <AppContext.Provider value={ctx}>
        <Screen route={{params}} />
      </AppContext.Provider>,
    );
  });
  return tree;
}

beforeEach(() => {
  __resetJourney();
  __resetPurchaseFlag();
  resetJourneyMock();
  global.__nav = {navigate: jest.fn(), push: jest.fn(), replace: jest.fn(), popTo: jest.fn(), goBack: jest.fn(), reset: jest.fn(), addListener: jest.fn(() => () => {})};
});

describe('feature switch (GET /app/flags)', () => {
  beforeEach(() => {
    JOURNEY_MOCK.on = false;
  });

  test('live / hidden from the server; an error keeps the last answer (hidden before any)', async () => {
    request.mockImplementationOnce(() => Promise.reject(new ApiError(0, 'No internet connection.')));
    await refreshPurchaseFlag();
    expect(getPurchaseFlag()).toBe('hidden');

    request.mockImplementationOnce(() => Promise.resolve({flags: {'account.purchase': 'live'}, refreshAfterSec: 300}));
    await refreshPurchaseFlag();
    expect(request).toHaveBeenLastCalledWith('GET', '/app/flags', {timeout: 5000});
    expect(getPurchaseFlag()).toBe('live');

    request.mockImplementationOnce(() => Promise.reject(new ApiError(0, 'No internet connection.')));
    await refreshPurchaseFlag();
    expect(getPurchaseFlag()).toBe('live'); // a slow network doesn't hide Home's header

    request.mockImplementationOnce(() => Promise.resolve({flags: {'account.purchase': 'hidden'}}));
    await refreshPurchaseFlag();
    expect(getPurchaseFlag()).toBe('hidden');
  });
});

describe('POST /onboarding/me/payments', () => {
  test('multipart with the guide fields; multipart Content-Type, boundary left to React Native', async () => {
    JOURNEY_MOCK.on = false;
    const appended = [];
    const RealFormData = global.FormData;
    global.FormData = class {
      append(k, v) {
        appended.push([k, v]);
      }
    };
    request.mockImplementationOnce(() => Promise.resolve({id: 'x', amount: 100000, status: 'pending_verification', reference: 'UTR928374651'}));
    const file = {uri: 'file:///r.jpg', type: 'image/jpeg', name: 'r.jpg'};
    const res = await submitTransfer({fields: {caseId: 'c1', amount: '100000', mode: 'upi', reference: 'UTR928374651', paidOn: '2026-12-22'}, file});
    global.FormData = RealFormData;
    expect(res.status).toBe('pending_verification');
    const [method, path, opts] = request.mock.calls[request.mock.calls.length - 1];
    expect([method, path]).toEqual(['POST', '/onboarding/me/payments']);
    expect(opts.headers).toEqual({'Content-Type': 'multipart/form-data'}); // undefined → axios sends urlencoded and Android refuses it
    expect(appended).toEqual([
      ['file', file],
      ['caseId', 'c1'],
      ['amount', '100000'],
      ['mode', 'upi'],
      ['reference', 'UTR928374651'],
      ['paidOn', '2026-12-22'],
    ]);
  });
});

describe('screens on the mock', () => {
  beforeEach(() => {
    JOURNEY_MOCK.on = true;
  });
  afterAll(() => {
    JOURNEY_MOCK.on = false;
  });

  test('My purchase: money, steps as sent, payments without the open link', async () => {
    JOURNEY_MOCK.scenario = 'paying';
    const tree = mount(MyPurchaseScreen, {});
    await sleep(700);
    const t = texts(tree);
    expect(t).toContain('PURCHASE NO. FS-00005');
    expect(t).toContain('In progress');
    expect(t).toContain('FRACSPACE AVTARA VIDA-B2');
    expect(t).toContain('1 fraction · Hyderabad · ₹10,00,000');
    expect(t).toContain('PAID | ₹3,00,000 | VERIFYING | ₹0 | BALANCE | ₹7,00,000');
    expect(t).toContain('Booking amount | Received | Full payment | ₹7,00,000 to go | KYC | Verified | Ownership documents | After full payment and KYC | Fractions in your portfolio | The last step');
    expect(t).toContain('Make a payment');
    expect(t).toMatch(/Requested by Fracspace · ₹3,00,000 · link valid till \d+ \w{3}(?: \d{4})?, \d+:\d\d [ap]m/);
    expect(t).toContain('YOUR PAYMENT PLAN'); // the plan replaces the old Next payment row
    expect(t).not.toContain('Complete your KYC'); // KYC verified
    // Two verified rows; the link_active row is not listed.
    expect(t.match(/RECEIVED/g)).toHaveLength(2);
    expect(t.match(/VERIFYING/g)).toHaveLength(1); // only the money card's column
    await press(tree, 'Make a payment');
    expect(global.__nav.navigate).toHaveBeenCalledWith('PurchasePay', {caseId: '6750a1c2e4b0a1f2d3c40100'});
  });

  test('paused: no Pay, no bank details', async () => {
    JOURNEY_MOCK.scenario = 'paused';
    const tree = mount(MyPurchaseScreen, {});
    await sleep(700);
    const t = texts(tree);
    expect(t).toContain('Paused');
    expect(t).toContain('This purchase is paused, so payments are off for now. Please contact your sales executive.');
    expect(t).not.toContain('Make a payment');
    const bank = mount(PurchaseBankScreen, {caseId: '6750a1c2e4b0a1f2d3c40100'});
    await sleep(700);
    expect(texts(bank)).not.toContain('ACCOUNT NUMBER');
    expect(texts(bank)).toContain('Bank details aren’t available for this purchase right now.');
  });

  test('being verified and the KYC row', async () => {
    JOURNEY_MOCK.scenario = 'verifying';
    const tree = mount(MyPurchaseScreen, {});
    await sleep(700);
    const t = texts(tree);
    expect(t).toContain('₹1,00,000 is being verified by our accounts team. We’ll update this page once it’s confirmed.');
    expect(t).toContain('VERIFYING');
    expect(t).toContain('Complete your KYC | In progress');
    expect(t).toMatch(/Free cancellation until \d+ \w{3}/);
    await press(tree, 'Complete your KYC');
    expect(global.__nav.navigate).toHaveBeenCalledWith('Kyc');
  });

  test('two cases: a card each, then one case', async () => {
    JOURNEY_MOCK.scenario = 'multi';
    const tree = mount(MyPurchaseScreen, {});
    await sleep(700);
    const t = texts(tree);
    expect(t).toContain('PURCHASE NO. FS-00007');
    expect(t).toContain('PURCHASE NO. FS-00005');
    expect(t).not.toContain('YOUR JOURNEY');
    await press(tree, 'FRACSPACE LUMIERE');
    expect(global.__nav.push).toHaveBeenCalledWith('MyPurchase', {caseId: 'c2'});
  });

  test('Make a payment → PayU link → back: "we’ll confirm", then confirmed', async () => {
    JOURNEY_MOCK.scenario = 'paying';
    const id = '6750a1c2e4b0a1f2d3c40100';
    global.__nav.getState = () => ({index: 2, routes: [{name: 'BottomNavigations'}, {name: 'MyPurchase', params: {}}, {name: 'PurchasePay', params: {caseId: id}}]});
    const pay = mount(PurchasePayScreen, {caseId: id});
    await sleep(700);
    let t = texts(pay);
    expect(t).toContain('Pay online');
    expect(t).toContain('₹3,00,000');
    expect(t).toContain('Bank transfer or UPI');
    expect(t).toContain('Want to pay a different amount? Use bank transfer or UPI and upload the receipt.');
    expect(t).not.toContain('A different amount');
    await press(pay, 'Pay online');
    const web = pay.root.findByType('WebView');
    let allowed;
    act(() => {
      allowed = web.props.onShouldStartLoadWithRequest({url: `${MOCK_PAYU_RETURN}?paid=1`});
    });
    expect(allowed).toBe(false);
    // Opened from My purchase: back to it, Make a payment taken off the stack.
    expect(global.__nav.reset).toHaveBeenCalledWith({index: 1, routes: [{name: 'BottomNavigations'}, {name: 'MyPurchase', params: {}}]});

    const mine = mount(MyPurchaseScreen, {caseId: id});
    await sleep(700);
    expect(texts(mine)).toContain('We’ll confirm your payment in a few minutes');
    await sleep(3000); // the mock's link check
    await act(async () => {
      await require('../src/features/journey/store').refreshJourney();
    });
    t = texts(mine);
    expect(t).toContain('Payment successful');
    expect(t).toContain('₹6,00,000'); // paid now
    expect(t).not.toContain('We’ll confirm your payment in a few minutes');
    // Said once: leaving My purchase (e.g. to pay by transfer) clears it.
    act(() => mine.unmount());
    const again = mount(MyPurchaseScreen, {caseId: id});
    await sleep(700);
    expect(texts(again)).not.toContain('Payment successful');
  });

  test('bank details with Copy', async () => {
    JOURNEY_MOCK.scenario = 'paying';
    const tree = mount(PurchaseBankScreen, {caseId: '6750a1c2e4b0a1f2d3c40100'});
    await sleep(700);
    const t = texts(tree);
    expect(t).toContain('ACCOUNT NAME | Fracspace Private Limited');
    expect(t).toContain('ACCOUNT NUMBER | 000000000001234');
    expect(t).toContain('IFSC | UTIB0000000');
    expect(t).toContain('BANK | Axis Bank · Sample branch');
    expect(t).not.toContain('UPI ID');
    expect(t).toContain('Write FS-00005 in the transfer remarks. After paying, upload the receipt so our accounts team can match it.');
    await press(tree, 'Copy');
    expect(texts(tree)).toContain('Copied');
    expect(require('@react-native-clipboard/clipboard').setString).toHaveBeenCalledWith('Fracspace Private Limited');
    await press(tree, 'I’ve made the transfer');
    expect(global.__nav.navigate).toHaveBeenCalledWith('PurchaseReceipt', {caseId: '6750a1c2e4b0a1f2d3c40100'});
  });

  test('Tell us about your transfer: checks first, then submits and shows Being verified', async () => {
    JOURNEY_MOCK.scenario = 'paying';
    const id = '6750a1c2e4b0a1f2d3c40100';
    const tree = mount(PurchaseReceiptScreen, {caseId: id});
    await sleep(700);
    await press(tree, 'Submit for verification');
    let t = texts(tree);
    expect(t).toContain('Enter the amount you paid');
    expect(t).toContain('Enter the UTR / transaction reference from your bank (at least 6 characters)');
    expect(t).toContain('Attach the receipt or a screenshot of the transfer');

    const inputs = () => tree.root.findAllByType(TextInput);
    await act(() => inputs()[0].props.onChangeText('800000'));
    await act(() => inputs()[1].props.onChangeText('utr9283 7465'));
    launchImageLibrary.mockResolvedValueOnce({assets: [{uri: 'file:///shot.png', fileName: 'shot.png', type: 'image/png', fileSize: 2000}]});
    jest.spyOn(Alert, 'alert').mockImplementationOnce((title, msg, buttons) => buttons[0].onPress());
    await press(tree, 'Choose a file or screenshot');
    await sleep(10);
    expect(texts(tree)).toContain('shot.png · tap to change');
    await press(tree, 'Submit for verification');
    expect(texts(tree)).toContain('That’s more than is left to pay on this purchase (₹7,00,000).');

    await act(() => inputs()[0].props.onChangeText('1,00,000'));
    await press(tree, 'Submit for verification');
    await sleep(1400);
    expect(global.__nav.replace).toHaveBeenCalledWith('PurchaseResult', {caseId: id, amount: 100000, reference: 'UTR9283 7465', mode: 'bank_transfer'});

    // Server error shown as sent (mock: reference ending 000 is a duplicate).
    await act(() => inputs()[1].props.onChangeText('UTR555000'));
    await press(tree, 'Submit for verification');
    await sleep(1400);
    t = texts(tree);
    expect(t).toContain('This reference has already been submitted. If you think that’s wrong, contact your sales executive.');
  });

  test('Being verified result', () => {
    const tree = mount(PurchaseResultScreen, {caseId: 'c1', amount: 100000, reference: 'UTR928374651', mode: 'bank_transfer'});
    const t = texts(tree);
    expect(t).toContain('BEING VERIFIED | ₹1,00,000 | Thanks! Our accounts team will match this with our bank statement. We’ll update My purchase once it’s confirmed. | UTR UTR928374651');
    // Started from Home's header: Pay / Bank / Result go, My purchase comes in.
    global.__nav.getState = () => ({
      index: 3,
      routes: [{name: 'BottomNavigations'}, {name: 'PurchasePay'}, {name: 'PurchaseBank'}, {name: 'PurchaseResult'}],
    });
    act(() => button(tree, 'Back to my purchase').props.onPress());
    expect(global.__nav.reset).toHaveBeenCalledWith({index: 1, routes: [{name: 'BottomNavigations'}, {name: 'MyPurchase', params: {caseId: 'c1'}}]});
  });
});

describe('login gone (401)', () => {
  beforeEach(() => {
    JOURNEY_MOCK.on = false;
    global.__logOut = jest.fn();
  });

  test('My purchase: the server’s message and Log in again, which logs out', async () => {
    request.mockImplementation((m, path) =>
      path === '/app/flags' ? Promise.resolve({flags: {'account.purchase': 'live'}}) : Promise.reject(new ApiError(401, 'Invalid token.')),
    );
    const tree = mount(MyPurchaseScreen, {});
    await sleep(50);
    const t = texts(tree);
    expect(t).toContain('Invalid token.');
    expect(t).not.toContain('Try again');
    await press(tree, 'Log in again');
    expect(global.__logOut).toHaveBeenCalledTimes(1);
  });

  test('"Unauthorized" is the app’s key, not the login: no Log in again', async () => {
    request.mockImplementation((m, path) =>
      path === '/app/flags' ? Promise.resolve({flags: {}}) : Promise.reject(new ApiError(401, 'Unauthorized')),
    );
    const tree = mount(MyPurchaseScreen, {});
    await sleep(50);
    const t = texts(tree);
    expect(t).not.toContain('Log in again');
    expect(t).toContain('We couldn’t load your purchase.');
    request.mockImplementation(() => Promise.reject(new Error('no network in tests')));
  });
});

describe('paying in the app on the mock (28 Dec)', () => {
  const ID = '6750a1c2e4b0a1f2d3c40100';
  beforeEach(() => {
    JOURNEY_MOCK.on = true;
    JOURNEY_MOCK.scenario = 'app';
    global.__nav.setOptions = jest.fn();
    global.__nav.setParams = jest.fn();
  });
  // Unmounted after each test: the screens poll and refresh on their own.
  const trees = [];
  const open = (Screen, params) => {
    const t = mount(Screen, params);
    trees.push(t);
    return t;
  };
  afterEach(async () => {
    act(() => trees.splice(0).forEach(t => t.unmount()));
    await sleep(800);
  });
  afterAll(() => {
    JOURNEY_MOCK.on = false;
    JOURNEY_MOCK.scenario = 'paying';
  });

  test('My purchase: an app request opens the pay screen with what is left', async () => {
    const tree = open(MyPurchaseScreen, {});
    await sleep(700);
    const t = texts(tree);
    expect(t).toContain('PAYMENT REQUESTED');
    expect(t).not.toMatch(/link valid till/);
    await press(tree, 'Pay ₹51,000');
    expect(global.__nav.navigate).toHaveBeenCalledWith('PurchasePay', {caseId: ID, amount: 51000});
  });

  test('a payWith "app" push opens the pay screen once the case is read', async () => {
    open(MyPurchaseScreen, {caseId: ID, pay: true});
    await sleep(700);
    expect(global.__nav.navigate).toHaveBeenCalledWith('PurchasePay', {caseId: ID, amount: 51000});
    expect(global.__nav.setParams).toHaveBeenCalledWith({pay: undefined});
  });

  test('pay screen: ready amounts, a typed amount, the test line, bank transfer below', async () => {
    const tree = open(PurchasePayScreen, {caseId: ID, amount: 51000});
    await sleep(700);
    const t = texts(tree);
    expect(t).toContain('Pay in the app');
    expect(t).toContain('Requested by Fracspace | Due');
    expect(t).toContain('Full balance | ₹7,00,000');
    expect(t).toContain('Test account: PayU charges ₹1');
    expect(t).toContain('Bank transfer or UPI');
    expect(t).not.toContain('Pay online');
    const input = tree.root.findByProps({accessibilityLabel: 'Amount to pay'});
    act(() => input.props.onChangeText('500'));
    expect(texts(tree)).toContain('The smallest amount you can pay here is ₹1,000');
    act(() => input.props.onChangeText('51000'));
    await press(tree, 'Pay ₹51,000');
    await sleep(1000);
    expect(global.__nav.navigate).toHaveBeenCalledWith('PurchaseAppPay', expect.objectContaining({caseId: ID, payment: expect.objectContaining({amount: 51000})}));
  });

  test('start errors show the server message', async () => {
    const tree = open(PurchasePayScreen, {caseId: ID});
    await sleep(700);
    const input = tree.root.findByProps({accessibilityLabel: 'Amount to pay'});
    act(() => input.props.onChangeText('800000'));
    expect(texts(tree)).toContain('You can pay up to ₹7,00,000 here');
  });

  test('result: pending, then paid only when the server says success', async () => {
    const {payment} = await act(() => startAppPayment(ID, 51000));
    const tree = open(PurchaseAppPayScreen, {caseId: ID, payment});
    expect(texts(tree)).toContain('Complete your payment in PayU');
    await sleep(2000);
    expect(texts(tree)).toContain('BEING CONFIRMED');
    await sleep(2600);
    const t = texts(tree);
    expect(t).toContain('PAYMENT RECEIVED');
    expect(t).toContain('₹51,000 received. ₹6,49,000 is left to pay.');
    expect(t).toMatch(/Receipt FS-R-\d{5}/);
    await press(tree, 'Back to my purchase');
    expect(global.__nav.navigate).toHaveBeenCalledWith('MyPurchase', {caseId: ID});
  });

  test('a checkout that never reports back offers a way out after a minute', async () => {
    JOURNEY_MOCK.on = false;
    // Only the one-minute wait runs at once; every other timer is real.
    const real = global.setTimeout;
    const spy = jest.spyOn(global, 'setTimeout').mockImplementation((fn, ms, ...rest) => real(fn, ms === STUCK_MS ? 0 : ms, ...rest));
    try {
      const tree = open(PurchaseAppPayScreen, {caseId: ID, payment: {attemptId: 'A1', amount: 51000, sdk: {}}});
      expect(texts(tree)).toContain('Complete your payment in PayU');
      expect(texts(tree)).not.toContain('Back to my purchase');
      await sleep(50);
      expect(texts(tree)).toContain('It will show under My purchase once your bank confirms it.');
      await press(tree, 'Back to my purchase');
      expect(global.__nav.navigate).toHaveBeenCalledWith('MyPurchase', {caseId: ID});
    } finally {
      spy.mockRestore();
    }
  });

  test('result: failed offers Try again', async () => {
    const {payment} = await act(() => startAppPayment(ID, 51013));
    const tree = open(PurchaseAppPayScreen, {caseId: ID, payment});
    await sleep(2000);
    const t = texts(tree);
    expect(t).toContain('NOT PAID');
    expect(t).toContain('The payment didn’t go through. No money was taken.');
    await press(tree, 'Try again');
    expect(global.__nav.goBack).toHaveBeenCalled();
  });

  test('a payment still being confirmed shows on My purchase', async () => {
    JOURNEY_MOCK.scenario = 'appwait';
    const tree = open(MyPurchaseScreen, {});
    await sleep(700);
    expect(texts(tree)).toContain('₹40,000 is being confirmed');
  });
});

describe('payment plan on My purchase (28 Dec)', () => {
  const trees = [];
  const open = s => {
    JOURNEY_MOCK.scenario = s;
    resetJourneyMock();
    const t = mount(MyPurchaseScreen, {});
    trees.push(t);
    return t;
  };
  beforeEach(() => {
    JOURNEY_MOCK.on = true;
    global.__nav.setParams = jest.fn();
  });
  afterEach(async () => {
    act(() => trees.splice(0).forEach(t => t.unmount()));
    await sleep(300);
  });
  afterAll(() => {
    JOURNEY_MOCK.on = false;
    JOURNEY_MOCK.scenario = 'paying';
  });

  test('rows as sent, under the steps, with the next payment; the old next-payment row goes', async () => {
    const tree = open('paying');
    await sleep(700);
    const t = texts(tree);
    expect(t).toContain('YOUR PAYMENT PLAN');
    expect(t).toMatch(/Booking amount \| Paid on .* \| ₹25,000 \| Paid/);
    expect(t).toMatch(/Part payment 1 \| ₹2,75,000 paid · ₹25,000 left \| ₹3,00,000 \| Part paid/);
    expect(t).toMatch(/Next: Part payment 1 · ₹25,000 · due /);
    expect(t).not.toContain('Next payment');
    expect(t.indexOf('YOUR JOURNEY')).toBeLessThan(t.indexOf('YOUR PAYMENT PLAN'));
  });

  test('an older purchase with no plan: no table, no exit terms, no promised stays', async () => {
    const tree = open('booking');
    await sleep(700);
    const t = texts(tree);
    expect(t).not.toContain('YOUR PAYMENT PLAN');
    expect(t).not.toContain('EXIT TERMS');
    expect(t).not.toContain('COMPLIMENTARY STAYS');
  });

  test('exit terms and promised stays as sent, after the plan and before the documents (29 Dec)', async () => {
    const tree = open('paying');
    await sleep(700);
    const t = texts(tree);
    // Collapsed: the summary only, until tapped.
    expect(t).toContain('EXIT TERMS | You can exit after 1 year, with 90 days’ notice. | COMPLIMENTARY STAYS');
    expect(t).not.toContain('Lock-in period');
    await press(tree, 'You can exit after 1 year');
    expect(texts(tree)).toContain('EXIT TERMS | You can exit after 1 year, with 90 days’ notice. | Lock-in period | 1 year | Notice | 90 days | You receive the value of your fraction at that time, by selling it or by Fracspace buying it back. | COMPLIMENTARY STAYS');
    expect(t).toContain('COMPLIMENTARY STAYS | 7 days a year | At any Fracspace property, in India or abroad');
    expect(t.indexOf('YOUR PAYMENT PLAN')).toBeLessThan(t.indexOf('EXIT TERMS'));
    expect(t.indexOf('EXIT TERMS')).toBeLessThan(t.indexOf('PAYMENTS'));
  });

  test('overdue rows say what is left; the next line is the overdue one', async () => {
    const tree = open('late');
    await sleep(700);
    const t = texts(tree);
    expect(t).toMatch(/Part payment 1 \| ₹25,000 left · Due .* \| ₹3,00,000 \| Overdue/);
    expect(t).toMatch(/Part payment 2 \| ₹3,00,000 left · Due .* \| Overdue/);
    expect(t).toMatch(/Next: Part payment 1 · ₹25,000 · due .* \| ₹3,25,000 overdue/);
  });
});

describe('signing the agreement in the app (4.4)', () => {
  const trees = [];
  const open = sc => {
    JOURNEY_MOCK.scenario = sc;
    resetJourneyMock();
    const t = mount(MyPurchaseScreen, {});
    trees.push(t);
    return t;
  };
  const web = tree => tree.root.findAll(n => n.type === 'WebView')[0];
  beforeEach(() => {
    JOURNEY_MOCK.on = true;
    global.__nav.setParams = jest.fn();
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    act(() => trees.splice(0).forEach(t => t.unmount()));
    await sleep(300);
  });
  afterAll(() => {
    JOURNEY_MOCK.on = false;
    JOURNEY_MOCK.scenario = 'paying';
  });

  test.each([
    ['signWait', 'Being signed | Fracspace signs first | We’ll tell you when it’s your turn.'],
    ['signedByYou', 'Signed by you | Thank you, you’ve signed | We’ll add the finished agreement here once it is complete.'],
    ['signDone', 'Signed | Your agreement is signed | Fracspace will send you the signed copy with your ownership documents.'],
    ['signPaused', 'On hold | Signing is on hold | Our team is looking at it. You don’t need to do anything now.'],
  ])('%s: the card above the documents, no button', async (sc, line) => {
    const tree = open(sc);
    await sleep(900);
    const t = texts(tree);
    expect(t).toContain(`SIGN YOUR AGREEMENT | ${line}`);
    expect(t).not.toContain('Read and sign');
    // Documents waiting to be confirmed come first, the card just before them.
    expect(t.indexOf('SIGN YOUR AGREEMENT')).toBeLessThan(t.indexOf('OWNERSHIP DOCUMENTS'));
  });

  test('nothing to sign: no card', async () => {
    const tree = open('docs');
    await sleep(900);
    expect(texts(tree)).not.toContain('SIGN YOUR AGREEMENT');
  });

  test('your turn: under the money; read again, sign, confirm; the link is never saved on the phone', async () => {
    const real = global.setTimeout;
    jest.spyOn(global, 'setTimeout').mockImplementation((fn, ms, ...rest) => real(fn, ms === 4000 ? 0 : ms === SIGN_POLL_MS ? 50 : ms, ...rest));
    const tree = open('sign');
    await sleep(900);
    let t = texts(tree);
    expect(t).toContain('SIGN YOUR AGREEMENT | Your turn | Your agreement is ready to sign | Keep your Aadhaar number with you, and the phone linked to it. It takes about 3 minutes. | Read and sign');
    expect(t.indexOf('Read and sign')).toBeLessThan(t.indexOf('YOUR JOURNEY'));
    expect(JSON.stringify(await AsyncStorage.getAllKeys().then(k => AsyncStorage.multiGet(k)))).not.toContain('leegality');

    await press(tree, 'Read and sign');
    await sleep(400);
    const w = web(tree);
    expect(w.props.source).toEqual({html: expect.stringContaining('Leegality')});
    act(() => {
      w.props.onShouldStartLoadWithRequest({url: `${MOCK_SIGN_RETURN}?signed=1`});
    });
    expect(web(tree)).toBeUndefined();
    expect(texts(tree)).toContain('We’re confirming your signature');
    await sleep(1200);
    t = texts(tree);
    expect(t).toContain('Signed by you | Thank you, you’ve signed');
    expect(t).not.toContain('We’re confirming your signature');
  });

  test('closed without signing: after 30 s it may take a few minutes, Open again; never failed', async () => {
    const real = global.setTimeout;
    jest.spyOn(global, 'setTimeout').mockImplementation((fn, ms, ...rest) => real(fn, ms === SIGN_POLL_MS ? 50 : ms, ...rest));
    const tree = open('sign');
    await sleep(900);
    await press(tree, 'Read and sign');
    await sleep(400);
    const now = Date.now();
    await press(tree, 'Back to Fracspace');
    expect(texts(tree)).toContain('We’re confirming your signature');
    jest.spyOn(Date, 'now').mockImplementation(() => now + SIGN_WAIT_MS + 1000);
    await sleep(600);
    const t = texts(tree);
    expect(t).toContain('Your turn | Your agreement is ready to sign | If you’ve just signed, this can take a few minutes to update. | Open again');
    expect(t).not.toMatch(/fail/i);
  });
});

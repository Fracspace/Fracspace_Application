/* eslint-env jest */
// Review Booking (Special Section stays): dates and guests are read-only (they
// are picked on Stay Detail); "Change dates" asks, then goes back so leaving
// releases the hold; coupon and wallet still PATCH the hold, and Pay waits for
// a PATCH that is still in flight.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// The stock mock's Easing.bezierFn returns no function; the Special Section easings need one.
jest.mock('react-native-reanimated', () => {
  const m = require('../jest/reanimatedMock');
  return {...m, Easing: {...m.Easing, bezierFn: () => t => t, linear: t => t}};
});
jest.mock('react-native-svg', () => {
  const mk = n => n;
  return {__esModule: true, default: mk('Svg'), Svg: mk('Svg'), Path: mk('Path'), Rect: mk('Rect'), Circle: mk('Circle'), G: mk('G'), Line: mk('Line')};
});
jest.mock('react-native-linear-gradient', () => 'LinearGradient');
jest.mock('react-native-device-info', () => ({getVersion: () => '1.0.0'}));
jest.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0})}));
jest.mock('@react-navigation/native', () => ({useIsFocused: () => true}));
jest.mock('../Screen/Version2_O/SpecialSection/api/client', () => ({
  ...jest.requireActual('../Screen/Version2_O/SpecialSection/api/client'),
  request: jest.fn(),
}));
jest.mock('../Screen/Version2_O/SpecialSection/StayReview/payu', () => ({openPayU: jest.fn(() => new Promise(() => {}))}));
jest.mock('../Screen/Version2_O/SpecialSection/StayReview/Confirming', () => ({__esModule: true, default: () => null, CONFIRM_MS: 4200}));
jest.mock('../Screen/Version2_O/SpecialSection/StayReview/Success', () => ({__esModule: true, default: () => null}));
jest.mock('../Screen/Version2_O/SpecialSection/perf', () => ({useRenderCount: () => {}, useFirstFrame: () => {}, useJsFps: () => {}}));

import React from 'react';
import {Alert} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {request} from '../Screen/Version2_O/SpecialSection/api/client';
import StayReview, {CHANGE_TEXT, CHANGE_TITLE} from '../Screen/Version2_O/SpecialSection/StayReview';

const booking = {
  bookingId: 'b1',
  status: 'held',
  checkIn: '2027-01-15',
  checkOut: '2027-01-17',
  rooms: 1,
  adults: 2,
  children: 1,
  nights: 2,
  holdExpiresAt: new Date(Date.now() + 600000).toISOString(),
  pricing: {roomTotal: 10000, tax: 500, total: 10500, nightly: [{rate: 5000}, {rate: 5000}]},
};
const stay = {name: 'Dreamscape Resort', short: 'Dreamscape', rate: '4.8', address: 'Road No. 12, Banjara Hills'};
const suite = {name: 'Luxury Room', price: 5000, img: 1};

// What the server answers a PATCH with: the coupon and the wallet change the quote.
let held;
const quote = () => {
  const discount = held.couponCode ? 1000 : 0;
  const total = 10500 - discount;
  const amount = held.useWallet ? 2000 : 0;
  return {
    booking: {...booking, pricing: {...booking.pricing, discount, total, offer: held.couponCode ? {code: held.couponCode} : null}},
    quote: {
      pricing: {...booking.pricing, discount, total, offer: held.couponCode ? {code: held.couponCode} : null},
      wallet: {available: true, balance: 2000, amount},
      payable: total - amount,
    },
  };
};
const patches = () => request.mock.calls.filter(c => c[0] === 'PATCH').map(c => c[2].body);
const posts = path => request.mock.calls.filter(c => c[0] === 'POST' && c[1].endsWith(path));

let navigation;
let listeners;
const mounted = [];
async function mount(params = {booking, stay, suite}) {
  listeners = {};
  navigation = {
    goBack: jest.fn(),
    popToTop: jest.fn(),
    navigate: jest.fn(),
    addListener: jest.fn((name, cb) => {
      listeners[name] = cb;
      return () => {};
    }),
  };
  let tree;
  await act(async () => {
    tree = renderer.create(<StayReview navigation={navigation} route={{params}} />);
  });
  mounted.push(tree);
  return tree;
}
const text = tree => JSON.stringify(tree.toJSON());
const pressables = tree => tree.root.findAll(n => typeof n.props.onPress === 'function' && typeof n.type !== 'string');
const byLabel = (tree, label) => pressables(tree).filter(n => n.props.accessibilityLabel === label);
const byText = (tree, s) => pressables(tree).filter(n => n.findAll(c => c.props.children === s).length);
async function press(node, arg) {
  await act(async () => {
    await node.props.onPress(arg);
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  held = {};
  request.mockImplementation((method, path, opts) => {
    if (method === 'PATCH') {
      held = {...held, ...opts.body};
      return Promise.resolve(quote());
    }
    if (method === 'POST' && path.endsWith('/pay')) {
      return Promise.resolve({requiresPayment: true, payment: {attemptId: 'a1'}});
    }
    return Promise.resolve({});
  });
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(t => t.unmount()));
});

describe('trip is read-only', () => {
  it('shows the held dates and guests, with no date picker or guest counter', async () => {
    const tree = await mount();
    const s = text(tree);
    expect(s).toContain('Fri, 15 Jan');
    expect(s).toContain('Sun, 17 Jan');
    expect(s).toContain('2 nights');
    expect(s).toContain('2 adults · 1 child');
    expect(s).not.toContain('Edit dates');
    expect(byLabel(tree, 'More adults')).toHaveLength(0);
    expect(byLabel(tree, 'Fewer children')).toHaveLength(0);
    // Only the opening quote is fetched; dates and guests are never sent.
    expect(patches()).toEqual([{useWallet: false}]);
  });

  it('still renders in mock mode (no hold)', async () => {
    const tree = await mount({stayId: 'ds', suiteId: 'lux', trip: {checkIn: '2099-03-10', checkOut: '2099-03-12', adults: 2}});
    const s = text(tree);
    expect(s).toContain('Review booking');
    expect(s).toContain('2 nights');
    expect(s).toContain('2 adults');
    expect(request).not.toHaveBeenCalled();
  });
});

describe('Change dates', () => {
  it('asks first; keeping the room stays on Review', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((t, m, buttons) => buttons[0].onPress());
    const tree = await mount();
    await press(byText(tree, 'Change dates')[0]);
    expect(alert).toHaveBeenCalledWith(CHANGE_TITLE, CHANGE_TEXT, expect.any(Array), expect.any(Object));
    expect(alert.mock.calls[0][2].map(b => b.text)).toEqual(['Keep this room', 'Change dates']);
    expect(navigation.goBack).not.toHaveBeenCalled();
  });

  it('on confirm goes back, and leaving releases the hold', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((t, m, buttons) => buttons[1].onPress());
    const tree = await mount();
    await press(byText(tree, 'Change dates')[0]);
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
    await act(async () => listeners.beforeRemove());
    expect(posts('/bookings/b1/release')).toHaveLength(1);
  });

  it('goes straight back in mock mode, where nothing is held', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const tree = await mount({stayId: 'ds', suiteId: 'lux'});
    await press(byText(tree, 'Change dates')[0]);
    expect(alert).not.toHaveBeenCalled();
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });
});

describe('coupon and wallet still change the hold', () => {
  it('Apply sends the coupon and shows the saving', async () => {
    const tree = await mount();
    const input = tree.root.find(n => n.props.placeholder === 'Enter coupon code' && n.props.onChangeText);
    await act(async () => input.props.onChangeText('save10'));
    await press(byText(tree, 'Apply')[0]);
    expect(patches()).toContainEqual({couponCode: 'SAVE10'});
    expect(text(tree)).toContain('Applied · you save ₹');
  });

  it('the wallet card sends useWallet', async () => {
    const tree = await mount();
    await press(byLabel(tree, 'Pay from wallet')[0]);
    expect(patches()).toContainEqual({useWallet: true});
    expect(text(tree)).toContain('Paid from wallet');
  });

  it('Pay waits for a coupon PATCH still in flight, then pays', async () => {
    const tree = await mount();
    let answer;
    request.mockImplementationOnce((method, path, opts) => {
      held = {...held, ...opts.body};
      return new Promise(r => {
        answer = () => r(quote());
      });
    });
    const input = tree.root.find(n => n.props.placeholder === 'Enter coupon code' && n.props.onChangeText);
    await act(async () => input.props.onChangeText('SAVE10'));
    await act(async () => {
      byText(tree, 'Apply')[0].props.onPress();
    });
    await press(byText(tree, 'Proceed to pay')[0]);
    expect(posts('/bookings/b1/pay')).toHaveLength(0);
    await act(async () => answer());
    expect(posts('/bookings/b1/pay')).toHaveLength(1);
  });
});

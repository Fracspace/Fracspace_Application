// Home on launch: the journey header must not appear only after the
// announcements. Each test loads the journey modules fresh, the way a cold
// start does, with what was saved on the phone last time.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-device-info', () => ({getVersion: () => '1.0.0'}));
jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {useNavigation: () => ({}), useFocusEffect: cb => React.useEffect(cb, [cb]), NavigationContext: React.createContext(undefined)};
});

const OWNER = 'a@b.c';
const KEY = 'e:a@b.c'; // accountKey() of that login
const CASE = {
  id: 'c1',
  caseNo: 'FS-00005',
  status: 'open',
  statusLabel: 'In progress',
  property: {name: 'FRACSPACE AVTARA VIDA-B2', location: 'Hyderabad'},
  deal: {fractions: 1, totalPrice: 1000000, bookingAmount: 25000},
  money: {paid: 0, beingVerified: 0, balance: 1000000, paidPercent: 0, bookingPaid: false, fullyPaid: false},
  payNow: null,
  bankTransfer: null,
  kyc: null,
  steps: [{key: 'booking', label: 'Booking amount', state: 'waiting', detail: 'Pay ₹25,000 to confirm your booking'}],
  payments: [],
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Loads the journey store fresh with `request` answering as given; returns a reader of useJourney. */
async function coldStart({saved = {}, request}) {
  const AS = require('@react-native-async-storage/async-storage');
  await AS.clear();
  for (const k of Object.keys(saved)) {
    await AS.setItem(k, saved[k]);
  }
  let out;
  jest.isolateModules(() => {
    jest.doMock('@legacy/index', () => ({
      request,
      ApiError: jest.requireActual('../Screen/Version2_O/SpecialSection/api/client').ApiError,
      AppContext: jest.requireActual('../Screen/Context/AppContext').AppContext,
    }));
    const React = require('react');
    const renderer = require('react-test-renderer');
    const {AppContext} = require('@legacy/index');
    const {useJourney} = require('../src/features/journey/store');
    const seen = [];
    function Probe() {
      const j = useJourney({whenLive: true});
      seen.push({settled: j.settled, hero: !!j.hero});
      return null;
    }
    renderer.act(() => {
      renderer.create(
        <AppContext.Provider value={{globalState: {userEmail: OWNER}}}>
          <Probe />
        </AppContext.Provider>,
      );
    });
    out = {seen, act: renderer.act};
  });
  return out;
}

const never = () => new Promise(() => {});

test('switch and purchase saved last time: journey header before any answer', async () => {
  const {seen, act} = await coldStart({
    saved: {'journey:purchaseFlag:v1': 'live', 'journey:me:v1': JSON.stringify({owner: KEY, raw: {hasCase: true, cases: [CASE]}})},
    request: jest.fn(never), // the server hasn't answered yet
  });
  await act(() => sleep(20));
  const last = seen[seen.length - 1];
  expect(last).toEqual({settled: true, hero: true});
  // Never "settled without a hero" first (that would draw the announcements).
  expect(seen.some(s => s.settled && !s.hero)).toBe(false);
});

test('first launch: not settled until the switch answers, then the purchase', async () => {
  let answerFlags;
  let answerMe;
  const request = jest.fn((m, path) =>
    path === '/app/flags' ? new Promise(r => (answerFlags = r)) : new Promise(r => (answerMe = r)),
  );
  const {seen, act} = await coldStart({request});
  await act(() => sleep(10));
  expect(seen[seen.length - 1].settled).toBe(false);
  await act(async () => answerFlags({flags: {'account.purchase': 'live'}}));
  await act(() => sleep(10));
  expect(seen[seen.length - 1]).toEqual({settled: false, hero: false}); // live, purchase not known yet
  await act(async () => answerMe({hasCase: true, cases: [CASE]}));
  await act(() => sleep(10));
  expect(seen[seen.length - 1]).toEqual({settled: true, hero: true});
});

test('switch hidden: settled at once, no purchase call', async () => {
  const request = jest.fn((m, path) => (path === '/app/flags' ? Promise.resolve({flags: {'account.purchase': 'hidden'}}) : never()));
  const {seen, act} = await coldStart({saved: {'journey:purchaseFlag:v1': 'live'}, request});
  await act(() => sleep(20));
  expect(seen[seen.length - 1]).toEqual({settled: true, hero: false});
  expect(request.mock.calls.map(c => c[1])).toEqual(['/app/flags']);
});

test('another account’s saved purchase is never shown', async () => {
  const {seen, act} = await coldStart({
    saved: {'journey:purchaseFlag:v1': 'live', 'journey:me:v1': JSON.stringify({owner: 'e:someone@else.c', raw: {hasCase: true, cases: [CASE]}})},
    request: jest.fn(never),
  });
  await act(() => sleep(20));
  expect(seen[seen.length - 1]).toEqual({settled: false, hero: false});
});

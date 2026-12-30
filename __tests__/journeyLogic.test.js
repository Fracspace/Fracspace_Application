// Customer journey (My purchase): the pure rules in src/features/journey/logic.js,
// checked against the guide's own examples.
// The store (account key, PayU confirm) is loaded too: stand-ins for storage,
// the HTTP client and navigation.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-device-info', () => ({getVersion: () => '1.0.0'}));
jest.mock('@legacy/index', () => ({
  request: jest.fn(() => new Promise(() => {})),
  ApiError: jest.requireActual('../Screen/Version2_O/SpecialSection/api/client').ApiError,
  AppContext: require('react').createContext(null),
}));
jest.mock('@react-navigation/native', () => ({useFocusEffect: () => {}, useNavigation: () => ({}), NavigationContext: require('react').createContext(undefined)}));
import {
  caseActions,
  cleanCase,
  cleanOnboarding,
  dealLine,
  heroCase,
  journeyHero,
  journeySummary,
  kycTodo,
  money,
  nextFlagsDelay,
  parseAmount,
  purchaseFlagOf,
  receiptFile,
  transferError,
  transferFields,
  validateTransfer,
  ymd,
} from '../src/features/journey/logic';

const NOW = Date.parse('2026-12-22T06:00:00.000Z');

// The guide's "case paying in parts" example.
const GUIDE_CASE = {
  id: '6750a1c2e4b0a1f2d3c40100',
  caseNo: 'FS-00005',
  status: 'open',
  statusLabel: 'In progress',
  property: {propertyId: '6750a1c2e4b0a1f2d3c40900', name: 'FRACSPACE AVTARA VIDA-B2', location: 'Hyderabad'},
  deal: {fractions: 1, totalPrice: 1000000, bookingAmount: 25000, currency: 'INR'},
  money: {paid: 400000, beingVerified: 0, balance: 600000, paidPercent: 40, bookingPaid: true, fullyPaid: false, lastPaymentAt: '2026-12-11T06:22:25.908Z'},
  nextPayment: {date: '2026-12-23T06:22:25.908Z', amount: 300000},
  payNow: {url: 'https://u.payu.in/sample', amount: 300000, expiresAt: '2026-12-23T06:22:25.908Z'},
  bankTransfer: {accountName: 'Fracspace Private Limited', accountNumber: '000000000001234', ifsc: 'UTIB0000000', bankName: 'Axis Bank', branch: 'Sample branch', upiId: null},
  kyc: {status: 'verified', label: 'Verified', verified: true},
  steps: [
    {key: 'booking', label: 'Booking amount', state: 'done', detail: 'Received', at: '2026-11-11T06:22:25.908Z'},
    {key: 'payment', label: 'Full payment', state: 'in_progress', detail: '₹6,00,000 to go', at: null},
    {key: 'kyc', label: 'KYC', state: 'done', detail: 'Verified', at: null},
    {key: 'documents', label: 'Ownership documents', state: 'locked', detail: 'After full payment and KYC', at: null},
    {key: 'ownership', label: 'Fractions in your portfolio', state: 'locked', detail: 'The last step', at: null},
  ],
  payments: [
    {id: 'a', direction: 'in', amount: 300000, mode: 'payu_link', modeLabel: 'Online payment', status: 'link_active', receiptNo: null, reference: null, at: '2026-12-21T06:22:25.908Z'},
    {id: 'b', direction: 'in', amount: 275000, mode: 'bank_transfer', modeLabel: 'Bank transfer', status: 'verified', receiptNo: 'FS-R-00012', reference: 'UTR551200912', at: '2026-12-11T06:22:25.908Z'},
    {id: 'c', direction: 'in', amount: 25000, mode: 'payu_link', modeLabel: 'Online payment', status: 'verified', receiptNo: 'FS-R-00004', reference: 'RRN5510044', at: '2026-11-11T06:22:25.908Z'},
  ],
  freeCancellationUntil: null,
};

describe('feature switch', () => {
  test('live only when account.purchase is exactly live', () => {
    expect(purchaseFlagOf({flags: {'account.purchase': 'live'}})).toBe('live');
    expect(purchaseFlagOf({flags: {'account.purchase': 'hidden'}})).toBe('hidden');
    expect(purchaseFlagOf({flags: {'account.purchase': 'coming_soon'}})).toBe('hidden');
    expect(purchaseFlagOf({flags: {}})).toBe('hidden');
    expect(purchaseFlagOf(null)).toBe('hidden');
  });

  test('re-read after refreshAfterSec, or at nextChangeAt on the server clock', () => {
    expect(nextFlagsDelay({refreshAfterSec: 300, nextChangeAt: null, serverTime: '2026-12-22T04:39:53.073Z'})).toBe(300000);
    expect(nextFlagsDelay({refreshAfterSec: 300, nextChangeAt: '2026-12-22T04:41:00.000Z', serverTime: '2026-12-22T04:40:00.000Z'})).toBe(61000);
    expect(nextFlagsDelay({})).toBe(300000);
  });
});

describe('GET /onboarding/me', () => {
  test('the guide example: link_active never listed, steps as sent', () => {
    const c = cleanCase(GUIDE_CASE, NOW);
    expect(c.payments.map(p => p.id)).toEqual(['b', 'c']);
    expect(c.steps.map(s => [s.label, s.detail, s.state])).toEqual(GUIDE_CASE.steps.map(s => [s.label, s.detail, s.state]));
    expect(c.payNow).toEqual({url: 'https://u.payu.in/sample', amount: 300000, expiresAt: '2026-12-23T06:22:25.908Z'});
    expect(c.money).toMatchObject({paid: 400000, beingVerified: 0, balance: 600000, paidPercent: 40});
    expect(caseActions(c)).toMatchObject({open: true, paused: false, payOnline: true, bankTransfer: true, canPay: true});
    expect(dealLine(c)).toBe('1 fraction · Hyderabad · ₹10,00,000');
  });

  test('no case', () => {
    expect(cleanOnboarding({hasCase: false, cases: []})).toEqual({hasCase: false, cases: []});
    expect(cleanOnboarding(null)).toEqual({hasCase: false, cases: []});
  });

  test('paused: no Pay and no bank details, even though bankTransfer is sent', () => {
    const c = cleanCase({...GUIDE_CASE, status: 'on_hold', statusLabel: 'Paused', payNow: null}, NOW);
    expect(c.bankTransfer).not.toBeNull();
    expect(caseActions(c)).toMatchObject({open: false, paused: true, payOnline: false, bankTransfer: false, canPay: false});
  });

  test('a payNow past its expiresAt is not offered', () => {
    const c = cleanCase(GUIDE_CASE, Date.parse('2026-12-23T07:00:00.000Z'));
    expect(c.payNow).toBeNull();
    expect(caseActions(c).payOnline).toBe(false);
  });

  test('unknown values are skipped, not crashed on', () => {
    const c = cleanCase(
      {
        ...GUIDE_CASE,
        status: 'archived_new',
        statusLabel: 'Something new',
        steps: [...GUIDE_CASE.steps, {key: 'x', label: 'New step', state: 'teleporting', detail: null}],
        payments: [...GUIDE_CASE.payments, {id: 'z', direction: 'sideways', amount: 1, status: 'verified'}, {id: 'y', direction: 'in', amount: 5, status: 'cancelled'}],
        payNow: {url: 'http://u.payu.in/plain-http', amount: 5},
      },
      NOW,
    );
    expect(c.statusLabel).toBe('Something new');
    expect(c.steps[5]).toEqual({key: 'x', label: 'New step', detail: null, state: 'waiting'});
    expect(c.payments.map(p => p.id)).toEqual(['b', 'c']);
    expect(c.payNow).toBeNull();
    expect(caseActions(c).canPay).toBe(false); // only `open` takes payments
  });

  test('refunds are listed as they come', () => {
    const c = cleanCase({...GUIDE_CASE, payments: [{id: 'r', direction: 'refund', amount: 25000, modeLabel: 'Bank transfer', status: 'verified', at: '2026-12-20T00:00:00Z'}]}, NOW);
    expect(c.payments).toHaveLength(1);
    expect(c.payments[0].direction).toBe('refund');
  });

  test('summary for Home / Profile is empty unless the switch is live', () => {
    const data = cleanOnboarding({hasCase: true, cases: [GUIDE_CASE]}, NOW);
    expect(journeySummary('hidden', data)).toEqual({visible: false, cases: []});
    expect(journeySummary('live', data)).toEqual({
      visible: true,
      cases: [{id: GUIDE_CASE.id, caseNo: 'FS-00005', propertyName: 'FRACSPACE AVTARA VIDA-B2', statusLabel: 'In progress', paidPercent: 40, paid: 400000, balance: 600000, canPay: true}],
    });
  });

  test('money: Indian grouping, paise only when present', () => {
    expect(money(1475000)).toBe('₹14,75,000');
    expect(money(1234.5)).toBe('₹1,234.50');
    expect(money(0)).toBe('₹0');
  });
});

describe('transfer form', () => {
  const today = new Date(2026, 11, 22, 10, 0);
  const jpg = {uri: 'file:///r.jpg', fileName: 'r.jpg', type: 'image/jpeg', fileSize: 1000};
  const ok = {caseId: 'c1', amount: '1,00,000', mode: 'bank_transfer', reference: 'UTR928374651', paidOn: today, payerName: '', picked: jpg};

  test('a good form passes and becomes the guide fields', () => {
    expect(validateTransfer(ok, {balance: 600000, today})).toEqual({});
    expect(transferFields(ok)).toEqual({
      fields: {caseId: 'c1', amount: '100000', mode: 'bank_transfer', reference: 'UTR928374651', paidOn: '2026-12-22'},
      file: {uri: 'file:///r.jpg', type: 'image/jpeg', name: 'r.jpg'},
    });
    expect(transferFields({...ok, payerName: ' Ravi Rao '}).fields.payerName).toBe('Ravi Rao');
  });

  test('amount ≥ 1 and ≤ balance', () => {
    expect(validateTransfer({...ok, amount: '0'}, {balance: 600000, today}).amount).toBe('Enter the amount you paid');
    expect(validateTransfer({...ok, amount: ''}, {balance: 600000, today}).amount).toBe('Enter the amount you paid');
    expect(validateTransfer({...ok, amount: '600001'}, {balance: 600000, today}).amount).toBe(
      'That’s more than is left to pay on this purchase (₹6,00,000). Please check the amount. If you paid more, contact your sales executive.',
    );
    expect(validateTransfer({...ok, amount: '600000'}, {balance: 600000, today})).toEqual({});
    expect(parseAmount('1,50,000.50')).toBe(150000.5);
    expect(parseAmount('1.234')).toBeNull();
  });

  test('reference needs 6 letters or digits', () => {
    expect(validateTransfer({...ok, reference: 'UT-R 12'}, {balance: 600000, today}).reference).toBe(
      'Enter the UTR / transaction reference from your bank (at least 6 characters)',
    );
    expect(validateTransfer({...ok, mode: 'cheque', reference: '123'}, {balance: 600000, today}).reference).toBe('Enter the cheque number');
    expect(validateTransfer({...ok, reference: 'UT-R 123'}, {balance: 600000, today}).reference).toBeUndefined();
  });

  test('date not in the future', () => {
    const tomorrow = new Date(2026, 11, 23, 0, 5);
    expect(validateTransfer({...ok, paidOn: tomorrow}, {balance: 600000, today}).paidOn).toBe('Enter the date it was paid');
    expect(validateTransfer({...ok, paidOn: new Date(2026, 11, 22, 23, 59)}, {balance: 600000, today}).paidOn).toBeUndefined();
    expect(ymd(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  test('file: PDF / JPG / PNG / WebP up to 10 MB', () => {
    expect(receiptFile({uri: 'content://x/1', name: 'stmt.pdf', type: 'application/pdf', size: 500}).file).toEqual({uri: 'content://x/1', type: 'application/pdf', name: 'stmt.pdf'});
    expect(receiptFile({uri: 'file:///a.webp', size: 10}).file.type).toBe('image/webp');
    expect(receiptFile({uri: 'file:///a.heic', type: 'image/heic', size: 10}).error).toBe('Upload a PDF, JPG, PNG or WebP');
    expect(receiptFile({uri: 'file:///a.jpg', type: 'image/jpeg', size: 10 * 1024 * 1024 + 1}).error).toBe('The receipt must be under 10 MB');
    expect(receiptFile(null).error).toBe('Attach the receipt or a screenshot of the transfer');
  });

  test('server errors: message as sent, placed by code', () => {
    const e = (status, code, message) => ({status, code, message});
    expect(transferError(e(409, 'duplicate_reference', 'This reference has already been submitted. If you think that’s wrong, contact your sales executive.'))).toMatchObject({
      field: 'reference',
      message: 'This reference has already been submitted. If you think that’s wrong, contact your sales executive.',
    });
    expect(transferError(e(503, 'proof_storage_off', 'Receipt upload isn’t switched on yet. Please send the receipt to your sales executive.'))).toMatchObject({
      field: null,
      message: 'Receipt upload isn’t switched on yet. Please send the receipt to your sales executive.',
    });
    expect(transferError(e(409, 'case_not_open', 'X'))).toMatchObject({field: null, reread: true});
    expect(transferError(e(409, 'case_busy', 'Y'))).toMatchObject({retry: true});
    expect(transferError(e(400, 'some_new_code', 'New text'))).toMatchObject({field: null, message: 'New text'});
    expect(transferError({status: 0, message: 'No internet connection. Check your network and try again.'}).retry).toBe(true);
  });
});

describe('Home hero (journey in progress)', () => {
  const STEPS_WAITING = GUIDE_CASE.steps.map(st => ({...st, state: st.key === 'ownership' || st.key === 'documents' ? 'locked' : 'waiting'}));
  const booking = {...GUIDE_CASE, money: {...GUIDE_CASE.money, paid: 0, balance: 1000000, paidPercent: 0, bookingPaid: false}, payNow: {...GUIDE_CASE.payNow, amount: 25000}, steps: STEPS_WAITING, payments: []};

  test('the board: booking next, Pay the link amount', () => {
    const h = journeyHero(cleanCase(booking, NOW));
    expect(h).toMatchObject({
      kicker: 'Your purchase · FS-00005',
      title: 'FRACSPACE AVTARA VIDA-B2',
      meta: '1 fraction · Hyderabad · ₹10,00,000. Pay the booking amount to reserve your fraction.',
      nextLabel: 'Booking amount',
      current: 1,
      total: 5,
      progress: 0,
      cta: {label: 'Pay ₹25,000', to: {name: 'MyPurchase', params: {caseId: GUIDE_CASE.id}}},
      open: {name: 'MyPurchase', params: {caseId: GUIDE_CASE.id}},
    });
    expect(h.segs).toEqual(['now', '', '', '', '']);
  });

  test('guide example: payment next (KYC already done), steps as sent', () => {
    const h = journeyHero(cleanCase(GUIDE_CASE, NOW));
    expect(h.nextLabel).toBe('Full payment');
    expect(h.segs).toEqual(['done', 'now', 'done', '', '']);
    expect(h.current).toBe(2);
    expect(h.progress).toBe(0.4);
    expect(h.meta).toBe('1 fraction · Hyderabad · ₹10,00,000. Booking confirmed. Pay the balance to own your fraction in full.');
    expect(h.cta.label).toBe('Pay ₹3,00,000');
  });

  test('no link: Make a payment by transfer; transfer being verified: no pay button', () => {
    expect(journeyHero(cleanCase({...GUIDE_CASE, payNow: null}, NOW)).cta).toMatchObject({label: 'Make a payment', to: {name: 'MyPurchase'}});
    const v = journeyHero(cleanCase({...GUIDE_CASE, payNow: null, money: {...GUIDE_CASE.money, beingVerified: 100000}}, NOW));
    expect(v.meta).toBe('1 fraction · Hyderabad · ₹10,00,000. ₹1,00,000 is being verified. We’ll update this once it’s confirmed.');
    expect(v.cta).toMatchObject({label: 'View my purchase', to: {name: 'MyPurchase'}});
  });

  test('paid in full, KYC next: Complete KYC', () => {
    const steps = GUIDE_CASE.steps.map(st => ({...st, state: st.key === 'kyc' ? 'in_progress' : st.key === 'booking' || st.key === 'payment' ? 'done' : 'locked'}));
    const h = journeyHero(cleanCase({...GUIDE_CASE, steps, payNow: null, money: {...GUIDE_CASE.money, fullyPaid: true, balance: 0}, kyc: {status: 'in_progress', label: 'In progress', verified: false}}, NOW));
    expect(h.nextLabel).toBe('KYC');
    expect(h.meta).toBe('1 fraction · Hyderabad · ₹10,00,000. Paid in full. Finish a 3-minute KYC to get your ownership documents.');
    expect(h.cta).toEqual({label: 'Complete KYC', to: {name: 'MyPurchase', params: {caseId: GUIDE_CASE.id}}});
  });

  test('paused: says so, no pay', () => {
    const h = journeyHero(cleanCase({...GUIDE_CASE, status: 'on_hold', statusLabel: 'Paused', payNow: null}, NOW));
    expect(h.meta).toBe('1 fraction · Hyderabad · ₹10,00,000. This purchase is paused. Please contact your sales executive.');
    expect(h.cta.label).toBe('View my purchase');
  });

  test('nothing to show: all done or completed; Home takes the first case that has a step left', () => {
    const allDone = {...GUIDE_CASE, steps: GUIDE_CASE.steps.map(st => ({...st, state: 'done'}))};
    expect(journeyHero(cleanCase(allDone, NOW))).toBeNull();
    expect(journeyHero(cleanCase({...GUIDE_CASE, status: 'completed'}, NOW))).toBeNull();
    expect(heroCase([cleanCase({...allDone, id: 'x'}, NOW), cleanCase(GUIDE_CASE, NOW)]).caseId).toBe(GUIDE_CASE.id);
    expect(heroCase([])).toBeNull();
  });
});

describe('review fixes', () => {
  test('just back from PayU: the link is not offered again, Home says we’ll confirm', () => {
    const c = cleanCase(GUIDE_CASE, NOW);
    expect(caseActions(c, {confirming: true})).toMatchObject({payOnline: false, bankTransfer: true, canPay: true});
    const h = journeyHero(c, {confirming: true});
    expect(h.meta).toBe('1 fraction · Hyderabad · ₹10,00,000. We’ll confirm your payment in a few minutes.');
    expect(h.cta.label).toBe('View my purchase');
    expect(heroCase([c], () => true).cta.label).toBe('View my purchase');
  });

  test('KYC under review or not approved: no "Complete KYC"', () => {
    const steps = GUIDE_CASE.steps.map(st => ({...st, state: st.key === 'kyc' ? 'in_progress' : st.key === 'booking' || st.key === 'payment' ? 'done' : 'locked'}));
    const paid = {...GUIDE_CASE, steps, payNow: null, money: {...GUIDE_CASE.money, fullyPaid: true, balance: 0}};
    const review = cleanCase({...paid, kyc: {status: 'pending_review', label: 'Being reviewed', verified: false}}, NOW);
    expect(kycTodo(review)).toBe(false);
    expect(journeyHero(review)).toMatchObject({meta: '1 fraction · Hyderabad · ₹10,00,000. Paid in full. KYC: Being reviewed.', cta: {label: 'View my purchase'}});
    expect(kycTodo(cleanCase({...paid, kyc: {status: 'rejected', label: 'Needs attention', verified: false}}, NOW))).toBe(false);
    expect(kycTodo(cleanCase({...paid, kyc: {status: 'in_progress', label: 'In progress', verified: false}}, NOW))).toBe(true);
  });

  test('decimal comma amounts', () => {
    expect(parseAmount('2500,50')).toBe(2500.5);
    expect(parseAmount('2500,5')).toBe(2500.5);
    expect(parseAmount('1,00,000')).toBe(100000);
    expect(parseAmount('25,000')).toBe(25000);
    expect(parseAmount('1,00,000.50')).toBe(100000.5);
  });

  test('no answer to an upload: look again before any retry', () => {
    expect(transferError({status: 0, message: 'No internet connection. Check your network and try again.'})).toMatchObject({reread: true, retry: true});
  });

  test('Android UPI intent links open the UPI app', () => {
    const {appUrl} = require('../src/features/journey/logic');
    expect(appUrl('intent://pay?pa=x@ybl&am=1#Intent;scheme=upi;package=com.phonepe.app;end')).toBe('upi://pay?pa=x@ybl&am=1');
    expect(appUrl('upi://pay?pa=x')).toBe('upi://pay?pa=x');
    expect(appUrl('intent://x#Intent;package=a;end')).toBe('intent://x#Intent;package=a;end');
  });
});

test('401: log in again only when the login is gone', () => {
  const {sessionGone} = require('../src/features/journey/logic');
  expect(sessionGone({status: 401, message: 'Invalid token.'})).toBe(true);
  expect(sessionGone({status: 401, message: 'Access denied. No token provided'})).toBe(true);
  expect(sessionGone({status: 401, message: 'Unauthorized'})).toBe(false);
  expect(sessionGone({status: 404, message: 'x'})).toBe(false);
  expect(transferError({status: 401, code: 'no_user', message: 'Sign in again'})).toMatchObject({signIn: true, message: 'Sign in again'});
});

describe('remaining fixes', () => {
  test('account key: email, else phone, else the login token (never the raw token)', () => {
    const {accountKey} = require('../src/features/journey/store');
    expect(accountKey({userEmail: 'A@B.c'})).toBe('e:a@b.c');
    expect(accountKey({userEmail: '', userDetails: {email: 'x@y.z'}})).toBe('e:x@y.z');
    expect(accountKey({userEmail: '', userPhone: '+91 98765 43210'})).toBe('p:+919876543210');
    const t1 = accountKey({userEmail: '', userPhone: '', token: 'token-one'});
    const t2 = accountKey({userEmail: '', userPhone: '', token: 'token-two'});
    expect(t1).toMatch(/^t:/);
    expect(t1).not.toContain('token-one');
    expect(t1).not.toBe(t2);
    expect(accountKey({userEmail: '', token: ''})).toBeNull();
  });

  test('"Payment successful" only for a new PayU payment', () => {
    const {confirmState} = require('../src/features/journey/store');
    const c = cleanCase(GUIDE_CASE, NOW);
    const seen = c.payments.map(p => p.id);
    const conf = {[c.id]: {at: NOW, seen}};
    expect(confirmState(c, conf, NOW + 1000)).toBe('confirming');
    // A bank transfer verified meanwhile is not the PayU payment.
    const transfer = {...c, payments: [{id: 'bt', direction: 'in', amount: 5, mode: 'bank_transfer', status: 'verified'}, ...c.payments]};
    expect(confirmState(transfer, conf, NOW + 1000)).toBe('confirming');
    const payu = {...c, payments: [{id: 'pu', direction: 'in', amount: 300000, mode: 'payu_link', status: 'verified'}, ...c.payments]};
    expect(confirmState(payu, conf, NOW + 1000)).toBe('confirmed');
    const checking = {...c, payments: [{id: 'pu', direction: 'in', amount: 299000, mode: 'payu_link', status: 'pending_verification'}, ...c.payments]};
    expect(confirmState(checking, conf, NOW + 1000)).toBeNull(); // the "being verified" banner takes over
    expect(confirmState(c, conf, NOW + 16 * 60 * 1000)).toBeNull();
  });

  test('paid on: India’s date counts for customers behind India', () => {
    const {latestPaidOn} = require('../src/features/journey/logic');
    // 23 Dec 03:30 UTC = 09:00 in India; a phone in the US still shows 22 Dec.
    const t = Date.parse('2026-12-23T03:30:00Z');
    expect(latestPaidOn(t) >= '2026-12-23').toBe(true);
    // Never beyond India's today or the phone's today.
    expect(latestPaidOn(Date.parse('2026-12-22T10:00:00Z')) <= '2026-12-23').toBe(true);
  });
});

test('PayU result page closes the payment sheet', () => {
  const {isPayUResult} = require('../src/features/journey/logic');
  expect(isPayUResult('https://txncdn.payubiz.in/newResponse?mihpayid=55f8&token=28')).toBe(true);
  expect(isPayUResult('https://secure.payu.in/response?x=1')).toBe(true);
  expect(isPayUResult('https://u.payu.in/AbCd123')).toBe(false);
  expect(isPayUResult('https://secure.payu.in/_payment')).toBe(false);
  expect(isPayUResult('https://evil.example/newResponse?payu.in')).toBe(false);
});

describe('paymentRequest (backend, 23 Dec)', () => {
  const {cleanCase: clean, caseActions: actions, journeyHero: hero, journeyPushLink, isJourneyPush} = require('../src/features/journey/logic');
  const BANK = {accountName: 'Fracspace', accountNumber: '123456789', ifsc: 'UTIB0000001', bankName: 'Axis', branch: null, upiId: null};
  const REQ = {
    id: 'r1',
    amount: 25000,
    method: 'bank',
    methodLabel: 'Bank transfer',
    state: 'open',
    stateLabel: 'Waiting for your payment',
    received: 0,
    beingVerified: 0,
    left: 25000,
    dueDate: '2026-12-23T18:29:59.000Z',
    note: null,
    requestedAt: '2026-12-23T09:58:39.857Z',
    payNow: null,
    bankTransfer: BANK,
    quoteReference: 'FS-00009',
  };
  const make = (r, extra = {}) => clean({...GUIDE_CASE, payNow: null, paymentRequest: r, ...extra}, NOW);

  test('bank request: Pay ₹left opens the bank details, no Pay online', () => {
    const c = make(REQ);
    expect(c.paymentRequest).toMatchObject({amount: 25000, left: 25000, method: 'bank', quoteReference: 'FS-00009'});
    const a = actions(c);
    expect(a).toMatchObject({payOnline: false, bankTransfer: true, canPay: true, payAmount: 25000});
    expect(a.bank.accountNumber).toBe('123456789');
    const h = hero(c);
    expect(h.cta.label).toBe('Pay ₹25,000');
    expect(h.cta.to).toEqual({name: 'MyPurchase', params: {caseId: c.id}});
    expect(h.meta).toContain('Waiting for your payment · Due');
  });

  test('part paid: what is left', () => {
    const a = actions(make({...REQ, state: 'part_paid', received: 10000, left: 15000}));
    expect(a.payAmount).toBe(15000);
  });

  test('online request: its own link; none while confirming or without a link', () => {
    const link = {url: 'https://u.payu.in/req', amount: 25000, expiresAt: '2099-01-01T00:00:00.000Z'};
    const c = make({...REQ, method: 'payu', payNow: link});
    expect(actions(c)).toMatchObject({payOnline: true, payAmount: 25000, canPay: true});
    expect(actions(c).link.url).toBe('https://u.payu.in/req');
    expect(actions(c, {confirming: true}).canPay).toBe(false);
    expect(actions(make({...REQ, method: 'payu', payNow: null})).canPay).toBe(false);
  });

  test('being_verified, link_closed and new states: stateLabel only', () => {
    for (const state of ['being_verified', 'link_closed', 'something_new']) {
      const c = make({...REQ, state, stateLabel: 'Label'});
      expect(actions(c)).toMatchObject({canPay: false, payOnline: false, bankTransfer: false, payAmount: null});
      expect(hero(c).cta.label).toBe('View my purchase');
    }
  });

  test('no request: unchanged; paused case: nothing to pay', () => {
    expect(make(null).paymentRequest).toBeNull();
    expect(actions(make(REQ, {status: 'on_hold'})).canPay).toBe(false);
  });

  test('rejected receipts are kept with their reason; refunds never', () => {
    const c = clean(
      {
        ...GUIDE_CASE,
        payments: [
          {id: 'x', direction: 'in', amount: 100, status: 'rejected', rejectedReason: 'UTR not found'},
          {id: 'w', direction: 'refund', amount: 100, status: 'rejected'},
        ],
      },
      NOW,
    );
    expect(c.payments.map(p => [p.id, p.rejectedReason])).toEqual([['x', 'UTR not found']]);
  });

  test('purchase pushes open My purchase for their case', () => {
    expect(isJourneyPush({type: 'onboarding_payment_request'})).toBe(true);
    expect(journeyPushLink({type: 'onboarding_payment_received', caseId: 'c1'})).toMatchObject({deep_link_value: 'my_purchase', deep_link_sub1: 'c1'});
    expect(journeyPushLink({type: 'other', x: 1})).toEqual({type: 'other', x: 1});
  });
});

describe('documents and ownership (backend, 28 Dec)', () => {
  const L = require('../src/features/journey/logic');
  // The guide's own sample (Stage 6).
  const DOCS = {
    state: 'ready',
    stateLabel: 'Ready',
    message: 'Your ownership documents are ready. Open each one, check your details, and confirm you have received them.',
    items: [
      {id: '6b2ba7195b31c6df6f096510', kind: 'agreement', title: 'Fractional ownership agreement', fileType: 'pdf', sizeBytes: 184220, version: 1, issuedAt: '2026-12-23T10:48:57.238Z', opened: false, signed: false, statusLabel: 'Unsigned copy'},
      {id: '6b2ba7195b31c6df6f096535', kind: 'allotment_letter', title: 'Allotment letter', fileType: 'pdf', sizeBytes: 48210, version: 1, issuedAt: '2026-12-23T10:48:57.238Z', opened: false, signed: false, statusLabel: 'Unsigned copy'},
      {id: '6b2ba7195b31c6df6f096549', kind: 'payment_certificate', title: 'Payment certificate', fileType: 'pdf', sizeBytes: 2486, version: 1, issuedAt: '2026-12-23T10:48:57.238Z', opened: false, signed: false, statusLabel: null},
    ],
    signing: 'waiting',
    signingLabel: 'The signed original will appear here once signing is complete.',
    sentAt: '2026-12-23T10:48:57.238Z',
    acknowledgedAt: null,
    canAcknowledge: true,
  };

  test('ready: the list, tags and confirm button as sent', () => {
    const d = L.cleanDocuments(DOCS);
    expect(d).toMatchObject({state: 'ready', canAcknowledge: true, signing: 'waiting'});
    expect(d.items).toHaveLength(3);
    expect(d.items[0]).toMatchObject({title: 'Fractional ownership agreement', fileType: 'pdf', opened: false, statusLabel: 'Unsigned copy'});
    expect(d.items[2].statusLabel).toBeNull();
    expect(L.fileLine(d.items[0])).toBe('PDF · 180 KB');
    expect(L.fileLine(d.items[2])).toBe('PDF · 2 KB');
    expect(L.fileLine({fileType: 'png', sizeBytes: 1572864})).toBe('PNG · 1.5 MB');
  });

  test('unknown state is locked; missing object is null (plain step)', () => {
    expect(L.cleanDocuments({...DOCS, state: 'archived'})).toMatchObject({state: 'locked', items: [], canAcknowledge: false});
    expect(L.cleanDocuments(undefined)).toBeNull();
    expect(L.cleanDocuments({state: 'preparing', canAcknowledge: true, items: DOCS.items})).toMatchObject({items: [], canAcknowledge: false});
  });

  test('confirm button follows canAcknowledge, also on a completed case', () => {
    const d = L.cleanDocuments({...DOCS, canAcknowledge: false});
    expect(d.canAcknowledge).toBe(false);
    const signed = L.cleanDocuments({...DOCS, items: [{...DOCS.items[0], id: 'new', version: 2, signed: true, statusLabel: 'Signed'}], signing: 'signed'});
    expect(signed.canAcknowledge).toBe(true);
    expect(signed.items[0].signed).toBe(true);
  });

  test('ownership: added with a holding; a test account has no button', () => {
    expect(L.cleanOwnership({state: 'added', fractions: 1, addedAt: '2026-12-23T10:48:58.198Z', holdingId: '6b2ba71a5b31c6df6f096939', test: false})).toMatchObject({state: 'added', holdingId: '6b2ba71a5b31c6df6f096939'});
    expect(L.cleanOwnership({state: 'added', fractions: 1, holdingId: 'x', test: true}).holdingId).toBeNull();
    expect(L.cleanOwnership({state: 'later'}).state).toBe('locked');
    expect(L.cleanOwnership(null)).toBeNull();
  });

  test('cleanCase keeps both objects', () => {
    const c = L.cleanCase({id: 'c1', documents: DOCS, ownership: {state: 'waiting'}});
    expect(c.documents.state).toBe('ready');
    expect(c.ownership.state).toBe('waiting');
    expect(L.cleanCase({id: 'c1'}).documents).toBeNull();
  });

  test('document errors: 404 re-reads, 503 try later, 409 shows the message', () => {
    const E = (status, code, message) => Object.assign(new Error(message), {status, code});
    expect(L.documentError(E(404, 'document_not_found', 'Replaced'))).toMatchObject({message: 'Replaced', reread: true, gone: true});
    expect(L.documentError(E(503, 'proof_storage_off', 'x'))).toMatchObject({message: 'Try again later', reread: false});
    expect(L.documentError(E(409, 'documents_not_ready', 'Not sent yet'))).toMatchObject({message: 'Not sent yet', reread: true});
    expect(L.documentError(E(401, null, 'Invalid token.'))).toMatchObject({signIn: true});
  });

  test('the two new pushes open My purchase on their case', () => {
    expect(L.journeyPushLink({type: 'onboarding_documents_ready', caseId: 'c9'})).toMatchObject({deep_link_value: 'my_purchase', deep_link_sub1: 'c9'});
    expect(L.isJourneyPush({type: 'onboarding_ownership_added'})).toBe(true);
  });

  test('Home hero: documents ready shows the server line', () => {
    const steps = [
      {key: 'booking', label: 'Booking amount', state: 'done', detail: 'Received'},
      {key: 'payment', label: 'Full payment', state: 'done', detail: 'Paid in full'},
      {key: 'kyc', label: 'KYC', state: 'done', detail: 'Verified'},
      {key: 'documents', label: 'Ownership documents', state: 'in_progress', detail: 'Ready: open and confirm'},
      {key: 'ownership', label: 'Fractions in your portfolio', state: 'in_progress', detail: 'Being added to your portfolio'},
    ];
    const c = L.cleanCase({id: 'c1', status: 'open', money: {paid: 10, balance: 0, fullyPaid: true, bookingPaid: true}, steps, documents: DOCS});
    expect(L.journeyHero(c).meta).toContain('Your ownership documents are ready.');
  });
});

describe('pay in the app with the PayU SDK (backend, 28 Dec)', () => {
  const L = require('../src/features/journey/logic');
  // The guide's payInApp sample.
  const PAY_IN_APP = {
    available: true,
    reason: null,
    message: null,
    left: 1460000,
    minAmount: 1000,
    maxAmount: 1460000,
    amounts: [
      {key: 'requested', label: 'Requested by Fracspace', amount: 51000, dueDate: '2027-01-02T18:29:59.000Z'},
      {key: 'balance', label: 'Full balance', amount: 1460000, dueDate: null},
    ],
    processing: null,
    testCharge: null,
  };
  const withApp = (app, over = {}) => L.cleanCase({...GUIDE_CASE, payInApp: app, ...over}, NOW);

  it('reads payInApp as sent; missing means off', () => {
    const p = L.cleanPayInApp(PAY_IN_APP);
    expect(p.available).toBe(true);
    expect(p.amounts.map(a => [a.key, a.amount])).toEqual([
      ['requested', 51000],
      ['balance', 1460000],
    ]);
    expect(p.minAmount).toBe(1000);
    expect(L.cleanPayInApp(undefined)).toBeNull();
    expect(L.cleanCase(GUIDE_CASE, NOW).payInApp).toBeNull();
    expect(L.cleanPayInApp({available: true, amounts: [{key: 'x', amount: 0, label: 'Zero'}, {amount: 5}], testCharge: 1}).amounts).toEqual([]);
    expect(L.cleanPayInApp({available: true, testCharge: 1}).testCharge).toBe(1);
  });

  it('replaces the PayU link when available; bank transfer stays', () => {
    const off = L.caseActions(L.cleanCase(GUIDE_CASE, NOW));
    expect(off.inApp).toBe(false);
    const a = L.caseActions(withApp(PAY_IN_APP));
    expect(a.inApp).toBe(true);
    expect(a.payOnline).toBe(false);
    expect(a.link).toBeNull();
    expect(a.canPay).toBe(true);
    expect(a.bankTransfer).toBe(!!L.cleanCase(GUIDE_CASE, NOW).bankTransfer);
  });

  it('app_pay_off shows nothing and keeps the link; other reasons show the message', () => {
    const off = L.caseActions(withApp({...PAY_IN_APP, available: false, reason: 'app_pay_off', message: 'Off'}));
    expect(off.inApp).toBe(false);
    expect(off.appNote).toBeNull();
    expect(off.link).toEqual(L.cleanCase(GUIDE_CASE, NOW).payNow);
    const busy = L.caseActions(withApp({...PAY_IN_APP, available: false, reason: 'nothing_to_collect', message: 'Nothing to pay right now.'}));
    expect(busy.appNote).toBe('Nothing to pay right now.');
  });

  it('processing: the being-confirmed line, not the same message twice', () => {
    const p = {...PAY_IN_APP, available: false, reason: 'payment_processing', message: 'Still confirming', processing: {attemptId: 'OP1', amount: 40000, startedAt: '2026-12-22T05:58:00.000Z'}};
    const a = L.caseActions(withApp(p));
    expect(a.processing.amount).toBe(40000);
    expect(a.appNote).toBeNull();
    expect(a.canPay).toBe(true); // bank transfer is still there
  });

  it('a request paid in the app: Pay fills in what is left', () => {
    const req = {id: 'r1', amount: 51000, method: 'app', state: 'open', stateLabel: 'Waiting for payment', left: 51000};
    const a = L.caseActions(withApp(PAY_IN_APP, {paymentRequest: req}));
    expect(a.request.method).toBe('app');
    expect(a.payAmount).toBe(51000);
    expect(a.inApp).toBe(true);
    // Paying in the app off: an app request offers no Pay button of its own.
    const off = L.caseActions(withApp(undefined, {paymentRequest: req}));
    expect(off.payAmount).toBeNull();
  });

  it('checks a typed amount against the limits', () => {
    const p = L.cleanPayInApp(PAY_IN_APP);
    expect(L.appAmountError(null, p)).toBe('Enter an amount');
    expect(L.appAmountError(500, p)).toMatch('₹1,000');
    expect(L.appAmountError(2000000, p)).toMatch('₹14,60,000');
    expect(L.appAmountError(51000, p)).toBeNull();
  });

  it('keeps the hash call under app-payments', () => {
    expect(L.appHashPath({hashEndpoint: '/api/v1/onboarding/me/app-payments/hash'})).toBe('/onboarding/me/app-payments/hash');
    expect(L.appHashPath({hashEndpoint: 'https://evil.example/hash'})).toBe('/onboarding/me/app-payments/hash');
    expect(L.appHashPath({})).toBe('/onboarding/me/app-payments/hash');
  });

  it('only next "success" is paid; anything unreadable is pending', () => {
    const ok = L.cleanAppResult({next: 'success', shouldPoll: false, message: '₹1,50,000 received.', payment: {amount: 150000, receiptNo: 'FS-R-00023', verified: true}});
    expect(ok).toMatchObject({next: 'success', shouldPoll: false, payment: {receiptNo: 'FS-R-00023', verified: true}});
    const odd = L.cleanAppResult({next: 'paid'});
    expect(odd.next).toBe('pending');
    expect(odd.shouldPoll).toBe(true);
    expect(L.cleanAppResult({next: 'pending', pollAfterMs: 50}).pollAfterMs).toBe(1000);
    expect(L.cleanAppResult({next: 'failed', shouldPoll: true}).shouldPoll).toBe(false);
  });

  it('maps SDK events to outcomes; a checkout closed before paying is failed', () => {
    expect(L.appOutcome({event: 'onPaymentSuccess'})).toBe('success');
    expect(L.appOutcome({event: 'onPaymentCancel'})).toBe('cancelled');
    expect(L.appOutcome({})).toBe('error');
    const pending = L.cleanAppResult({next: 'pending'});
    expect(L.closedBeforePaying({event: 'onPaymentCancel', isTxnInitiated: false}, pending).next).toBe('failed');
    expect(L.closedBeforePaying({event: 'onPaymentCancel', isTxnInitiated: true}, pending).next).toBe('pending');
  });

  it('start errors: amount under the field, the rest as a banner, re-read when the case changed', () => {
    const E = (status, code, message) => ({status, code, message});
    expect(L.appPayError(E(400, 'amount_too_low', 'At least ₹1,000'))).toMatchObject({field: 'amount', message: 'At least ₹1,000'});
    expect(L.appPayError(E(409, 'payment_just_received', 'We just received ₹25,000. Nothing was charged.'))).toMatchObject({field: null, reread: true});
    expect(L.appPayError(E(403, 'app_pay_off', 'Off'))).toMatchObject({reread: true});
    expect(L.appPayError(E(409, 'case_busy', 'Try again'))).toMatchObject({retry: true, reread: false});
    expect(L.appPayError(E(503, 'gateway_unavailable', 'PayU is down'))).toMatchObject({retry: true});
    expect(L.appPayError(E(0, undefined, undefined))).toMatchObject({retry: true, reread: true});
  });

  it('reminder push; payWith "app" opens the pay screen', () => {
    expect(L.isJourneyPush({type: 'onboarding_payment_reminder'})).toBe(true);
    expect(L.journeyPushLink({type: 'onboarding_payment_reminder', caseId: 'c1', payWith: 'app'})).toMatchObject({deep_link_value: 'my_purchase', deep_link_sub1: 'c1', deep_link_sub2: 'pay'});
    expect(L.journeyPushLink({type: 'onboarding_payment_request', caseId: 'c1', payWith: 'payu'}).deep_link_sub2).toBeUndefined();
  });

  it('Home hero says a payment is being confirmed', () => {
    const p = {...PAY_IN_APP, processing: {attemptId: 'OP1', amount: 40000, startedAt: null}};
    const h = L.journeyHero(withApp(p));
    expect(h.meta).toContain('₹40,000 is being confirmed.');
  });
});

describe('payment plan (backend, 28 Dec)', () => {
  const L = require('../src/features/journey/logic');
  // The guide's example: ₹4,00,000 paid on 20 Dec, before the due date.
  const PLAN = {
    total: 1000000, paid: 425000, beingVerified: 0, left: 575000,
    fullPaymentBy: '2027-02-26T00:00:00.000Z', overdue: 0,
    next: {no: 3, label: 'Part payment 2', dueDate: '2027-01-17T00:00:00.000Z', amount: 200000, overdue: false},
    rows: [
      {no: 1, kind: 'booking', label: 'Booking amount', dueDate: '2026-12-01T00:00:00.000Z', amount: 25000, paid: 25000, beingVerified: 0, left: 0, status: 'paid', statusLabel: 'Paid', paidAt: '2026-12-01T00:00:00.000Z'},
      {no: 2, kind: 'part', label: 'Part payment 1', dueDate: '2027-01-02T00:00:00.000Z', amount: 300000, paid: 300000, beingVerified: 0, left: 0, status: 'paid', statusLabel: 'Paid', paidAt: '2026-12-20T00:00:00.000Z'},
      {no: 3, kind: 'part', label: 'Part payment 2', dueDate: '2027-01-17T00:00:00.000Z', amount: 300000, paid: 100000, beingVerified: 0, left: 200000, status: 'part_paid', statusLabel: 'Part paid', paidAt: null},
      {no: 4, kind: 'final', label: 'Final payment', dueDate: '2027-02-26T00:00:00.000Z', amount: 375000, paid: 0, beingVerified: 0, left: 375000, status: 'upcoming', statusLabel: 'Upcoming', paidAt: null},
    ],
  };
  const now = new Date('2026-12-28T06:00:00.000Z');

  test('the guide example is kept as sent', () => {
    const p = L.cleanPaymentPlan(PLAN);
    expect(p.rows.map(r => [r.key, r.status, r.left])).toEqual([['1', 'paid', 0], ['2', 'paid', 0], ['3', 'part_paid', 200000], ['4', 'upcoming', 375000]]);
    expect(p.next).toEqual({label: 'Part payment 2', dueDate: '2027-01-17T00:00:00.000Z', amount: 200000, overdue: false});
    expect([p.total, p.paid, p.left, p.overdue]).toEqual([1000000, 425000, 575000, 0]);
    expect(L.cleanCase({...GUIDE_CASE, paymentPlan: PLAN}, NOW).paymentPlan.rows).toHaveLength(4);
  });

  test('older purchases (null), no rows or junk → no table', () => {
    expect(L.cleanCase({...GUIDE_CASE, paymentPlan: null}, NOW).paymentPlan).toBeNull();
    expect(L.cleanCase(GUIDE_CASE, NOW).paymentPlan).toBeNull();
    expect(L.cleanPaymentPlan({rows: []})).toBeNull();
    expect(L.cleanPaymentPlan('x')).toBeNull();
    expect(L.cleanPaymentPlan({rows: [{label: 'No amount'}, null, {amount: 5}]})).toBeNull();
  });

  test('an unknown status is drawn as upcoming but keeps its label; next null when nothing is left', () => {
    const p = L.cleanPaymentPlan({...PLAN, next: null, rows: [{...PLAN.rows[3], status: 'waived', statusLabel: 'Waived'}]});
    expect(p.rows[0]).toMatchObject({status: 'upcoming', statusLabel: 'Waived'});
    expect(p.next).toBeNull();
  });

  test('dates are days in UTC, never moved by the phone time zone', () => {
    expect(L.planDay('2027-01-17T00:00:00.000Z', now)).toBe('17 Jan 2027');
    expect(L.planDay('2026-12-01T00:00:00.000Z', now)).toBe('1 Dec');
    expect(L.planDay(null, now)).toBe('');
  });

  test('the line under each row follows its status', () => {
    const rows = L.cleanPaymentPlan(PLAN).rows;
    expect(L.planRowSub(rows[1], now)).toBe('Paid on 20 Dec');
    expect(L.planRowSub({...rows[1], paidAt: null}, now)).toBe('Paid');
    expect(L.planRowSub(rows[2], now)).toBe('₹1,00,000 paid · ₹2,00,000 left');
    expect(L.planRowSub(rows[3], now)).toBe('Due 26 Feb 2027');
    expect(L.planRowSub({...rows[2], status: 'overdue'}, now)).toBe('₹2,00,000 left · Due 17 Jan 2027');
    expect(L.planRowSub({...rows[3], status: 'being_verified'}, now)).toBe('Due 26 Feb 2027');
  });
});

describe('exit terms and promised stays (backend, 29 Dec)', () => {
  const L = require('../src/features/journey/logic');
  test('labels and texts as sent; null or empty hides them', () => {
    expect(L.cleanExitTerms({lockInMonths: 12, lockInLabel: '1 year', noticeDays: 90, noticeLabel: '90 days', summary: ' S ', clause: 'C'})).toEqual({lockIn: '1 year', notice: '90 days', summary: 'S', clause: 'C'});
    expect(L.cleanExitTerms(null)).toBeNull();
    expect(L.cleanExitTerms({lockInMonths: 12})).toBeNull();
    expect(L.cleanPromisedStays({daysPerYear: 7, scope: 'any', scopeLabel: 'Anywhere', label: '7 days a year', usable: false})).toEqual({label: '7 days a year', scopeLabel: 'Anywhere', usable: false});
    expect(L.cleanPromisedStays({daysPerYear: 7})).toBeNull();
    expect(L.cleanPromisedStays(null)).toBeNull();
  });
  test('on each case', () => {
    const c = L.cleanCase({id: 'x', exitTerms: {noticeLabel: '90 days'}, complimentaryStays: {label: '7 days a year', usable: true}});
    expect(c.exitTerms).toEqual({lockIn: null, notice: '90 days', summary: null, clause: null});
    expect(c.promisedStays).toEqual({label: '7 days a year', scopeLabel: null, usable: true});
    expect(L.cleanCase({id: 'y'}).exitTerms).toBeNull();
  });
});

describe('signing the agreement (4.4)', () => {
  const L = require('../src/features/journey/logic');
  const sig = (status, extra = {}) => ({id: 's1', caseId: 'c1', caseNo: 'FS-00063', title: 'Fractional ownership agreement', status, signedAt: null, url: null, expiresAt: null, ...extra});

  it('cleanSignings: known statuses only, url only on your_turn and https', () => {
    const list = L.cleanSignings({
      signings: [
        sig('your_turn', {url: 'https://sandbox.leegality.com/sign/3b01', expiresAt: '2099-12-31T13:00:00.000Z'}),
        sig('signed', {id: 's2', url: 'https://x.y/z', signedAt: '2026-12-27T04:45:00.000Z'}),
        sig('your_turn', {id: 's3', url: 'http://plain.example'}),
        sig('something_new', {id: 's4'}),
        {status: 'paused'},
      ],
    });
    expect(list.map(x => [x.id, x.status, x.url])).toEqual([
      ['s1', 'your_turn', 'https://sandbox.leegality.com/sign/3b01'],
      ['s2', 'signed', null],
      ['s3', 'your_turn', null],
    ]);
    expect(L.cleanSignings(null)).toEqual([]);
  });

  it('signingFor: the newest one of this purchase', () => {
    const list = [sig('paused', {id: 'new'}), sig('signed', {id: 'old'}), sig('not_yet', {id: 'other', caseId: 'c2'})];
    expect(L.signingFor(list, 'c1').id).toBe('new');
    expect(L.signingFor(list, 'c9')).toBeNull();
    expect(L.signingFor(null, 'c1')).toBeNull();
  });

  it('signCard: texts per status, expired / no url reads as on hold, signed hidden once in the documents', () => {
    const turn = sig('your_turn', {url: 'https://l.example/s', expiresAt: '2099-01-01T00:00:00.000Z'});
    expect(L.signCard(turn)).toMatchObject({status: 'your_turn', label: 'Your turn', button: 'Read and sign', tone: 'blue'});
    expect(L.signCard({...turn, expiresAt: null})).toMatchObject({button: 'Read and sign'});
    expect(L.signCard(turn, {slow: true})).toMatchObject({text: 'If you’ve just signed, this can take a few minutes to update.', button: 'Open again'});
    expect(L.signCard({...turn, expiresAt: '2020-01-01T00:00:00.000Z'})).toMatchObject({status: 'paused', label: 'On hold'});
    expect(L.signCard({...turn, url: null}).button).toBeUndefined();
    expect(L.signCard(sig('not_yet'))).toMatchObject({label: 'Being signed', title: 'Fracspace signs first'});
    expect(L.signCard(sig('signed_by_you'))).toMatchObject({label: 'Signed by you', tone: 'green'});
    expect(L.signCard(sig('signed'))).toMatchObject({label: 'Signed', tone: 'green'});
    expect(L.signCard(sig('signed'), {docsSigning: 'signed'})).toBeNull();
    expect(L.signCard(sig('paused'))).toMatchObject({tone: 'amber'});
    expect(L.signCard(sig('nope'))).toBeNull();
    expect(L.signCard(null)).toBeNull();
  });

  it('the agreement push opens My purchase on its case', () => {
    expect(L.isJourneyPush({type: 'onboarding_agreement_to_sign'})).toBe(true);
    expect(L.journeyPushLink({type: 'onboarding_agreement_to_sign', caseId: 'c1'})).toMatchObject({deep_link_value: 'my_purchase', deep_link_sub1: 'c1'});
  });
});

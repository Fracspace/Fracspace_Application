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

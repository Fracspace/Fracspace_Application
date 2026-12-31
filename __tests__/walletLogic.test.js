import {
  WITHDRAW_LIMIT,
  accountErrors,
  accountsOf,
  amountError,
  chip,
  clock,
  groupHistory,
  isNoWallet,
  lastQuarterLabel,
  quarterPaid,
  limitMatters,
  otpChannel,
  quarterEndKey,
  walletNoteOf,
  quartersOf,
  withdrawCap,
  withdrawalDetailOf,
  withdrawalWindow,
} from '../src/features/wallet/logic';

const H = 3600e3;
const now = Date.parse('2026-12-02T10:00:00Z');
const iso = ms => new Date(ms).toISOString();

describe('withdrawalWindow', () => {
  it('is inactive with no recent withdrawals', () => {
    const w = withdrawalWindow([{transactionType: 'deposit', amount: 5000, completedAt: iso(now - H)}], now);
    expect(w).toEqual({active: false, requested: 0, left: WITHDRAW_LIMIT, endsAt: null, msLeft: 0});
  });

  it('sums withdrawals in the last 48h and times from the oldest', () => {
    const w = withdrawalWindow(
      [
        {transactionType: 'withdrawal', amount: '30000', initiatedAt: iso(now - 10 * H)},
        {type: 'withdraw', amount: 20000, completedAt: iso(now - 2 * H)},
        {transactionType: 'withdrawal', amount: 99999, completedAt: iso(now - 50 * H)}, // outside
      ],
      now,
    );
    expect(w.active).toBe(true);
    expect(w.requested).toBe(50000);
    expect(w.left).toBe(50000);
    expect(w.msLeft).toBe(38 * H);
  });

  it('counts a pending request that has no completedAt yet', () => {
    const w = withdrawalWindow([{transactionType: 'withdrawal', amount: 100000, initiatedAt: iso(now - H)}], now);
    expect(w.left).toBe(0);
  });
  it('skips failed, rejected and cancelled withdrawals (they never left the wallet)', () => {
    const w = withdrawalWindow(
      [
        {transactionType: 'withdrawal', amount: 40000, status: 'Failed', initiatedAt: iso(now - H)},
        {transactionType: 'withdrawal', amount: 30000, status: 'success', stage: 'rejected', initiatedAt: iso(now - H)},
        {transactionType: 'withdrawal', amount: 20000, status: 'cancelled', initiatedAt: iso(now - H)},
        {transactionType: 'withdrawal', amount: 5000, status: 'pending', initiatedAt: iso(now - 2 * H)},
      ],
      now,
    );
    expect(w).toMatchObject({active: true, requested: 5000, left: 95000});
  });
});

describe('limitMatters (when the 48-hr banner shows)', () => {
  const win = withdrawalWindow([{transactionType: 'withdrawal', amount: 1, initiatedAt: iso(now - H)}], now);

  it('hides when the balance is below what is left of the limit (₹1 withdrawn, ₹2,600 in the wallet)', () => {
    expect(limitMatters(2600, win)).toBe(false);
  });

  it('shows when the limit is the tighter cap', () => {
    expect(limitMatters(250000, win)).toBe(true);
    expect(limitMatters('150000', withdrawalWindow([{transactionType: 'withdrawal', amount: 70000, initiatedAt: iso(now - H)}], now))).toBe(true);
  });

  it('never shows without a recent withdrawal', () => {
    expect(limitMatters(500000, withdrawalWindow([], now))).toBe(false);
    expect(limitMatters(500000, null)).toBe(false);
  });
});

describe('amount rules', () => {
  const win = withdrawalWindow([{transactionType: 'withdrawal', amount: 70000, initiatedAt: iso(now - H)}], now);
  it('caps at the smaller of balance and limit left', () => {
    expect(withdrawCap(250000, win)).toBe(30000);
    expect(withdrawCap('12000', win)).toBe(12000);
  });
  it('explains over-balance before over-limit', () => {
    expect(amountError(20000, 10000, win)).toBe('That’s more than your wallet balance');
    expect(amountError(40000, 250000, win)).toMatch(/30,000/);
    expect(amountError(20000, 250000, win)).toBeNull();
    expect(amountError('', 250000, win)).toBeNull();
  });
});

describe('formatting', () => {
  it('clock can exceed 24h', () => {
    expect(clock(47 * H + 59 * 60e3 + 9e3)).toEqual(['47', '59', '09']);
    expect(clock(-5)).toEqual(['00', '00', '00']);
  });
  it('maps status values to chips', () => {
    expect(chip('success')).toEqual({label: 'Success', tone: 'ok'});
    expect(chip('PROCESSING')).toEqual({label: 'Processing', tone: 'wait'});
    expect(chip('failed').tone).toBe('bad');
    expect(chip('weird').tone).toBe('wait');
    expect(chip('')).toBeNull();
  });
});

describe('groupHistory', () => {
  const tx = [
    {_id: 'a', transactionType: 'withdrawal', amount: 1000, status: 'success', stage: 'processing', completedAt: '2026-12-02T05:00:00Z'},
    {_id: 'b', transactionType: 'withdrawal', amount: 2000, status: 'success', stage: 'completed', completedAt: '2026-12-01T05:00:00Z'},
    {_id: 'c', transactionType: 'deposit', amount: 3000, status: 'success', completedAt: '2026-11-20T05:00:00Z', description: 'Refund'},
  ];
  it('groups by IST day with Today / Yesterday', () => {
    const g = groupHistory(tx, 'withdrawal', new Date(now));
    expect(g.map(x => x.label)).toEqual(['Today', 'Yesterday']);
    expect(g[0].items[0].stage).toEqual({label: 'Processing', tone: 'wait'});
  });
  it('payouts are deposits, with no stage and their description as note', () => {
    const g = groupHistory(tx, 'deposit', new Date(now));
    expect(g).toHaveLength(1);
    expect(g[0].items[0]).toMatchObject({type: 'Payout', stage: null, note: 'Refund', amount: 3000});
  });
});

describe('accounts and quarters', () => {
  it('puts the primary account first and masks to last 4', () => {
    const a = accountsOf({
      bankDetailsList: [
        {bankName: 'SBI', accountNumber: '123456789012', accountHolderName: 'A', ifscCode: 'SBIN0000001'},
        {bankName: 'HDFC', accountNumber: '998877665544', isPrimary: true},
      ],
    });
    expect(a.map(x => x.bank)).toEqual(['HDFC', 'SBI']);
    expect(a[1].mask).toBe('••9012');
  });
  it('falls back to bankDetails and survives missing data', () => {
    expect(accountsOf({bankDetails: {bankName: 'SBI', accountNumber: '1234567890'}})[0].primary).toBe(true);
    expect(accountsOf(undefined)).toEqual([]);
    expect(accountsOf({bankDetailsList: null})).toEqual([]);
  });
  it('quarters use quarter-level withdrawn state and fallback property list', () => {
    const q = quartersOf({quarterlyPayouts: [{quarterName: 'Aug – Nov 2025', amount: '318904', debited: false}], propertyDetails: [{propertyName: 'Abode'}]});
    expect(q[0]).toMatchObject({name: 'Aug – Nov 2025', total: 318904, state: 'pending'});
    expect(q[0].properties[0].name).toBe('Abode');
  });
});

describe('new account validation', () => {
  it('accepts a valid account', () => {
    expect(accountErrors({bank: 'HDFC Bank', name: 'Asha Rao', number: '50100123456789', ifsc: 'hdfc0001234'})).toEqual({});
  });
  it('flags each bad field', () => {
    const e = accountErrors({bank: ' ', name: 'A', number: '12345', ifsc: 'UBIN015AA'});
    expect(Object.keys(e).sort()).toEqual(['bank', 'ifsc', 'name', 'number']);
  });
  it('picks the OTP channel from the phone number', () => {
    expect(otpChannel('+919876543210')).toBe('sms');
    expect(otpChannel('+447700900000')).toBe('email');
    expect(otpChannel('')).toBe('email');
  });
});

describe('withdrawalDetailOf (Paid successfully screen)', () => {
  it('keeps the old screen\'s step rules', () => {
    const d = withdrawalDetailOf({amount: '1', status: 'success', stage: 'processing', credited: true, initiatedAt: '2026-12-07T05:00:00Z', completedAt: '2026-12-08T06:00:00Z', bankName: 'HDFC Bank', accountMask: '••1234'});
    expect(d).toMatchObject({amount: 1, withdrawnOn: '07 Dec 2026', account: 'HDFC Bank ••1234'});
    expect(d.steps.map(s => s.done)).toEqual([true, true, true]);
    expect(d.steps[2].note).toBe('Successfully transferred on 08 Dec 2026');
  });

  it('a pending request: nothing ticked, withdrawn still processing', () => {
    const d = withdrawalDetailOf({amount: 5000, status: 'pending', stage: 'processing', initiatedAt: '2026-12-07T05:00:00Z'});
    expect(d.steps.map(s => s.done)).toEqual([false, false, false]);
    expect(d.steps[2].note).toBe('Processing…');
  });

  it('stage completed ticks processing only; missing fields stay quiet', () => {
    expect(withdrawalDetailOf({stage: 'completed'}).steps.map(s => s.done)).toEqual([false, true, false]);
    const empty = withdrawalDetailOf(undefined);
    expect(empty).toMatchObject({amount: 0, withdrawnOn: null, account: null});
    expect(empty.steps[0].note).toBeNull();
  });
});

describe('quarter order (payouts list newest on top)', () => {
  it('reads the end of the period from the name', () => {
    expect(quarterEndKey('Aug – Nov 2025')).toBe(2025 * 12 + 10);
    expect(quarterEndKey('jun-aug’2025')).toBe(2025 * 12 + 7);
    expect(quarterEndKey("Dec-Feb'26")).toBe(2026 * 12 + 1);
    expect(quarterEndKey('Q3')).toBeNull();
    expect(quarterEndKey(null)).toBeNull();
  });

  it('lists quarters in the API\'s own order', () => {
    const info = {quarterlyPayouts: [{quarterName: 'Aug – Nov 2025', amount: 3}, {quarterName: 'Feb-May 2025', amount: 1}, {quarterName: 'May – Aug 2025', amount: 2}]};
    expect(quartersOf(info).map(q => q.total)).toEqual([3, 1, 2]);
  });

  it('"Last quarter" is the newest dated quarter, never an undated "excess" (live data)', () => {
    const info = {quarterlyPayouts: [{quarterName: 'excess', amount: -31053}, {quarterName: "Mar-May'26", amount: 15123}, {quarterName: 'jun-aug’2025', amount: 1000}]};
    const q = quartersOf(info);
    expect(q.map(x => x.name)).toEqual(['excess', "Mar-May'26", 'jun-aug’2025']);
    expect(lastQuarterLabel(q)).toBe('+₹15,123');
  });
});

describe('walletNoteOf', () => {
  // Live GET /app/notes?screen=wallet answer (21 Dec 2026), already unwrapped.
  const LIVE = {
    screen: 'wallet',
    visible: false,
    message: 'Please note that all payout requests raised after **5:00 PM on Thursday, 3 September 2026, will be processed on Monday, 7 September 2026**, due to the Bank Holidays.',
    updatedAt: '2026-08-05T06:37:59.605Z',
    refreshAfterSec: 300,
    serverTime: '2026-12-21T08:40:25.853Z',
  };
  it('returns the message only when the note is visible', () => {
    expect(walletNoteOf(LIVE)).toBeNull();
    expect(walletNoteOf({...LIVE, visible: true})).toBe(LIVE.message);
    expect(walletNoteOf({visible: true, message: ' Payouts delayed **2 days** '})).toBe('Payouts delayed **2 days**');
  });
  it('hides empty, missing or odd answers', () => {
    expect(walletNoteOf({visible: true, message: '  '})).toBeNull();
    expect(walletNoteOf({visible: true, message: null})).toBeNull();
    expect(walletNoteOf({visible: 'true', message: 'x'})).toBeNull();
    expect(walletNoteOf({message: 'x'})).toBeNull();
    expect(walletNoteOf({})).toBeNull();
    expect(walletNoteOf(null)).toBeNull();
    expect(walletNoteOf(undefined)).toBeNull();
  });
  it('the old getCarouselUi shape no longer shows a note', () => {
    expect(walletNoteOf({noteForWallet: {isVisible: true, message: 'Old'}})).toBeNull();
  });
});

describe('isNoWallet (no wallet yet → empty wallet, 28 Dec)', () => {
  it('is true only for a 404', () => {
    expect(isNoWallet({status: 404, message: 'Wallet not found'})).toBe(true);
    expect(isNoWallet({status: 0})).toBe(false);
    expect(isNoWallet({status: 500})).toBe(false);
    expect(isNoWallet({status: 401})).toBe(false);
    expect(isNoWallet(null)).toBe(false);
  });
});

describe('correct a saved bank account (guide, 29 Dec)', () => {
  const W = require('../src/features/wallet/logic');
  const saved = {number: '123456789012', mask: '••9012', bank: 'HDFC', name: 'Asha Rao', ifsc: 'HDFC0001234', primary: false};

  test('the form starts from the saved account; only changes are sent, in the server names', () => {
    const f = W.accountForm(saved);
    expect(f).toEqual({bank: 'HDFC', name: 'Asha Rao', number: '123456789012', ifsc: 'HDFC0001234'});
    expect(W.accountChanges(f, f)).toEqual({});
    expect(W.accountChanges(f, {...f, number: '123456789013', ifsc: 'hdfc0001235 '})).toEqual({accountNumber: '123456789013', ifscCode: 'HDFC0001235'});
    expect(W.accountChanges(f, {...f, name: ' Asha  R '})).toEqual({accountHolderName: 'Asha  R'});
    expect(W.accountForm({...saved, bank: 'Bank account'}).bank).toBe('');
  });

  test('what to say about withdrawals after saving', () => {
    expect(W.editResultLines({withdrawalsUpdated: 0, withdrawalsBeingPaid: 0})).toEqual([]);
    expect(W.editResultLines({withdrawalsUpdated: 1, withdrawalsBeingPaid: 1})).toEqual([
      'Your pending withdrawal will now be paid to this account.',
      '1 withdrawal already went to your old account. Our payouts team will check it.',
    ]);
    expect(W.editResultLines({withdrawalsUpdated: 2, withdrawalsBeingPaid: 3})).toEqual([
      'Your 2 pending withdrawals will now be paid to this account.',
      '3 withdrawals already went to your old account. Our payouts team will check them.',
    ]);
  });

  test('errors go back to the form, the code, or a reload', () => {
    expect(W.editErrorRoute({code: 'invalid_bank_details', body: {field: 'ifscCode'}})).toEqual({to: 'form', field: 'ifsc'});
    expect(W.editErrorRoute({code: 'account_already_saved'})).toEqual({to: 'form', field: 'number'});
    expect(W.editErrorRoute({code: 'otp_invalid'})).toEqual({to: 'otp'});
    expect(W.editErrorRoute({code: 'changed_meanwhile'})).toEqual({to: 'reload'});
    expect(W.editErrorRoute({code: 'too_many_attempts'})).toEqual({to: 'stay', blocked: true});
    expect(W.editErrorRoute({status: 0})).toEqual({to: 'stay', blocked: false});
  });
});

describe('updateAccount sends the code inside the PUT, no verify call', () => {
  test('one PUT with accountNumber, the changes and the code', async () => {
    jest.resetModules();
    const request = jest.fn(() => Promise.resolve({withdrawalsUpdated: 0}));
    jest.doMock('@services/http/client', () => ({request}));
    const {updateAccount} = require('../src/features/wallet/api');
    await updateAccount({accountNumber: '123456789012', bankDetails: {accountNumber: '123456789013'}, otp: '482913'});
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('PUT', '/users/me/wallet/bank-accounts', {body: {accountNumber: '123456789012', bankDetails: {accountNumber: '123456789013'}, otp: '482913'}, timeout: 15000});
  });
});

describe('Last quarter shows the full payout', () => {
  it('uses the property amounts when the quarter total is only what is left', () => {
    const q = quartersOf({
      quarterlyPayouts: [
        {quarterName: "HY-November'26", amount: 329, properties: [{propertyName: 'FRACSPACE @ HAVELOCK CITY', amount: 120329}]},
        {quarterName: "Jun-Aug'26", amount: 2712, properties: [{propertyName: 'FRACSPACE @ HAVELOCK CITY', amount: 2712, debited: true}]},
      ],
    });
    expect(lastQuarterLabel(q)).toBe('+₹1,20,329');
  });
  it('withdrawn + left, total, and negative adjustments', () => {
    expect(quarterPaid({total: 329, partial: {withdrawn: 120000, left: 329}, properties: []})).toBe(120329);
    expect(quarterPaid({total: 5000, properties: [{amount: 2000}, {amount: null}]})).toBe(5000);
    expect(quarterPaid({total: -31053, properties: [{amount: 10}]})).toBe(-31053);
  });
});

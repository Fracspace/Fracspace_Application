import {
  WITHDRAW_LIMIT,
  accountErrors,
  accountsOf,
  amountError,
  chip,
  clock,
  groupHistory,
  otpChannel,
  quartersOf,
  withdrawCap,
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
    expect(q[0]).toMatchObject({name: 'Aug – Nov 2025', total: 318904, withdrawn: false});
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

// API wiring, session 1: the money screens read the 3 Dec 2026 backend fields.
// Payloads below follow the live apitest shapes (ids and names shortened).
jest.mock('../src/legacy/index', () => ({...require('../Screen/constants/bookingEnums'), GetBookingDetails: jest.fn(), GetBookingCancleedCoOwned: jest.fn()}));
jest.mock('@features/portfolio', () => jest.requireActual('../src/features/portfolio/logic'));

import {
  earningsSource,
  exitQuestionsOf,
  figuresFor,
  holdingsOf,
  incompleteText,
  numOrNull,
  payoutRows,
  pctLabel,
  pendingLabel,
  portfolioOf,
  questionKind,
  quarterlySeries,
} from '../src/features/portfolio/logic';
import {accountLine, groupHistory, lastQuarterLabel, quartersOf, withdrawalBody} from '../src/features/wallet/logic';
import {bookingCard, fracIdsLabel} from '../src/features/profile/purchases';
import {passportOf, shareLabel} from '../src/features/passport/logic';

// ---- portfolio ----------------------------------------------------------------

const PORTFOLIO = {
  properties: [
    {
      holdingId: 'h1',
      propertyId: 'p1',
      slug: null,
      name: 'HILLTOP BY FRACSPACE',
      status: 'active',
      fracsOwned: 1,
      totalFractions: 30,
      ownershipPct: 3.33,
      investedAmount: 1000000,
      yieldPct: null,
      currentValue: null,
      earnedToDate: 0,
      payouts: [],
    },
    {
      holdingId: 'h2',
      propertyId: 'p2',
      fracsOwned: 2,
      ownershipPct: 7.1,
      investedAmount: 2000000,
      yieldPct: 8.4,
      currentValue: 2240000,
      earnedToDate: 112000,
      payouts: [
        {label: 'Nov’25', fyLabel: 'Q3 FY26', amount: 50000},
        {label: 'Dec’25', fyLabel: 'Q3 FY26', amount: 12000},
        {label: 'Mar’26', fyLabel: 'Q1 FY27', amount: 50000},
      ],
    },
  ],
  totals: {investedAmount: 1500000, currentAmount: 1526, totalPaid: 1526, unattributedPaid: 526, earningsComplete: false},
  history: [
    {label: "Nov'25", fy: null, quarter: null, fyLabel: null, amount: 1523, paidAt: null, method: null},
    {label: "Aug'26", fyLabel: null, amount: 1},
    {label: "Aug'26", fyLabel: null, amount: 1},
  ],
};

const owned = (id, propertyId, extra = {}) => ({_id: id, status: 'active', propertyDetails: {_id: propertyId, name: `Prop ${propertyId}`, location: 'Munnar, Kerala'}, totalSharesOwned: [{}], totalInvestment: '500000', ...extra});

describe('portfolioOf', () => {
  const p = portfolioOf(PORTFOLIO);

  it('maps per-holding figures and keeps nulls as null', () => {
    const f = p.byHolding.get('h1');
    expect(f).toMatchObject({fracsOwned: 1, ownershipPct: 3.33, investedAmount: 1000000, earnedToDate: 0, yieldPct: null, currentValue: null, currentAmount: null});
    expect(f.payouts).toEqual([]);
  });

  it('labels payouts by fyLabel and adds up one quarter', () => {
    expect(p.byHolding.get('h2').payouts).toEqual([
      {label: 'Q3 FY26', value: 62000, fyLabel: 'Q3 FY26'},
      {label: 'Q1 FY27', value: 50000, fyLabel: 'Q1 FY27'},
    ]);
  });

  it('marks earnings incomplete from earningsComplete or unattributedPaid', () => {
    expect(p.totals).toEqual({investedAmount: 1500000, currentAmount: 1526, totalPaid: 1526, unattributedPaid: 526, complete: false});
    expect(portfolioOf({totals: {earningsComplete: true, unattributedPaid: 0}}).totals.complete).toBe(true);
    expect(portfolioOf({totals: {earningsComplete: true, unattributedPaid: 10}}).totals.complete).toBe(false);
    expect(portfolioOf({totals: {earningsComplete: false}}).totals.complete).toBe(false);
    expect(incompleteText(p.totals)).toMatch(/₹526 of your payouts isn’t matched/);
    expect(incompleteText(portfolioOf({totals: {earningsComplete: false}}).totals)).toMatch(/^Some payouts/);
    expect(incompleteText({complete: true})).toBeNull();
    expect(incompleteText(null)).toBeNull();
  });

  it('survives an empty, null or odd response', () => {
    for (const data of [null, undefined, {}, {properties: null, totals: null, history: 'x'}, {properties: [null, {}]}]) {
      const out = portfolioOf(data);
      expect(out.history).toEqual([]);
      expect(out.totals).toMatchObject({investedAmount: null, currentAmount: null, unattributedPaid: null, complete: true});
    }
  });

  it('never turns text or missing money into 0', () => {
    const f = portfolioOf({properties: [{holdingId: 'x', ownershipPct: '3.3', currentValue: '', earnedToDate: undefined}]}).byHolding.get('x');
    expect([f.ownershipPct, f.currentValue, f.earnedToDate, f.fracsOwned]).toEqual([null, null, null, null]);
    expect(numOrNull(NaN)).toBeNull();
    expect(numOrNull(0)).toBe(0);
  });

  it('drops payouts without an amount', () => {
    expect(payoutRows([{label: 'Q1 FY27', amount: null}, {fyLabel: 'Q2 FY27', amount: 5}, null])).toEqual([{label: 'Q2 FY27', value: 5, fyLabel: 'Q2 FY27'}]);
  });
});

describe('holdings with portfolio figures', () => {
  const p = portfolioOf(PORTFOLIO);

  it('matches by holdingId, then by propertyId', () => {
    expect(figuresFor(p, owned('h2', 'zzz')).ownershipPct).toBe(7.1);
    expect(figuresFor(p, owned('other', 'p1')).ownershipPct).toBe(3.33);
    expect(figuresFor(p, owned('other', 'nope'))).toBeNull();
    expect(figuresFor(null, owned('h1', 'p1'))).toBeNull();
  });

  it('does not guess when two holdings share a property', () => {
    const twice = portfolioOf({properties: [{holdingId: 'a', propertyId: 'p', ownershipPct: 1}, {holdingId: 'b', propertyId: 'p', ownershipPct: 2}]});
    expect(figuresFor(twice, owned('c', 'p'))).toBeNull();
    expect(figuresFor(twice, owned('b', 'p')).ownershipPct).toBe(2);
  });

  it('fills holdings and keeps the legacy values when the portfolio is missing', () => {
    const [a, b] = holdingsOf([owned('h1', 'p1'), owned('h9', 'p9')], p);
    expect(a).toMatchObject({fracs: 1, invested: 1000000, ownershipPct: 3.33, yieldPct: null, currentValue: null, earned: 0});
    expect(b).toMatchObject({fracs: 1, invested: 500000, ownershipPct: null, earned: null, payouts: []});
    expect(holdingsOf([owned('h1', 'p1')])[0]).toMatchObject({invested: 500000, ownershipPct: null});
  });

  it('formats percentages', () => {
    expect([pctLabel(3.33), pctLabel(7.1), pctLabel(10), pctLabel(3.333333), pctLabel(null)]).toEqual(['3.33%', '7.1%', '10%', '3.33%', null]);
  });
});

describe('earnings card source', () => {
  const q = [{label: 'Q2 FY26', value: 10}];

  it('uses the portfolio history, else QPaymentInfo', () => {
    const p = portfolioOf(PORTFOLIO);
    expect(earningsSource(p, q)).toEqual([
      {label: "Nov'25", value: 1523, fyLabel: null},
      {label: "Aug'26", value: 2, fyLabel: null},
    ]);
    expect(earningsSource(null, q)).toBe(q);
    expect(earningsSource(portfolioOf({history: []}), q)).toBe(q);
    expect(earningsSource(null, undefined)).toEqual([]);
  });

  it('fyLabel rows build FY quarters the yearly view can sum', () => {
    const rows = payoutRows([
      {label: 'Nov’25', fyLabel: 'Q3 FY26', amount: 100},
      {label: 'Feb’26', fyLabel: 'Q4 FY26', amount: 50},
    ]);
    expect(quarterlySeries(rows).map(r => [r.short, r.fy, r.amount])).toEqual([
      ['Q3 FY26', 2026, 100],
      ['Q4 FY26', 2026, 50],
    ]);
  });
});

describe('pending exit or transfer', () => {
  it('names the request from requestType', () => {
    expect(pendingLabel({exitStatus: 'inProgress', requestType: 'transfer'})).toBe('Transfer request in process');
    expect(pendingLabel({exitStatus: 'requested', requestType: 'exit'})).toBe('Exit request in process');
    expect(pendingLabel({exitStatus: 'inProgress', requestType: 'exit'})).toBe('Exit request in process');
  });
  it('keeps the legacy wording without requestType', () => {
    expect(pendingLabel({exitStatus: 'requested'})).toBe('Exit request in process');
    expect(pendingLabel({exitStatus: 'inProgress', requestType: null})).toBe('Request in process');
  });
  it('shows nothing when no request is open', () => {
    expect(pendingLabel({exitStatus: 'completed', requestType: 'transfer'})).toBeNull();
    expect(pendingLabel({requestType: 'exit'})).toBeNull();
    expect(pendingLabel(null)).toBeNull();
  });
});

// ---- exit form -------------------------------------------------------------------

describe('exit form questions', () => {
  // Live apitest form (4 Dec 2026): no style or emojis yet.
  const LIVE = [
    {_id: 'a', question: 'What is your primary reason for wanting to exit?', type: 'single choice', options: ['Financial difficulties', 'Better investment opportunity', 'Change in life circumstances', 'Unsatisfied with returns', 'Other'], required: true},
    {_id: 'b', question: 'How satisfied were you with your investment experience?', type: 'single choice', options: ['Very Satisfied', 'Satisfied', 'Neutral', 'Dissatisfied', 'Very Dissatisfied'], required: true},
    {_id: 'c', question: 'What could we have improved?', type: 'text', options: [], required: false},
    {_id: 'd', question: 'Would you recommend Fracspace to others?', type: 'single choice', options: ['Yes, definitely', 'Maybe', 'No'], required: true},
  ];

  it('falls back to the old guess without style', () => {
    const qs = exitQuestionsOf(LIVE);
    expect(qs.map(q => [q.style, q.emojis])).toEqual([
      [null, null],
      [null, null],
      [null, null],
      [null, null],
    ]);
    expect(qs.map(questionKind)).toEqual(['grid', 'emoji', 'text', 'seg']);
  });

  it('uses the server style and per-option emojis', () => {
    const [q1, q2, q3, q4] = exitQuestionsOf([
      {...LIVE[0], style: 'chips', emojis: ['💸', '', null]},
      {...LIVE[1], style: 'grid'},
      {...LIVE[3], style: 'emoji', emojis: ['😍', '🙂', '😞']},
      {...LIVE[2], style: 'text'},
    ]);
    expect(questionKind(q1)).toBe('seg');
    expect(q1.emojis).toEqual(['💸', null, null, null, null]);
    expect(questionKind(q2)).toBe('grid');
    expect(questionKind(q3)).toBe('emoji');
    expect(q3.emojis).toEqual(['😍', '🙂', '😞']);
    expect(questionKind(q4)).toBe('text');
  });

  it('ignores unknown styles and bad input', () => {
    expect(exitQuestionsOf([{...LIVE[1], style: 'slider'}])[0].style).toBeNull();
    expect(exitQuestionsOf(null)).toEqual([]);
    expect(exitQuestionsOf([null, {_id: 'x'}])).toEqual([]);
    expect(exitQuestionsOf([{_id: 'y', question: 'Q?', options: null}])[0].options).toEqual([]);
  });
});

// ---- passport -------------------------------------------------------------------

describe('passport ownership %', () => {
  it('adds the percentage to the stamp share', () => {
    const {stamps} = passportOf({ownedProperties: [owned('h1', 'p1')], verified: true, portfolio: portfolioOf(PORTFOLIO)});
    expect(stamps[0].ownershipPct).toBe(3.33);
    expect(shareLabel(stamps[0].fracs, stamps[0].ownershipPct)).toBe('1 frac · 3.33%');
  });
  it('hides the percentage when missing', () => {
    const {stamps} = passportOf({ownedProperties: [owned('h1', 'p1')], verified: true});
    expect(shareLabel(stamps[0].fracs, stamps[0].ownershipPct)).toBe('1 frac');
    expect(shareLabel(0, null)).toBeNull();
    expect(shareLabel(0, 2.5)).toBe('2.5%');
  });
  it('sums the percentage of two holdings of one property, or hides it', () => {
    const pf = portfolioOf({properties: [{holdingId: 'a', propertyId: 'p', ownershipPct: 1.5}, {holdingId: 'b', propertyId: 'p', ownershipPct: 2}, {holdingId: 'c', propertyId: 'q', ownershipPct: 1}]});
    const both = passportOf({ownedProperties: [owned('a', 'p'), owned('b', 'p')], verified: true, portfolio: pf}).stamps;
    expect(both[0].ownershipPct).toBe(3.5);
    const oneMissing = passportOf({ownedProperties: [owned('a', 'p'), owned('z', 'p')], verified: true, portfolio: pf}).stamps;
    expect(oneMissing[0].ownershipPct).toBeNull();
  });
});

// ---- wallet ---------------------------------------------------------------------

describe('wallet fields', () => {
  const INFO = {
    propertyDetails: [{propertyName: 'DREAMSCAPE'}, {propertyName: 'HILLTOP'}],
    quarterlyPayouts: [
      {
        quarterName: 'jun-aug’2025',
        amount: 1000,
        debited: false,
        properties: [{propertyId: 'p1', propertyName: 'DREAMSCAPE', propertyImage: 'img', interestAmount: '1000', amount: 1000, debited: true}],
        leftOverAmount: 0,
        withdrawnAmount: 1000,
      },
      {quarterName: "Mar-May'26", amount: 15123, debited: null, properties: [], leftOverAmount: 5123, withdrawnAmount: 10000},
      {quarterName: 'Q3', amount: 900, debited: null, properties: [{propertyName: 'A', amount: null, debited: null}, {propertyName: 'B'}]},
    ],
  };
  // Looked up by name, so the tests don't depend on the order.
  const all = quartersOf(INFO);
  const by = name => all.find(x => x.name === name);
  const q = [by('jun-aug’2025'), by("Mar-May'26"), by('Q3')];

  it('keeps the API\'s order', () => {
    expect(all.map(x => x.name)).toEqual(['jun-aug’2025', "Mar-May'26", 'Q3']);
  });

  it('reads per-property amount and debited', () => {
    expect(q[0].state).toBe('pending');
    expect(q[0].partial).toBeNull();
    expect(q[0].properties).toEqual([{key: 'p1-0', name: 'DREAMSCAPE', image: 'img', amount: 1000, state: 'withdrawn'}]);
  });

  it('shows a partly withdrawn quarter with both amounts', () => {
    expect(q[1].state).toBeNull();
    expect(q[1].partial).toEqual({withdrawn: 10000, left: 5123});
    // Fallback rows (no properties on the quarter): names only, quarter state.
    expect(q[1].properties.map(p => [p.name, p.amount, p.state])).toEqual([
      ['DREAMSCAPE', null, null],
      ['HILLTOP', null, null],
    ]);
  });

  it('hides missing amounts and partial info', () => {
    expect(q[2].partial).toBeNull();
    expect(q[2].properties.map(p => [p.amount, p.state])).toEqual([
      [null, null],
      [null, null],
    ]);
    expect(quartersOf(null)).toEqual([]);
    expect(quartersOf({quarterlyPayouts: [{}]})[0]).toMatchObject({name: '—', total: 0, state: null, partial: null, properties: []});
  });

  it('labels the newest dated quarter (else the first listed), signed', () => {
    expect(lastQuarterLabel(quartersOf({quarterlyPayouts: [{quarterName: 'jun-aug’2025', amount: 1000}, {quarterName: "Mar-May'26", amount: 15123}]}))).toBe('+₹15,123');
    expect(lastQuarterLabel(quartersOf({quarterlyPayouts: [{quarterName: 'excess', amount: -31053}, {amount: 1000}]}))).toBe('−₹31,053');
    expect(lastQuarterLabel([])).toBeNull();
  });

  it('names the bank account on withdrawals', () => {
    expect(accountLine({bankName: 'HDFC Bank ', accountMask: '••3738'})).toBe('HDFC Bank ••3738');
    expect(accountLine({bankName: null, accountMask: '••3738'})).toBe('••3738');
    expect(accountLine({bankName: null, accountMask: null})).toBeNull();
    expect(accountLine({})).toBeNull();
    const now = new Date('2026-12-04T10:00:00Z');
    const [g] = groupHistory(
      [
        {_id: 'w', transactionType: 'withdrawal', amount: 1, status: 'success', initiatedAt: '2026-12-03T04:47:26Z', accountMask: '••3738', bankName: 'HDFC'},
        {_id: 'd', transactionType: 'deposit', amount: 1, status: 'reversed', initiatedAt: '2026-12-03T05:00:00Z', accountMask: '••1', bankName: 'X'},
      ],
      'withdrawal',
      now,
    );
    expect(g.items[0].account).toBe('HDFC ••3738');
    expect(groupHistory([{transactionType: 'deposit', amount: 1, initiatedAt: '2026-12-03T05:00:00Z', bankName: 'X'}], 'deposit', now)[0].items[0].account).toBeNull();
  });

  it('sends accountNumber only for a chosen account', () => {
    expect(withdrawalBody(1500.4, {number: '018373738'})).toEqual({amount: '1500', accountNumber: '018373738'});
    expect(withdrawalBody(10, null)).toEqual({amount: '10'});
  });
});

// ---- purchase history -------------------------------------------------------------

describe('purchase history fields', () => {
  const base = {
    id: 'b1',
    bookingReference: 'r1',
    propertyId: 'p1',
    propertyName: 'ALLEPPEY BACKWATER COTTAGES',
    totalBookingAmount: 25000,
    bookingStatus: 'success',
    stage: 'bookingAmountPaid',
    bookingDate: '10/12/2026',
    remainingCancellationDays: 0,
    amountPaid: 25000,
    balanceDue: 0,
    propertyImage: 'https://img/a.jpeg',
    fracCount: 1,
    fracValue: null,
    dueDate: null,
    fullPaymentPaidAt: null,
    allottedAt: null,
    fracIds: null,
    processing: false,
  };

  it('shows the live fields and hides nulls', () => {
    const c = bookingCard(base);
    expect(c).toMatchObject({image: 'https://img/a.jpeg', fracs: '1 frac', fracValue: null, group: 'progress'});
    expect(c.badge.label).toBe('IN PROGRESS');
    expect(c.steps.map(s => [s.state, s.note])).toEqual([
      ['ok', 'Paid on 12 Oct 2026'],
      ['wait', null],
      ['wait', null],
    ]);
  });

  it('copes with old records that have none of the new fields', () => {
    const {propertyImage, fracCount, fracValue, dueDate, fullPaymentPaidAt, allottedAt, fracIds, processing, balanceDue, ...old} = base;
    const c = bookingCard(old);
    expect(c).toMatchObject({image: null, fracs: null, fracValue: null});
    expect(c.steps.map(s => s.state)).toEqual(['ok', 'wait', 'wait']);
  });

  it('frac value and count when sent', () => {
    expect(bookingCard({...base, fracValue: 1000000, fracCount: 2})).toMatchObject({fracValue: '₹10,00,000', fracs: '2 fracs'});
    expect(bookingCard({...base, fracValue: '1000000', fracCount: 0})).toMatchObject({fracValue: null, fracs: null});
  });

  it('balance due with and without a due date', () => {
    const c = bookingCard({...base, balanceDue: 975000, dueDate: '2026-12-20T00:00:00.000Z'});
    expect(c.badge.label).toBe('PAYMENT DUE');
    expect(c.group).toBe('action');
    expect(c.steps[1]).toMatchObject({state: 'due', pill: 'Payment due', note: 'Balance ₹9,75,000 · due by 20 Dec 2026'});
    expect(bookingCard({...base, balanceDue: 975000}).steps[1].note).toBe('Balance ₹9,75,000');
  });

  it('a failed booking with a balance is not "payment due"', () => {
    // Live record: failed, stage bookingAmountPaid, balanceDue = the unpaid booking amount.
    const c = bookingCard({...base, bookingStatus: 'failed', amountPaid: 0, balanceDue: 25000});
    expect(c.badge.label).toBe('ACTION NEEDED');
    expect(c.steps[0].state).toBe('fail');
    expect(c.steps[1].state).toBe('wait');
  });

  it('full payment and allotment dates, frac ids', () => {
    const c = bookingCard({...base, stage: 'fractionAllotted', fullPaymentPaidAt: '2026-09-02T00:00:00Z', allottedAt: '2026-09-15T00:00:00Z', fracIds: ['FS-12', 13]});
    expect(c.badge.label).toBe('ALLOTTED');
    expect(c.steps[1]).toMatchObject({state: 'ok', note: 'Paid on 2 Sep 2026'});
    expect(c.steps[2]).toMatchObject({state: 'ok', note: 'Fracs #FS-12, #13 allotted · 15 Sep 2026'});
    expect(bookingCard({...base, allottedAt: '2026-09-15T00:00:00Z'}).steps.map(s => s.state)).toEqual(['ok', 'ok', 'ok']);
    expect(bookingCard({...base, stage: 'fractionAllotted'}).steps[2].note).toBeNull();
  });

  it('processing shows "payment being confirmed"', () => {
    const c = bookingCard({...base, bookingStatus: 'pending', processing: true});
    expect(c.badge).toEqual({label: 'PROCESSING', tone: 'warn'});
    expect(c.steps[0]).toMatchObject({state: 'proc', pill: 'Payment being confirmed'});
    expect(c.group).toBe('progress');
    // A failed status with the flag still reads as processing (money is with finance).
    expect(bookingCard({...base, bookingStatus: 'failed', processing: true}).steps[0].state).toBe('proc');
    // Cancelled wins.
    expect(bookingCard({...base, bookingStatus: 'cancelled', processing: true}).badge.label).toBe('CANCELLED');
  });

  it('formats frac ids', () => {
    expect([fracIdsLabel(['7']), fracIdsLabel([]), fracIdsLabel(null), fracIdsLabel(['', null])]).toEqual(['Frac #7', null, null, null]);
  });

  it('keeps Cancel booking as before', () => {
    expect(bookingCard({...base, remainingCancellationDays: 3})).toMatchObject({canCancel: true, cancelDays: 3});
    expect(bookingCard({...base, processing: true, bookingStatus: 'pending', remainingCancellationDays: 3}).canCancel).toBe(false);
  });
});

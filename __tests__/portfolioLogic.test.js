import {arcs, bookableUnowned, bookingsOf, ek, holdingsOf, isBookable, ordinal, pages, parseDate, parseQuarter, quarterlySeries, yearlySeries} from '../src/features/portfolio/logic';

describe('parseQuarter', () => {
  it.each([
    ['Q3 FY26', {q: 3, fy: 2026}],
    ['Q1 FY 2025-26', {q: 1, fy: 2026}],
    ['Q4 2024-25', {q: 4, fy: 2025}],
    ['Oct-Dec 2025', {q: 3, fy: 2026}],
    ['Jan – Mar 26', {q: 4, fy: 2026}],
    ['April - June 2025', {q: 1, fy: 2026}],
  ])('%s', (label, out) => expect(parseQuarter(label)).toEqual(out));
  it('returns null for unknown labels', () => {
    expect(parseQuarter('First payout')).toBeNull();
  });
});

describe('series', () => {
  const info = [
    {lable: 'Q1 FY26', value: '₹40,000'},
    {label: 'Q4 FY25', value: 30000},
    {label: 'Q2 FY26', value: 50000},
  ];
  it('sorts oldest first and parses rupee strings', () => {
    const q = quarterlySeries(info);
    expect(q.map(x => x.short)).toEqual(['Q4 FY25', 'Q1 FY26', 'Q2 FY26']);
    expect(q[1].amount).toBe(40000);
    expect(q[0].range).toBe('Jan–Mar 25');
  });
  it('sums into calendar years (Q4 FY25 = Jan–Mar 2025)', () => {
    expect(yearlySeries(quarterlySeries(info)).map(y => [y.year, y.amount])).toEqual([[2025, 120000]]);
  });
  it('has no yearly view when a label is unparseable', () => {
    expect(yearlySeries(quarterlySeries([{label: 'Bonus', value: 1}]))).toBeNull();
  });
  it('pages newest first', () => {
    expect(pages([1, 2, 3, 4, 5, 6], 4)).toEqual([
      [3, 4, 5, 6],
      [1, 2],
    ]);
  });
});

describe('arcs', () => {
  it('splits the circle by share with gaps', () => {
    const a = arcs([{amount: 1}, {amount: 3}], 100);
    expect(a).toEqual([
      {start: 0, len: 19},
      {start: 25, len: 69},
    ]);
  });
  it('handles all-zero pages without dividing by zero', () => {
    expect(arcs([{amount: 0}], 100)).toEqual([{start: 0, len: 0}]);
  });
});

describe('formatting and parsing', () => {
  it('ek', () => {
    expect(ek(125000)).toBe('₹1.25 L');
    expect(ek(48200)).toBe('₹48.2K');
  });
  it('ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 21].map(ordinal)).toEqual(['ST', 'ND', 'RD', 'TH', 'TH', 'TH', 'ST']);
  });
  it('parses dd-mm-yyyy', () => {
    expect(parseDate('12-09-2026')).toEqual(new Date(2026, 8, 12));
    expect(parseDate('')).toBeNull();
  });
});

describe('holdings and bookings', () => {
  it('keeps active holdings and counts fracs from totalSharesOwned', () => {
    const h = holdingsOf([
      {status: 'active', totalInvestment: '1000000', numberOfOwners: 12, totalSharesOwned: [{}, {}], exitStatus: 'requested', propertyDetails: {_id: 'p1', name: 'Abode', location: 'Hyderabad', PropertyStatus: 100}},
      {status: 'exited', propertyDetails: {_id: 'p2'}},
    ]);
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({id: 'p1', fracs: 2, invested: 1000000, status: 100, exit: 'Exit request in process'});
  });
  it('computes nights and initials', () => {
    const [b] = bookingsOf([{guestName: 'asha rao kumar', checkInDate: '12-09-2026', checkOutDate: '14-09-2026', via: 'makemytrip', rentalAmount: '4905'}]);
    expect(b).toMatchObject({initials: 'AR', nights: 2, via: 'MAKEMYTRIP', amount: 4905});
  });
});

describe('shortCity', () => {
  const {shortCity} = require('../src/features/portfolio/logic');
  it('picks the town out of a full address', () => {
    expect(shortCity('265P+HX7, Panniyar P.O, Chundal, Pooppara, Munnar, Kerala 685619')).toBe('Munnar');
    expect(shortCity('Hyderabad')).toBe('Hyderabad');
    expect(shortCity('')).toBe('');
  });
});

describe('month-style payout labels', () => {
  it('places "Nov\'24"-style labels in a financial year but keeps the label', () => {
    expect(parseQuarter("Nov'24")).toMatchObject({fy: 2025, monthOnly: true});
    expect(parseQuarter('Feb 2025')).toMatchObject({fy: 2025, monthOnly: true});
    expect(parseQuarter("May'26")).toMatchObject({fy: 2027, monthOnly: true});
    const q = quarterlySeries([
      {label: "May'26", value: 500},
      {label: "Nov'24", value: 22400},
      {label: "Feb'25", value: 29600},
      {label: "May'25", value: 10100},
    ]);
    expect(q.map(x => x.short)).toEqual(["Nov'24", "Feb'25", "May'25", "May'26"]);
    expect(yearlySeries(q).map(y => [y.year, y.amount])).toEqual([
      [2024, 22400],
      [2025, 39700],
      [2026, 500],
    ]);
  });
});

describe('isBookable', () => {
  const p = (o = {}) => ({_id: 'x', PropertyType: 'Domastic', AvailableFractions: 5, badges: [], UpcommingProject: false, ...o});
  it('domestic or international villa with fractions left', () => {
    expect(isBookable(p())).toBe(true);
    expect(isBookable(p({PropertyType: 'International-Villa', AvailableFractions: '4'}))).toBe(true);
  });
  it('sold out or unknown count is not bookable', () => {
    expect(isBookable(p({AvailableFractions: 0}))).toBe(false);
    expect(isBookable(p({AvailableFractions: '0'}))).toBe(false);
    expect(isBookable(p({AvailableFractions: undefined}))).toBe(false);
    expect(isBookable(p({AvailableFractions: ''}))).toBe(false);
    expect(isBookable(p({AvailableFractions: 'n/a'}))).toBe(false);
  });
  it('coming soon is not bookable', () => {
    expect(isBookable(p({badges: ['coming_soon']}))).toBe(false);
    expect(isBookable(p({UpcommingProject: true}))).toBe(false);
    expect(isBookable(p({badges: ['hot']}))).toBe(true);
  });
  it('kiosk-only, Altaira (Label) and unknown types are not bookable', () => {
    expect(isBookable(p({PropertyType: 'forKiosk'}))).toBe(false);
    expect(isBookable(p({PropertyType: 'Label'}))).toBe(false);
    expect(isBookable(p({PropertyType: undefined}))).toBe(false);
    expect(isBookable(null)).toBe(false);
  });
});

describe('bookableUnowned', () => {
  const list = [
    {_id: 1, PropertyType: 'Domastic', AvailableFractions: 2},
    {_id: 'b', PropertyType: 'Domastic', AvailableFractions: 0},
    {_id: 'c', PropertyType: 'Domastic', AvailableFractions: 3},
    {_id: 'd', PropertyType: 'forKiosk', AvailableFractions: 3},
  ];
  it('drops owned (id compared as text) and unbookable, keeps order', () => {
    expect(bookableUnowned(list, new Set(['1'])).map(p => p._id)).toEqual(['c']);
    expect(bookableUnowned(list).map(p => p._id)).toEqual([1, 'c']);
  });
  it('copes with missing input', () => {
    expect(bookableUnowned(null)).toEqual([]);
    expect(bookableUnowned([null, {}])).toEqual([]);
  });
});

describe('the same property bought again (backend, 28 Dec)', () => {
  const L = require('../src/features/portfolio/logic');
  const two = [
    {_id: 'h1', status: 'active', propertyId: 'p1', propertyDetails: {_id: 'p1', name: 'Manipal River Club'}, totalInvestment: 1000000},
    {_id: 'h2', status: 'active', propertyId: 'p1', propertyDetails: {_id: 'p1', name: 'Manipal River Club'}, totalInvestment: 500000},
    {_id: 'h3', status: 'active', propertyDetails: {_id: 'p2', name: 'Abode'}},
    {_id: 'h4', status: 'exited', propertyDetails: {_id: 'p1', name: 'Manipal River Club'}},
  ];

  test('one card per holding, keyed by holdingId, with its propertyId', () => {
    const h = L.holdingsOf(two);
    expect(h.map(x => [x.id, x.propertyId, x.invested])).toEqual([['h1', 'p1', 1000000], ['h2', 'p1', 500000], ['h3', 'p2', 0]]);
    expect(L.holdingsOf([{status: 'active', propertyId: 'p9'}])[0]).toMatchObject({id: 'p9', propertyId: 'p9'});
  });

  test('the Passport teaser keeps one per property; the exit counts every active holding of it', () => {
    expect(L.onePerProperty(L.holdingsOf(two)).map(x => x.id)).toEqual(['h1', 'h3']);
    expect(L.holdingsOfProperty(two, 'p1')).toBe(2);
    expect(L.holdingsOfProperty(two, 'p2')).toBe(1);
    expect(L.holdingsOfProperty(two, null)).toBe(0);
  });
});

describe('payouts as entered: HY and Surplus (Fs_App_Demo, 30 Dec)', () => {
  const {labelTime, payoutKind, yearTotal} = require('../src/features/portfolio/logic');
  // The profile's QPaymentInfo as the server sent it.
  const Q = [
    ["Feb'25", '₹47,670'], ["May'25", '₹1,61,135'], ["Aug'25", '₹2,03,157'], ["Nov'25", '275744'], ["HY-Dec'25", '60000'], ["Feb'26", '272711'],
    ["May'26", '₹1,90,883'], ["HY-May'26", '₹1,49,590'], ["Surplus'25", '22470'], ["Aug'26", '₹1,82,993'], ["Nov'26", '₹1,81,004'], ["HY-November'26", '₹1,50,410'],
  ].map(([label, value]) => ({label, value}));
  const ORDER = Q.map(x => x.label);

  it('keeps every payout, its label and amount, in date order', () => {
    const s = quarterlySeries(Q);
    expect(s.map(x => x.label)).toEqual(ORDER);
    expect(s.find(x => x.label === "HY-November'26")).toMatchObject({short: "HY-Nov'26", amount: 150410});
    expect(pages(s, 4)[0].map(x => x.short)).toEqual(["Surplus'25", "Aug'26", "Nov'26", "HY-Nov'26"]);
  });

  it('orders the portfolio history (newest rows first) the same way', () => {
    const shuffled = [Q[10], Q[11], ...Q.slice(0, 10)];
    expect(quarterlySeries(shuffled).map(x => x.label)).toEqual(ORDER);
  });

  it('shortens only full month names', () => {
    const {shortMonths} = require('../src/features/portfolio/logic');
    expect(["HY-November'26", 'September 2025', "May'26", "Surplus'25", 'Q3 FY27', 'Oct-Dec 2025'].map(shortMonths)).toEqual(["HY-Nov'26", 'Sep 2025', "May'26", "Surplus'25", 'Q3 FY27', 'Oct-Dec 2025']);
  });

  it('tags HY and Surplus payouts', () => {
    expect(["HY-Dec'25", "Surplus'25", "Nov'26", 'Q3 FY27'].map(payoutKind)).toEqual(['hy', 'surplus', null, null]);
  });

  it('reads the month and year anywhere in a label', () => {
    expect(labelTime("HY-November'26")).toEqual({key: 2026 * 12 + 10, year: 2026});
    expect(labelTime("Sep-Nov'26")).toEqual({key: 2026 * 12 + 10, year: 2026});
    expect(labelTime('Q3 FY26')).toEqual({key: 2025 * 12 + 11, year: 2025});
    expect(labelTime("Surplus'25")).toEqual({key: null, year: 2025});
    expect(labelTime('Bonus')).toEqual({key: null, year: null});
  });

  it('calendar-year totals for the yearly view and the centre', () => {
    const s = quarterlySeries(Q);
    expect(yearlySeries(s).map(y => [y.short, y.amount])).toEqual([
      ['2025', 47670 + 161135 + 203157 + 275744 + 60000 + 22470],
      ['2026', 272711 + 190883 + 149590 + 182993 + 181004 + 150410],
    ]);
    expect(yearTotal(s, 2026)).toBe(1127591);
    expect(yearTotal(s, null)).toBeNull();
  });
});

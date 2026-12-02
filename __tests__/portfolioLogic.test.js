import {arcs, bookingsOf, ek, holdingsOf, ordinal, pages, parseDate, parseQuarter, quarterlySeries, yearlySeries} from '../src/features/portfolio/logic';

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
  it('sums into financial years', () => {
    expect(yearlySeries(quarterlySeries(info)).map(y => [y.fy, y.amount])).toEqual([
      [2025, 30000],
      [2026, 90000],
    ]);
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
    expect(yearlySeries(q).map(y => [y.fy, y.amount])).toEqual([
      [2025, 52000],
      [2026, 10100],
      [2027, 500],
    ]);
  });
});

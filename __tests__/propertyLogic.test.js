// The property logic imports titleCase through @features/home's index, which
// also loads the Home screen; give it the pure helper only.
jest.mock('../src/features/home', () => {
  const {titleCase, BRANDS, brandOf} = jest.requireActual('../src/features/home/logic');
  return {titleCase, BRANDS, brandOf};
});

import {
  breakdown,
  convertMoney,
  facets,
  imagesOf,
  listTitle,
  listingOf,
  matchesQuery,
  money,
  regionOf,
  shortText,
  splitHighlight,
  statusSteps,
  stepsProgress,
  toDetail,
  toListingCard,
  visitDate,
  visitDays,
  VISIT_SLOTS,
} from '../src/features/property/logic';

const P = (over = {}) => ({
  _id: 'a',
  name: 'ALLEPPEY BACKWATER COTTAGES',
  city: 'ALLEPPEY',
  Location: 'Alleppey, Kerala, India',
  PropertyType: 'Domastic',
  country: '',
  Price: '4,00,00,000',
  FC_Price: '10,00,000',
  BookingAmt: '25000',
  AvailableFractions: 2,
  TotalFractions: 40,
  area: '70 Cents',
  P_Type: 'RESORT',
  num: 2,
  currencyType: 'INR',
  image: {Image1: 'https://x/1.jpg', Image2: 'https://x/2.jpg', Image3: ''},
  ...over,
});

describe('money', () => {
  it('formats backend amounts with Indian grouping', () => {
    expect(money('4,00,00,000')).toBe('₹4,00,00,000');
    expect(money('22500000')).toBe('₹2,25,00,000');
    expect(money('1,00,00,000  ')).toBe('₹1,00,00,000');
  });
  it('hides missing or non-numeric figures', () => {
    expect(money('')).toBe('');
    expect(money(null)).toBe('');
    expect(money('https://cdn/x.mp4')).toBe('');
  });
});

describe('regionOf', () => {
  it('puts International and International-Villa under Global', () => {
    expect(regionOf(P())).toBe('dom');
    expect(regionOf(P({country: 'International'}))).toBe('global');
    expect(regionOf(P({PropertyType: 'International-Villa'}))).toBe('global');
  });
});

describe('toListingCard', () => {
  it('maps the card and hides an empty frac value', () => {
    const c = toListingCard(P({FC_Price: ''}));
    expect(c).toMatchObject({id: 'a', name: 'Alleppey Backwater Cottages', city: 'Alleppey', total: '₹4,00,00,000', frac: '', avail: '2', area: '70 Cents', type: 'Resort', soldOut: false});
  });
  it('marks sold out at 0 fracs left', () => {
    expect(toListingCard(P({AvailableFractions: 0})).soldOut).toBe(true);
  });
  it('takes the first part of "Town, Country"', () => {
    expect(toListingCard(P({city: 'Bulathkohupitiya, Sri Lanka'})).city).toBe('Bulathkohupitiya, Sri Lanka'.split(',')[0]);
  });
});

describe('listingOf', () => {
  const list = [
    P({_id: 'sold', num: 1, AvailableFractions: 0, city: 'GOA', P_Type: 'APARTMENT'}),
    P({_id: 'b', num: 5, city: 'MUNNAR', name: 'HILLTOP BY FRACSPACE'}),
    P({_id: 'a', num: 2}),
    P({_id: 'g', num: 1, country: 'International', city: 'COLOMBO'}),
  ];
  it('lists one region, available first then sold out, each by num', () => {
    expect(listingOf(list, {region: 'dom'}).map(c => c.id)).toEqual(['a', 'b', 'sold']);
    expect(listingOf(list, {region: 'global'}).map(c => c.id)).toEqual(['g']);
  });
  it('searches name, city and address', () => {
    expect(listingOf(list, {query: 'hill'}).map(c => c.id)).toEqual(['b']);
    expect(listingOf(list, {query: 'kerala'}).map(c => c.id)).toEqual(['a', 'b', 'sold']);
    expect(matchesQuery(P(), '  ')).toBe(true);
  });
  it('filters by type and city keys from facets', () => {
    expect(listingOf(list, {types: ['apartment']}).map(c => c.id)).toEqual(['sold']);
    expect(listingOf(list, {cities: ['munnar']}).map(c => c.id)).toEqual(['b']);
  });
  it('survives a missing list', () => {
    expect(listingOf(undefined)).toEqual([]);
  });
});

describe('facets', () => {
  it('counts distinct values, most common first', () => {
    const f = facets([P(), P({_id: 'b'}), P({_id: 'c', P_Type: 'VILLA'}), P({P_Type: ''})], 'P_Type');
    expect(f).toEqual([
      {key: 'resort', label: 'Resort', count: 2},
      {key: 'villa', label: 'Villa', count: 1},
    ]);
  });
});

describe('listTitle', () => {
  it('follows the board', () => {
    expect(listTitle('dom', false)).toBe('Across India');
    expect(listTitle('global', false)).toBe('Around the world');
    expect(listTitle('dom', true)).toBe('Filtered properties');
  });
});

describe('splitHighlight', () => {
  it('splits "Place, 73Kms" into name and distance', () => {
    expect(splitHighlight('Kochi Airport, 73Kms')).toEqual({name: 'Kochi Airport', dist: '73 km'});
    expect(splitHighlight('Rajiv Gandhi International Airport, 51.6 Km')).toEqual({name: 'Rajiv Gandhi International Airport', dist: '51.6 km'});
    expect(splitHighlight('Alleppey Lighthouse, 3kms')).toEqual({name: 'Alleppey Lighthouse', dist: '3 km'});
  });
  it('keeps names without a distance whole', () => {
    expect(splitHighlight('Alleppey Backwaters')).toEqual({name: 'Alleppey Backwaters', dist: ''});
    expect(splitHighlight('Colombo, Sri Lanka')).toEqual({name: 'Colombo, Sri Lanka', dist: ''});
  });
});

describe('statusSteps / stepsProgress', () => {
  const updates = [
    {completed: true, data: 'Listed'},
    {completed: false, stage: 'underConstruction', data: 'Pre-booking Open'},
    {completed: false, data: 'Interiors in progress'},
    {completed: false, data: 'Completed'},
    {completed: false, data: 'Possession received'},
  ];
  it('marks done and the first open step as current', () => {
    const s = statusSteps(updates);
    expect(s.map(x => [x.done, x.current])).toEqual([
      [true, false],
      [false, true],
      [false, false],
      [false, false],
      [false, false],
    ]);
    expect(stepsProgress(s)).toBe(0.25);
  });
  it('is full when every step is done', () => {
    const s = statusSteps(updates.map(u => ({...u, completed: true})));
    expect(s.some(x => x.current)).toBe(false);
    expect(stepsProgress(s)).toBe(1);
  });
  it('handles no updates', () => {
    expect(statusSteps(undefined)).toEqual([]);
    expect(stepsProgress([])).toBe(0);
  });
});

describe('toDetail', () => {
  it('derives availability and ownership share', () => {
    const d = toDetail(P());
    expect(d).toMatchObject({left: 2, totalFracs: 40, soldPct: 95, showAvailability: true, unit: 'fracs', currency: 'INR'});
    expect(d.images).toEqual(['https://x/1.jpg', 'https://x/2.jpg']);
  });
  it('keeps the old screen’s Altaira exceptions', () => {
    expect(toDetail(P({name: 'THE 10 CIRCLES OF ALTAIRA'}))).toMatchObject({showAvailability: false, money: expect.objectContaining({total: ''})});
    expect(toDetail(P({name: 'ALTAIRA – VILLA'})).unit).toBe('villas');
  });
  it('shows the yield only when investmentDetails sends a percentage', () => {
    const broi = {percentage: 7, label: 'BROI Yield', tenure: 'Annual', description: 'Payout until completion'};
    expect(toDetail(P({investmentDetails: {show: true, broi}})).yield).toEqual({pct: 7, label: 'BROI Yield', tenure: 'Annual', note: 'Payout until completion'});
    expect(toDetail(P({investmentDetails: {show: true, broi: {...broi, percentage: null}}})).yield).toBe(null);
    expect(toDetail(P({investmentDetails: {show: false, broi}})).yield).toBe(null);
  });
  it('falls back to yieldPct, hidden while ops leave it empty', () => {
    expect(toDetail(P({yieldPct: 8})).yield).toEqual({pct: 8, label: 'yield', tenure: 'Annual', note: ''});
    expect(toDetail(P({yieldPct: null})).yield).toBe(null);
    expect(toDetail(P({yieldPct: ''})).yield).toBe(null);
    expect(toDetail(P({yieldPct: 0})).yield).toBe(null);
    const broi = {percentage: 7, label: 'BROI Yield', tenure: 'Annual', description: ''};
    expect(toDetail(P({yieldPct: 8, investmentDetails: {show: true, broi}})).yield.pct).toBe(7);
  });
  it('builds the plan rows from investmentDetails', () => {
    const d = toDetail(
      P({
        investmentDetails: {
          show: true,
          product: 'Altaira Private Pool Villa',
          type: 'Ultra-luxury',
          paymentPlan: [{amount: '30%', timeline: 'INITIAL', description: 'Booking Amount'}],
          possession: {estd: 'Dec 2028', description: 'Estimated handover', label: 'POSSESSION'},
        },
      }),
    );
    expect(d.plan).toEqual([
      {label: 'Product', value: 'Altaira Private Pool Villa', note: 'Ultra-luxury'},
      {label: 'Initial', value: '30%', note: 'Booking Amount'},
      {label: 'Possession', value: 'Dec 2028', note: 'Estimated handover'},
    ]);
  });
  it('drops empty benefits, amenities and highlights', () => {
    const d = toDetail(P({Benefits: [{name: ''}, {name: 'Managed', description: 'x'}], DistinctiveAmenities: [{name: 'Pool'}, {}], locationHighlights: [{name: 'Kochi Airport, 73Kms', image: 'i'}]}));
    expect(d.benefits).toEqual([{title: 'Managed', desc: 'x', icon: null}]);
    expect(d.amenities).toEqual([{name: 'Pool', icon: null, svg: false}]);
    expect(d.highlights).toEqual([{name: 'Kochi Airport', dist: '73 km', kind: '', time: '', image: 'i'}]);
  });
});

describe('imagesOf', () => {
  it('accepts the object or array shape, drops blanks and duplicates', () => {
    expect(imagesOf({image: ['https://a', '', 'https://a', 'https://b']})).toEqual(['https://a', 'https://b']);
    expect(imagesOf({})).toEqual([]);
  });
});

describe('convertMoney / breakdown', () => {
  const rates = {USD: 0.012, LKR: 3.6};
  it('keeps INR in Indian grouping', () => {
    expect(convertMoney('4,00,00,000', 'INR', 'INR', rates)).toBe('₹4,00,00,000');
  });
  it('converts INR to USD with Western grouping', () => {
    expect(convertMoney('10,00,000', 'INR', 'USD', rates)).toBe('$12,000');
    expect(convertMoney('25,000', 'INR', 'USD', rates)).toBe('$300');
  });
  it('converts from a non-INR base currency', () => {
    expect(convertMoney('36000', 'LKR', 'INR', rates)).toBe('₹10,000');
  });
  it('hides what it can’t convert', () => {
    expect(convertMoney('', 'INR', 'USD', rates)).toBe('');
    expect(convertMoney('https://x.mp4', 'INR', 'INR', rates)).toBe('');
    expect(convertMoney('100', 'INR', 'USD', {})).toBe('');
  });
  it('builds the four tiles, hiding missing figures', () => {
    const d = toDetail(P({SPV: 'https://cdn/x.mp4'}));
    expect(breakdown(d, 'INR', rates)).toEqual({total: '₹4,00,00,000', frac: '₹10,00,000', spv: '', booking: '₹25,000'});
  });
});

describe('shortText', () => {
  it('cuts on a word boundary', () => {
    expect(shortText('one two three', 8)).toEqual({text: 'one two…', cut: true});
    expect(shortText('short', 150)).toEqual({text: 'short', cut: false});
  });
});

describe('site visit days', () => {
  it('offers the next seven days from tomorrow', () => {
    const days = visitDays(new Date(2026, 11, 30, 15, 0));
    expect(days).toHaveLength(7);
    expect(days[0]).toMatchObject({dow: 'Thu', day: 31, month: 'Dec', label: 'Thu, 31 Dec'});
    expect(days[1]).toMatchObject({day: 1, month: 'Jan'});
  });
  it('sends the slot hour on the chosen day', () => {
    const [day] = visitDays(new Date(2026, 11, 3));
    const at = visitDate(day, VISIT_SLOTS[1]);
    expect([at.getFullYear(), at.getMonth(), at.getDate(), at.getHours(), at.getMinutes()]).toEqual([2026, 11, 4, 14, 0]);
  });
});

import {countryOf, pickAltaira, rupees, shortText, splitName, stripEmoji, toAltaira} from '../src/features/altaira/logic';

// Trimmed copy of the live record (getAllProperties, Dec 2026).
const RAW = {
  _id: '696f1340096766cb0b745ca7',
  name: 'Altaira By Fracspace',
  area: '5 Acre',
  CarpetArea: 'https://x/AltairaHigh.png',
  FC_Price: '50,00,000',
  Type: '💰 Up to 20% ROI',
  P_Type: 'Resort',
  Location: 'Bulathkohupitiya, Sri Lanka',
  LocationImage: 'https://x/map.png',
  DistinctiveAmenities: [{name: '24 Ridge Suites', image: 'https://x/r.png'}, {name: '', image: 'https://x/blank.png'}],
  TotalFractions: 20,
  Description: 'Altaira by Fracspace is a 26-acre luxury hill development.',
  Communitylink: '36 Months',
  Benefits: [{name: 'High-yield hybrid', image: 'https://x/a.png'}],
  headerVideo: 'https://x/v.mp4',
  locationHighlights: [{name: 'Colombo International Airport', image: 'https://x/c.png'}],
  cardDescription: 'Perched 3200 meters above sea level - where serenity meets strategy',
  image: {Image1: 'https://x/1.png', Image2: 'https://x/2.jpg', Image3: ''},
};

describe('altaira helpers', () => {
  test('stripEmoji', () => {
    expect(stripEmoji('💰 Up to 20% ROI')).toBe('Up to 20% ROI');
    expect(stripEmoji('🏞️ 26 - Acre Estate')).toBe('26 - Acre Estate');
    expect(stripEmoji('₹ 5 L')).toBe('₹ 5 L');
    expect(stripEmoji(undefined)).toBe('');
  });
  test('splitName', () => {
    expect(splitName('Altaira By Fracspace')).toEqual({title: 'Altaira', sub: 'by Fracspace'});
    expect(splitName('Altaira')).toEqual({title: 'Altaira', sub: ''});
  });
  test('countryOf', () => {
    expect(countryOf('Bulathkohupitiya, Sri Lanka')).toBe('SRI LANKA');
    expect(countryOf('')).toBe('');
  });
  test('rupees', () => {
    expect(rupees('50,00,000')).toBe('₹50,00,000');
    expect(rupees('₹ 50,00,000')).toBe('₹50,00,000');
    expect(rupees('')).toBe('');
  });
  test('shortText', () => {
    expect(shortText('short', 150)).toBe('short');
    const s = shortText('word '.repeat(60), 150);
    expect(s.endsWith('…')).toBe(true);
    expect(s.length).toBeLessThanOrEqual(151);
  });
});

describe('toAltaira', () => {
  const a = toAltaira(RAW);
  test('hero and copy come from the record', () => {
    expect(a.title).toBe('Altaira');
    expect(a.sub).toBe('by Fracspace');
    expect(a.country).toBe('SRI LANKA');
    expect(a.tagline).toMatch(/^Perched/);
    expect(a.video).toBe('https://x/v.mp4');
    expect(a.images).toEqual(['https://x/1.png', 'https://x/2.jpg']);
  });
  test('stats use the legacy fields', () => {
    expect(a.stats).toEqual([
      {label: 'Min. investment', value: '₹50,00,000'},
      {label: 'Annual returns', value: 'Up to 20%', positive: true},
      {label: 'Lock-in', value: '36 months'},
      {label: 'Investors', value: '20 global'},
    ]);
    expect(a.details.map(d => d.value)).toEqual(['Resort', '5 Acre', '₹50,00,000', 'Up to 20% ROI', '36 Months', '20 Global Investors']);
  });
  test('unnamed list items are dropped', () => {
    expect(a.amenities).toEqual([{name: '24 Ridge Suites', image: 'https://x/r.png', svg: false}]);
  });
  test('missing figures are hidden, not invented', () => {
    const b = toAltaira({name: 'Altaira'});
    expect(b.stats).toEqual([]);
    expect(b.details).toEqual([]);
    expect(b.highlights).toEqual([]);
    expect(toAltaira(null)).toBeNull();
  });
});

describe('pickAltaira', () => {
  test('first record, or the one passed in', () => {
    expect(pickAltaira([RAW])).toBe(RAW);
    expect(pickAltaira([], {_id: 'z', name: 'Z'})).toEqual({_id: 'z', name: 'Z'});
    expect(pickAltaira([RAW], {_id: RAW._id})).toBe(RAW);
    expect(pickAltaira(undefined)).toBeNull();
  });
});

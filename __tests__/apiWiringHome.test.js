// API wiring session 2: Home, Property, Book frac, Altaira. Sample payloads
// follow the live apitest shapes seen on 4 Dec 2026 (getPropertyDetails,
// getAllProperties, /app/fx) and the spec's shapes for the endpoints that are
// not published yet (/app/stories, /app/press, /notifications/unread-count).

// The property logic imports titleCase through @features/home's index, which
// also loads the Home screen; give it the pure helper only.
jest.mock('../src/features/home', () => {
  const {titleCase, BRANDS, brandOf} = jest.requireActual('../src/features/home/logic');
  return {titleCase, BRANDS, brandOf};
});

import {cleanPress, cleanStories, durationLabel, findProperty, listIn, propertyTarget, resolveAction, unreadOf} from '../src/features/home/logic';
import {isNotPublished} from '../src/sdui/notPublished';
import {amenitiesOf, badgesOf, breakdown, fxOf, highlightsOf, pickMoney, toDetail, toListingCard} from '../src/features/property/logic';
import {FEE_RATE, GST_RATE, MAX_PER_BOOKING, amountLabel, bookingQuote, feeNotes, maxFracs, perBookingLimit} from '../src/features/book/logic';
import {captionsFor, toAltaira} from '../src/features/altaira/logic';

const V = 'https://cdn.fracspace.com/v.mp4';
const IMG = 'https://cdn.fracspace.com/p.jpg';

// ---- Home

describe('GET /app/stories', () => {
  const story = {id: 'abdul', name: 'Abdul Basith', short: 'Abdul', videoUrl: V, poster: IMG, quote: 'Best decision', place: 'Bengaluru', durationSec: 135};

  test('maps the spec fields', () => {
    expect(cleanStories([story])).toEqual([{id: 'abdul', name: 'Abdul Basith', short: 'Abdul', video: V, image: IMG, quote: 'Best decision', place: 'Bengaluru', duration: '2:15'}]);
  });
  test('quote, place and length are empty when null or missing', () => {
    const [s] = cleanStories([{id: 'a', name: 'Srinivas', videoUrl: V, poster: IMG, quote: null, place: undefined, durationSec: null}]);
    expect(s).toEqual({id: 'a', name: 'Srinivas', short: 'Srinivas', video: V, image: IMG, quote: '', place: '', duration: ''});
  });
  test('stories without a name, an https video or an https poster are dropped', () => {
    const list = cleanStories([
      {...story, id: '1', name: ''},
      {...story, id: '2', videoUrl: 'http://x/v.mp4'},
      {...story, id: '3', poster: null},
      {...story, id: '4'},
      {...story, id: '4', name: 'Duplicate'},
    ]);
    expect(list.map(s => s.id)).toEqual(['4']);
  });
  test('an empty published list stays empty (the section hides)', () => {
    expect(cleanStories([])).toEqual([]);
  });
  test('a list under the endpoint name or `items` is read too; anything else is unusable', () => {
    expect(cleanStories({version: 3, stories: [story]})).toHaveLength(1);
    // What the backend publishes (21 Dec 2026).
    expect(cleanStories({version: 1, items: [story], refreshAfterSec: 300})).toHaveLength(1);
    expect(listIn({items: [], stories: [story]}, 'stories')).toEqual([story]);
    expect(listIn({items: []}, 'stories')).toEqual([]);
    expect(cleanStories({version: 3})).toBeNull();
    expect(cleanStories({items: 'x'})).toBeNull();
    expect(cleanStories(null)).toBeNull();
  });
  test('durationLabel', () => {
    expect(durationLabel(59)).toBe('0:59');
    expect(durationLabel(600)).toBe('10:00');
    expect(durationLabel(0)).toBe('');
    expect(durationLabel('x')).toBe('');
    expect(durationLabel(undefined)).toBe('');
  });
});

describe('GET /app/press', () => {
  test('names with optional logos, blanks and duplicates dropped', () => {
    expect(cleanPress([{name: 'Forbes India', logoUrl: IMG}, {name: 'The Economic Times'}, {name: ' '}, {name: 'Forbes India'}, {logoUrl: IMG}])).toEqual([
      {name: 'Forbes India', logo: IMG},
      {name: 'The Economic Times', logo: null},
    ]);
  });
  test('unusable response', () => {
    expect(cleanPress(undefined)).toBeNull();
    expect(cleanPress({press: [{name: 'Deccan Chronicle', logoUrl: null}]})).toEqual([{name: 'Deccan Chronicle', logo: null}]);
  });
});

describe('not_published and the unread count', () => {
  test('only a 404 with code not_published means "use the bundled default"', () => {
    expect(isNotPublished({status: 404, code: 'not_published'})).toBe(true);
    expect(isNotPublished({status: 404, code: 'unknown_screen'})).toBe(false);
    expect(isNotPublished({status: 0})).toBe(false);
    expect(isNotPublished(null)).toBe(false);
  });
  test('unreadOf', () => {
    expect(unreadOf({count: 3})).toBe(3);
    expect(unreadOf({count: 0})).toBe(0);
    expect(unreadOf({count: null})).toBe(0);
    expect(unreadOf({})).toBe(0);
    expect(unreadOf(undefined)).toBe(0);
  });
});

describe('flagship lookup by slug', () => {
  const altaira = {_id: 'a1', name: 'Altaira By Fracspace', slug: 'altaira'};
  const villa = {_id: 'a2', name: 'ALTAIRA – VILLA', slug: 'altaira-villa'};
  test('the backend slug wins', () => {
    expect(findProperty([villa, {...altaira, name: 'Renamed'}], 'altaira')).toEqual({...altaira, name: 'Renamed'});
  });
  test('while slug is null (apitest today) the name still matches', () => {
    expect(findProperty([{...villa, slug: null}, {...altaira, slug: null}], 'altaira')._id).toBe('a1');
  });
  test('the altaira slug opens the Altaira screen', () => {
    expect(propertyTarget({...altaira, name: 'Something else'}, [])).toEqual({kind: 'route', name: 'LableProperty', params: undefined});
    expect(resolveAction('fracspace://property/altaira').name).toBe('LableProperty');
  });
});

// ---- Property

// Trimmed live getPropertyDetails items (4 Dec 2026).
const ABODE = {
  _id: 'p1',
  name: 'FRACSPACE ABODE-I',
  city: 'Goa',
  Price: '1,00,00,000',
  FC_Price: '10,00,000',
  SPV: '25,000',
  BookingAmt: '25,000',
  BookingAmount: 25000,
  AvailableFractions: 4,
  TotalFractions: 10,
  currencyType: 'INR',
  badges: ['coming_soon'],
  numbers: {price: 10000000, fcPrice: 1000000, bookingAmount: 25000, spv: 25000},
  booking: {platformFeePct: 2.2, gstPct: 18, maxFracsPerBooking: null},
};
const VILLA = {
  _id: 'p2',
  name: 'ALTAIRA – VILLA',
  Price: '2,50,00,000',
  FC_Price: '',
  SPV: null,
  BookingAmt: '25,000',
  BookingAmount: 25000,
  currencyType: 'INR',
  badges: ['coming_soon'],
  numbers: {price: 25000000, fcPrice: null, bookingAmount: 25000, spv: null},
};
const OLD = {_id: 'p3', name: 'HILLTOP BY FRACSPACE', Price: '3,00,00,000 ', FC_Price: '10,00,000', BookingAmt: '25,000'}; // an old answer: no new blocks

describe('badges', () => {
  test('known badges in the board order, unknown ignored', () => {
    expect(badgesOf({badges: ['coming_soon', 'new', 'hot']})).toEqual([
      {key: 'hot', label: 'HOT PROPERTY'},
      {key: 'coming_soon', label: 'COMING SOON'},
    ]);
  });
  test('empty, null or missing → none', () => {
    expect(badgesOf({badges: []})).toEqual([]);
    expect(badgesOf({badges: null})).toEqual([]);
    expect(badgesOf({})).toEqual([]);
  });
  test('listing card and detail carry them', () => {
    expect(toListingCard(ABODE).badges).toEqual([{key: 'coming_soon', label: 'COMING SOON'}]);
    expect(toDetail(OLD).badges).toEqual([]);
  });
});

describe('numbers block', () => {
  test('pickMoney: a number wins, null keeps the old text', () => {
    expect(pickMoney(25000, '25,000 ')).toBe(25000);
    expect(pickMoney(null, '25,000')).toBe('25,000');
    expect(pickMoney(undefined, '')).toBe('');
    expect(pickMoney(NaN, 'x')).toBe('x');
  });
  test('listing card figures come from numbers', () => {
    const c = toListingCard(ABODE);
    expect(c.total).toBe('₹1,00,00,000');
    expect(c.frac).toBe('₹10,00,000');
  });
  test('a null number falls back to the old string (still hidden when empty)', () => {
    const c = toListingCard(VILLA);
    expect(c.frac).toBe('');
    expect(toListingCard(OLD).total).toBe('₹3,00,00,000');
  });
  test('detail breakdown: numbers, old strings when null', () => {
    expect(breakdown(toDetail(ABODE), 'INR', {})).toEqual({total: '₹1,00,00,000', frac: '₹10,00,000', spv: '₹25,000', booking: '₹25,000'});
    expect(breakdown(toDetail(VILLA), 'INR', {})).toEqual({total: '₹2,50,00,000', frac: '', spv: '', booking: '₹25,000'});
    expect(breakdown(toDetail(OLD), 'INR', {})).toEqual({total: '₹3,00,00,000', frac: '₹10,00,000', spv: '', booking: '₹25,000'});
  });
  test('booking amount shown is the one the payment uses (Altaira: BookingAmount 10000, BookingAmt "100,000")', () => {
    const altaira = {name: 'Altaira By Fracspace', BookingAmt: '100,000', BookingAmount: 10000, currencyType: 'INR', numbers: {price: 42000000, fcPrice: 5000000, bookingAmount: 10000, spv: null}};
    expect(breakdown(toDetail(altaira), 'INR', {}).booking).toBe(amountLabel(bookingQuote(altaira, 1).base));
  });
  test('USD conversion works on numbers', () => {
    expect(breakdown(toDetail(ABODE), 'USD', {USD: 0.012}).frac).toBe('$12,000');
  });
});

describe('GET /app/fx', () => {
  const live = {base: 'INR', rates: {INR: 1, USD: 0.010743}, updatedAt: '2026-12-04T00:02:32.000Z', source: 'open.er-api.com', stale: false};
  test('fresh and stale tables', () => {
    expect(fxOf(live)).toEqual({rates: live.rates, stale: false});
    expect(fxOf({...live, stale: true}).stale).toBe(true);
  });
  test('missing stale reads as fresh', () => {
    const {stale, ...noFlag} = live;
    expect(stale).toBe(false);
    expect(fxOf(noFlag).stale).toBe(false);
  });
  test('no USD rate, another base or no data → null (the screen stays in INR)', () => {
    expect(fxOf({...live, rates: {INR: 1}})).toBeNull();
    expect(fxOf({...live, base: 'USD'})).toBeNull();
    expect(fxOf(null)).toBeNull();
  });
});

describe('location highlights and amenities', () => {
  test('kind, distanceKm and travelTime when sent', () => {
    expect(highlightsOf([{name: 'Colombo International Airport', image: IMG, kind: 'airport', distanceKm: 112.46, travelTime: '2h 30m'}])).toEqual([
      {name: 'Colombo International Airport', dist: '112.5 km', kind: 'Airport', time: '2h 30m', image: IMG},
    ]);
    expect(highlightsOf([{name: 'Kandy', kind: 'railway_station'}])[0].kind).toBe('Railway Station');
  });
  test('without them: the old name parsing, nothing invented', () => {
    expect(highlightsOf([{name: 'Baga, 2kms ', image: IMG, kind: null, distanceKm: null, travelTime: null}])).toEqual([{name: 'Baga', dist: '2 km', kind: '', time: '', image: IMG}]);
    expect(highlightsOf([{name: 'Kandy (Cultural Capital)'}])).toEqual([{name: 'Kandy (Cultural Capital)', dist: '', kind: '', time: '', image: null}]);
    expect(highlightsOf(null)).toEqual([]);
  });
  test('distanceKm wins over the name text', () => {
    expect(highlightsOf([{name: 'Kochi Airport, 73Kms', distanceKm: 72}])[0]).toMatchObject({name: 'Kochi Airport', dist: '72 km'});
  });
  test('amenity icon wins over image; svg is flagged', () => {
    expect(amenitiesOf([{name: 'Pool', image: IMG, icon: 'https://cdn.fracspace.com/pool.svg'}])).toEqual([{name: 'Pool', icon: 'https://cdn.fracspace.com/pool.svg', svg: true}]);
    expect(amenitiesOf([{name: 'Gym', image: IMG, icon: null}])).toEqual([{name: 'Gym', icon: IMG, svg: false}]);
    expect(amenitiesOf([{name: 'Spa'}, {name: ''}])).toEqual([{name: 'Spa', icon: null, svg: false}]);
  });
});

// ---- Book frac

describe('booking block', () => {
  test('maxFracsPerBooking is the limit when set, 5 when null or invalid', () => {
    expect(perBookingLimit({booking: {maxFracsPerBooking: 3}})).toBe(3);
    expect(perBookingLimit({booking: {maxFracsPerBooking: 10}})).toBe(10);
    expect(perBookingLimit({booking: {maxFracsPerBooking: null}})).toBe(MAX_PER_BOOKING);
    expect(perBookingLimit({booking: {maxFracsPerBooking: 0}})).toBe(MAX_PER_BOOKING);
    expect(perBookingLimit({booking: {maxFracsPerBooking: 2.5}})).toBe(MAX_PER_BOOKING);
    expect(perBookingLimit({})).toBe(MAX_PER_BOOKING);
    expect(perBookingLimit(null)).toBe(MAX_PER_BOOKING);
  });
  test('never more than are left', () => {
    expect(maxFracs(8, perBookingLimit({booking: {maxFracsPerBooking: 10}}))).toBe(8);
    expect(maxFracs(8, perBookingLimit({booking: {maxFracsPerBooking: 2}}))).toBe(2);
    expect(maxFracs(8)).toBe(5);
    expect(maxFracs(0, 10)).toBe(0);
  });
  test('fee notes show the backend rates that match the charged rates', () => {
    expect(feeNotes(ABODE)).toEqual({fee: '2.2%', gst: '18% on platform fee'});
  });
  test('missing booking block keeps the old notes', () => {
    expect(feeNotes(OLD)).toEqual({fee: '2.2%', gst: '18% on platform fee'});
    expect(feeNotes({booking: {platformFeePct: null, gstPct: null}})).toEqual({fee: '2.2%', gst: '18% on platform fee'});
  });
  test('a rate the payment does not charge is not shown', () => {
    expect(feeNotes({booking: {platformFeePct: 3, gstPct: 12}})).toEqual({fee: '', gst: ''});
  });
  test('displayed fee and GST match the charged amounts and the PayU total', () => {
    for (const count of [1, 2, 5]) {
      const q = bookingQuote(ABODE, count);
      expect(q.platformFee).toBeCloseTo(q.base * (ABODE.booking.platformFeePct / 100), 9);
      expect(q.gst).toBeCloseTo(q.platformFee * (ABODE.booking.gstPct / 100), 9);
      expect(q.payable).toBe(Number((q.base + q.platformFee + q.gst).toFixed(2)));
    }
    expect(FEE_RATE).toBe(0.022);
    expect(GST_RATE).toBe(0.18);
  });
  test('the booking block does not change the payable amount', () => {
    const withBlock = bookingQuote({...ABODE, booking: {platformFeePct: 5, gstPct: 28, maxFracsPerBooking: 1}}, 2);
    const withoutBlock = bookingQuote({...ABODE, booking: undefined}, 2);
    expect(withBlock).toEqual(withoutBlock);
    expect(withBlock.payable).toBe(51298);
  });
});

// ---- Altaira

// Trimmed live getAllProperties record (4 Dec 2026): numbers present, the
// rest of the new fields not sent yet.
const ALTAIRA = {
  _id: '696f1340096766cb0b745ca7',
  name: 'Altaira By Fracspace',
  FC_Price: '50,00,000',
  Type: '💰 Up to 20% ROI',
  Communitylink: '36 Months',
  TotalFractions: 20,
  image: {Image1: 'https://x/1.png', Image2: 'https://x/2.jpg', Image3: 'https://x/3.jpg'},
  Benefits: [{name: 'High-yield hybrid', image: 'https://x/a.png'}],
  locationHighlights: [{name: 'Colombo International Airport', image: 'https://x/c.png'}],
  DistinctiveAmenities: [{name: 'Infinity Pool', image: 'https://x/p.png'}],
  numbers: {fcPrice: 5000000, bookingAmount: 10000, minInvestment: null, returnsUpToPct: 20, lockInMonths: 36},
};

describe('Altaira fields', () => {
  test('numbers drive the stats', () => {
    const a = toAltaira({...ALTAIRA, Type: '', Communitylink: '', FC_Price: '', numbers: {...ALTAIRA.numbers, returnsUpToPct: 18, lockInMonths: 24}});
    expect(a.stats).toEqual([
      {label: 'Min. investment', value: '₹50,00,000'},
      {label: 'Annual returns', value: 'Up to 18%', positive: true},
      {label: 'Lock-in', value: '24 months'},
      {label: 'Investors', value: '20 global'},
    ]);
  });
  test('minInvestment wins when set', () => {
    expect(toAltaira({...ALTAIRA, numbers: {...ALTAIRA.numbers, minInvestment: 2500000}}).stats[0].value).toBe('₹25,00,000');
  });
  test('null numbers keep the old text', () => {
    const a = toAltaira({...ALTAIRA, numbers: {fcPrice: null, returnsUpToPct: null, lockInMonths: null, minInvestment: null}});
    expect(a.stats.map(s => s.value)).toEqual(['₹50,00,000', 'Up to 20%', '36 months', '20 global']);
    expect(toAltaira({...ALTAIRA, numbers: undefined}).stats.map(s => s.value)).toEqual(['₹50,00,000', 'Up to 20%', '36 months', '20 global']);
  });
  test('the fields ops have not filled are hidden', () => {
    const a = toAltaira(ALTAIRA);
    expect(a.shareUrl).toBeNull();
    expect(a.captions).toEqual(['', '', '']);
    expect(a.benefits).toEqual([{name: 'High-yield hybrid', image: 'https://x/a.png', description: ''}]);
    expect(a.highlights).toEqual([{name: 'Colombo International Airport', image: 'https://x/c.png', kind: '', dist: '', time: ''}]);
  });
  test('and shown once they are sent', () => {
    const a = toAltaira({
      ...ALTAIRA,
      shareUrl: 'https://fracspace.com/altaira',
      imageCaptions: ['Ridge suites', null, 'Infinity pool'],
      Benefits: [{name: 'High-yield hybrid', image: 'https://x/a.png', description: 'Resort income with co-ownership upside'}],
      locationHighlights: [{name: 'Colombo International Airport', image: 'https://x/c.png', kind: 'airport', distanceKm: 120, travelTime: '3h'}],
      DistinctiveAmenities: [{name: 'Infinity Pool', image: 'https://x/p.png', icon: 'https://x/pool.svg'}],
    });
    expect(a.shareUrl).toBe('https://fracspace.com/altaira');
    expect(a.captions).toEqual(['Ridge suites', '', 'Infinity pool']);
    expect(a.benefits[0].description).toBe('Resort income with co-ownership upside');
    expect(a.highlights[0]).toEqual({name: 'Colombo International Airport', image: 'https://x/c.png', kind: 'Airport', dist: '120 km', time: '3h'});
    expect(a.amenities[0]).toEqual({name: 'Infinity Pool', image: 'https://x/pool.svg', svg: true});
  });
  test('a share link that is not https is not shared', () => {
    expect(toAltaira({...ALTAIRA, shareUrl: 'http://fracspace.com/altaira'}).shareUrl).toBeNull();
    expect(toAltaira({...ALTAIRA, shareUrl: ''}).shareUrl).toBeNull();
  });
  test('captions keyed like image', () => {
    expect(captionsFor({Image1: 'a', Image2: '', Image3: 'c'}, {Image1: 'One', Image3: 'Three'})).toEqual(['One', 'Three']);
    expect(captionsFor({Image1: 'a'}, null)).toEqual(['']);
  });
});

// The feature's index pulls in screens; the passport only needs portfolio's pure helpers.
jest.mock('@features/portfolio', () => jest.requireActual('../src/features/portfolio/logic'));

import {displayName, fitFont, fracsLabel, holderName, lockedSlots, mrzLines, passportOf, shortName, stampWord, STAMP_STYLES} from '../src/features/passport/logic';

const owned = (id, name, extra = {}) => ({
  status: 'active',
  propertyId: id,
  totalSharesOwned: [{}],
  propertyDetails: {_id: id, name, location: 'Survey 12, Gachibowli, Hyderabad, Telangana 500032'},
  ...extra,
});

describe('names', () => {
  it.each([
    ['HILLTOP BY FRACSPACE', 'HILLTOP', 'Hilltop', 'HILLTOP'],
    ['FRACSPACE ABODE-I', 'ABODE-I', 'Abode-I', 'ABODE I'],
    ['Altaira By Fracspace', 'Altaira', 'Altaira', 'ALTAIRA'],
    ['Fracspace Abode – II', 'Abode – II', 'Abode – II', 'ABODE II'],
    ['FRACSPACE', 'FRACSPACE', 'Fracspace', 'FRACSPACE'],
  ])('%s', (raw, short, display, word) => {
    expect(shortName(raw)).toBe(short);
    expect(displayName(raw)).toBe(display);
    expect(stampWord(raw)).toBe(word);
  });

  it('holderName: first name and last initial', () => {
    expect(holderName('Arjun Reddy')).toBe('ARJUN R.');
    expect(holderName('  Arjun   Kumar Reddy ')).toBe('ARJUN R.');
    expect(holderName('Arjun')).toBe('ARJUN');
    expect(holderName('')).toBe('');
    expect(holderName(undefined)).toBe('');
  });
});

describe('fitFont', () => {
  it('keeps the max size for short words', () => {
    expect(fitFont('HILLTOP', 9.5, 70)).toBe(9.5);
  });
  it('shrinks long words to fit', () => {
    const size = fitFont('SERENITY HEIGHTS', 9.5, 70, 0.2);
    expect(size).toBeLessThan(9.5);
    expect(size * (0.62 * 16 + 0.2 * 15)).toBeLessThanOrEqual(70.5);
  });
  it('never goes below 4', () => {
    expect(fitFont('X'.repeat(200), 9, 60)).toBe(4);
  });
});

describe('mrzLines', () => {
  it('is two 44-char lines with holder and count', () => {
    const [a, b] = mrzLines('Arjun R.', 3);
    expect(a).toBe('P<FRACSPACE<<ARJUN<R' + '<'.repeat(24));
    expect(b.startsWith('FS<03STAMPS<CO<OWNER<')).toBe(true);
    expect(a).toHaveLength(44);
    expect(b).toHaveLength(44);
  });
  it('handles no name', () => {
    expect(mrzLines('', 0)[0]).toBe('P<FRACSPACE<<' + '<'.repeat(31));
  });
});

describe('passportOf', () => {
  const props = [
    {_id: 'a', name: 'FRACSPACE ABODE-I', PropertyType: 'Domastic', AvailableFractions: 2, image: {Image1: 'a.jpg'}},
    {_id: 'm', name: 'Munnar Retreat', PropertyType: 'Domastic', AvailableFractions: 4, image: {Image1: 'm.jpg'}},
    {_id: 'v', name: 'Varanasi Ghat House', PropertyType: 'International-Villa', AvailableFractions: '1'},
    {_id: 's', name: 'Sold Out Villa', PropertyType: 'Domastic', AvailableFractions: 0},
    {_id: 'g', name: 'Goa', PropertyType: 'Domastic', AvailableFractions: undefined},
    {_id: 'c', name: 'Coming Soon', PropertyType: 'Domastic', AvailableFractions: 8, badges: ['coming_soon']},
    {_id: 'k', name: 'Kiosk Only', PropertyType: 'forKiosk', AvailableFractions: 3},
    {_id: 'l', name: 'Altaira By Fracspace', PropertyType: 'Label', AvailableFractions: 20},
    {_id: 'e', name: 'Estate', PropertyType: 'Domastic', AvailableFractions: 30},
  ];

  it('one stamp per active holding, numbered, styles cycling', () => {
    const {stamps} = passportOf({
      verified: true,
      ownedProperties: [owned('a', 'FRACSPACE ABODE-I'), owned('h', 'HILLTOP BY FRACSPACE'), owned('x', 'Old', {status: 'exited'}), owned('l', 'Altaira By Fracspace'), owned('q', 'Fourth')],
      properties: props,
    });
    expect(stamps.map(s => s.label)).toEqual(['Abode-I', 'Hilltop', 'Altaira', 'Fourth']);
    expect(stamps.map(s => s.no)).toEqual(['01 / 04', '02 / 04', '03 / 04', '04 / 04']);
    expect(stamps[0].page).toBe('01');
    expect(stamps[0].city).toBe('Hyderabad');
    expect(stamps[3].style).toBe(STAMP_STYLES[3]);
    expect(STAMP_STYLES[16 % STAMP_STYLES.length]).toBe(STAMP_STYLES[0]);
    expect(stamps[0].month).toBeNull(); // no installment date in the fixture
    expect(stamps[1].style.shape).toBe('ticket');
  });

  it('dates the stamp with the earliest fullyPaidAt, the first payment when none', () => {
    const {portfolioOf} = require('../src/features/portfolio/logic');
    const paid = date => ({installmentDateAndAmount: [{date}]});
    const portfolio = portfolioOf({
      properties: [
        {holdingId: 'h1', propertyId: 'a', fullyPaidAt: '2025-06-14T12:00:00.000Z'},
        {holdingId: 'h2', propertyId: 'a', fullyPaidAt: '2025-02-03T12:00:00.000Z'},
        {holdingId: 'h3', propertyId: 'a', fullyPaidAt: null},
        {holdingId: 'h4', propertyId: 'b', fullyPaidAt: null},
        {holdingId: 'h5', propertyId: 'c', fullyPaidAt: 'nope'},
      ],
    });
    const {stamps} = passportOf({
      verified: true,
      portfolio,
      ownedProperties: [
        owned('a', 'Abode', {_id: 'h1', totalSharesOwned: [paid('2024-11-05')]}),
        owned('a', 'Abode', {_id: 'h2'}),
        owned('a', 'Abode', {_id: 'h3', totalSharesOwned: [paid('2024-01-05')]}),
        owned('b', 'Hilltop', {_id: 'h4', totalSharesOwned: [paid('12-03-2025')]}),
        owned('c', 'Altaira', {_id: 'h5', totalSharesOwned: [paid('2025-08-01')]}),
      ],
    });
    expect(stamps.map(s => s.month)).toEqual(['FEB · 2025', 'MAR · 2025', 'AUG · 2025']);
  });

  it('dates the stamp with the earliest first payment of its holdings', () => {
    const paid = date => ({installmentDateAndAmount: [{date}]});
    const {stamps} = passportOf({
      verified: true,
      ownedProperties: [owned('a', 'Abode', {totalSharesOwned: [paid('12-03-2025')]}), owned('a', 'Abode', {totalSharesOwned: [paid('2024-11-05')]})],
    });
    expect(stamps[0].month).toBe('NOV · 2024');
    expect(stamps[0].monthLabel).toBe('Nov 2024');
  });

  it('stampMonth', () => {
    const {stampMonth} = require('../src/features/passport/logic');
    expect(stampMonth(new Date(2025, 2, 12))).toEqual({month: 'MAR · 2025', monthLabel: 'Mar 2025'});
    expect(stampMonth(null)).toEqual({month: null, monthLabel: null});
    expect(stampMonth(new Date('nope'))).toEqual({month: null, monthLabel: null});
  });

  it('merges two holdings of one property into one stamp', () => {
    const {stamps} = passportOf({
      verified: true,
      ownedProperties: [owned('a', 'Abode', {totalSharesOwned: [{}, {}]}), owned('a', 'Abode')],
    });
    expect(stamps).toHaveLength(1);
    expect(stamps[0].fracs).toBe(3);
    expect(stamps[0].no).toBe('01 / 01');
  });

  it('unverified users get no stamps (legacy Portfolio rule)', () => {
    expect(passportOf({verified: false, ownedProperties: [owned('a', 'Abode')]}).stamps).toEqual([]);
  });

  it('locked slots: only bookable properties not owned, enough to finish the row plus one', () => {
    const {locked} = passportOf({verified: true, ownedProperties: [owned('a', 'Abode')], properties: props});
    // s sold out, g unknown count, c coming soon, k kiosk, l Altaira (Label) are left out
    expect(locked.map(l => l.id)).toEqual(['m', 'v', 'e']);
    expect(locked[0].image).toBe('m.jpg');
    expect(locked[1].image).toBeNull();
  });

  it('copes with missing inputs', () => {
    expect(passportOf()).toEqual({stamps: [], locked: []});
    expect(passportOf({verified: true, ownedProperties: null, properties: null})).toEqual({stamps: [], locked: []});
  });

  it('lockedSlots', () => {
    expect([0, 1, 2, 3, 4, 5].map(lockedSlots)).toEqual([3, 5, 4, 3, 5, 4]);
  });

  it('fracsLabel', () => {
    expect(fracsLabel(1)).toBe('1 frac');
    expect(fracsLabel(3)).toBe('3 fracs');
    expect(fracsLabel(0)).toBeNull();
  });
});

describe('stamp recipes (GET /app/stamps)', () => {
  const {cleanRecipe, cleanStamps, recipeFor, withRecipe, NO_RECIPES, STAMP_SHAPES} = require('../src/features/passport/logic');
  const good = {
    propertyId: 'p1',
    active: true,
    order: 2,
    shape: 'shield',
    ink: '#7f95ff',
    tilt: 4,
    logoUrl: 'https://cdn.example.com/logo.png',
    title: 'Hilltop',
    subtitle: 'Coorg · Karnataka',
    imageUrl: null,
  };

  it('keeps a good recipe, upper-casing the ink', () => {
    expect(cleanRecipe(good)).toEqual({
      propertyId: 'p1',
      order: 2,
      shape: 'shield',
      ink: '#7F95FF',
      tilt: 4,
      title: 'Hilltop',
      subtitle: 'Coorg · Karnataka',
      arcText: null,
      logoUrl: 'https://cdn.example.com/logo.png',
      logoTint: true,
      logoKind: 'mark',
      imageUrl: null,
    });
  });

  it('logo options: tint unless false, kind mark unless wordmark; arc text capped', () => {
    expect(cleanRecipe({...good, logoTint: false, logoKind: 'wordmark'})).toMatchObject({logoTint: false, logoKind: 'wordmark'});
    expect(cleanRecipe({...good, logoTint: 'no', logoKind: 'banner'})).toMatchObject({logoTint: true, logoKind: 'mark'});
    expect(cleanRecipe({...good, arcText: 'x'.repeat(80)}).arcText).toHaveLength(48);
  });

  it('knows the board\'s sixteen shapes', () => {
    expect(STAMP_SHAPES).toHaveLength(16);
    expect(new Set(STAMP_SHAPES).size).toBe(16);
    STAMP_SHAPES.forEach(shape => expect(cleanRecipe({...good, shape}).shape).toBe(shape));
  });

  it('drops switched-off recipes and ones without a propertyId', () => {
    expect(cleanRecipe({...good, active: false})).toBeNull();
    expect(cleanRecipe({...good, propertyId: ''})).toBeNull();
    expect(cleanRecipe({...good, propertyId: undefined})).toBeNull();
    expect(cleanRecipe(null)).toBeNull();
  });

  it('guards each bad part on its own', () => {
    const r = cleanRecipe({...good, shape: 'star', ink: 'blue', tilt: 'x', title: '  A very long stamp title here ', subtitle: 'x'.repeat(40)});
    expect(r.shape).toBeNull();
    expect(r.ink).toBeNull();
    expect(r.tilt).toBeNull();
    expect(r.title).toBe('A very long stam');
    expect(r.title.length).toBeLessThanOrEqual(16);
    expect(r.subtitle).toHaveLength(24);
    expect(cleanRecipe({...good, ink: '#12345'}).ink).toBeNull();
    expect(cleanRecipe({...good, ink: '#GGGGGG'}).ink).toBeNull();
    expect(cleanRecipe({...good, tilt: 25}).tilt).toBe(10);
    expect(cleanRecipe({...good, tilt: -40}).tilt).toBe(-10);
    expect(cleanRecipe({...good, tilt: NaN}).tilt).toBeNull();
    expect(cleanRecipe({...good, title: '   '}).title).toBeNull();
  });

  it('accepts only https PNG/WebP-style urls, never SVG', () => {
    expect(cleanRecipe({...good, logoUrl: 'http://x.com/a.png'}).logoUrl).toBeNull();
    expect(cleanRecipe({...good, logoUrl: 'https://x.com/a.svg'}).logoUrl).toBeNull();
    expect(cleanRecipe({...good, logoUrl: 'https://x.com/a.SVG?v=2'}).logoUrl).toBeNull();
    expect(cleanRecipe({...good, imageUrl: 'https://x.com/stamp.webp'}).imageUrl).toBe('https://x.com/stamp.webp');
    expect(cleanRecipe({...good, imageUrl: 42}).imageUrl).toBeNull();
  });

  it('cleanStamps: map by propertyId, sorted by order, first wins; unusable → null', () => {
    const out = cleanStamps({
      updatedAt: '2026-12-21T10:00:00Z',
      stamps: [
        {...good, propertyId: 'b', order: 3, title: 'Later'},
        {...good, propertyId: 'a', order: 1},
        {...good, propertyId: 'b', order: 2, title: 'First'},
        {...good, propertyId: 'c', active: false},
      ],
    });
    expect(out.updatedAt).toBe('2026-12-21T10:00:00Z');
    expect(Object.keys(out.recipes).sort()).toEqual(['a', 'b']);
    expect(out.recipes.b.title).toBe('First');
    expect(cleanStamps({updatedAt: null, stamps: []})).toEqual(NO_RECIPES);
    expect(cleanStamps({})).toBeNull();
    expect(cleanStamps(null)).toBeNull();
  });

  it('recipeFor matches on propertyId, never the name', () => {
    const recipes = cleanStamps({stamps: [{...good, propertyId: 'p1', title: 'Hilltop'}]});
    expect(recipeFor(recipes, {id: 'x', name: 'Hilltop', raw: {propertyId: 'p1'}}).title).toBe('Hilltop');
    expect(recipeFor(recipes, {id: 'p1', name: 'Other', raw: {}})).not.toBeNull();
    expect(recipeFor(recipes, {id: 'zz', name: 'Hilltop', raw: {propertyId: 'zz'}})).toBeNull();
    expect(recipeFor(null, {id: 'p1'})).toBeNull();
  });

  it('withRecipe keeps the default as base and fills missing parts from it', () => {
    const stamp = {id: 'p1', word: 'HILLTOP', style: STAMP_STYLES[1]};
    expect(withRecipe(stamp, null)).toBe(stamp);
    const r = withRecipe(stamp, cleanRecipe({...good, shape: 'nope', ink: 'bad', tilt: undefined}));
    expect(r.base).toBe(stamp);
    expect(r.style).toEqual({shape: 'ticket', ink: STAMP_STYLES[1].ink, glow: STAMP_STYLES[1].glow, tilt: STAMP_STYLES[1].tilt});
    const full = withRecipe(stamp, cleanRecipe(good));
    expect(full.style).toEqual({shape: 'shield', ink: '#7F95FF', glow: '#7F95FF', tilt: 4});
    expect(full.title).toBe('Hilltop');
    expect(full.logoUrl).toBe(good.logoUrl);
  });

  it('passportOf joins recipes to holdings; others stay default', () => {
    const recipes = cleanStamps({stamps: [{...good, propertyId: 'h'}]});
    const {stamps} = passportOf({
      verified: true,
      ownedProperties: [owned('a', 'FRACSPACE ABODE-I'), owned('h', 'HILLTOP BY FRACSPACE')],
      recipes,
    });
    expect(stamps[0].base).toBeUndefined();
    expect(stamps[0].style).toBe(STAMP_STYLES[0]);
    expect(stamps[1].style.shape).toBe('shield');
    expect(stamps[1].base.style).toBe(STAMP_STYLES[1]);
    expect(stamps[1].no).toBe('02 / 02');
  });
});

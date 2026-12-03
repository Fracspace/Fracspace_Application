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
    {_id: 'a', name: 'FRACSPACE ABODE-I', AvailableFractions: 2, image: {Image1: 'a.jpg'}},
    {_id: 'm', name: 'Munnar Retreat', AvailableFractions: 4, image: {Image1: 'm.jpg'}},
    {_id: 'v', name: 'Varanasi Ghat House', AvailableFractions: '1'},
    {_id: 's', name: 'Sold Out Villa', AvailableFractions: 0},
    {_id: 'g', name: 'Goa', AvailableFractions: undefined},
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
    expect(stamps[3].style).toBe(STAMP_STYLES[0]);
    expect(stamps[1].style.shape).toBe('ticket');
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

  it('locked slots: not owned, not sold out, enough to finish the row plus one', () => {
    const {locked} = passportOf({verified: true, ownedProperties: [owned('a', 'Abode')], properties: props});
    expect(locked.map(l => l.id)).toEqual(['m', 'v', 'g']);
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

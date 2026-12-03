import {
  clampInt,
  findProperty,
  postcardItems,
  recommendedOf,
  resolveAction,
  stayShortName,
  staysOf,
  titleCase,
  toPropertyCard,
} from '../src/features/home/logic';

const P = [
  {_id: '1', name: 'FRACSPACE ABODE-I', city: 'HYDERABAD', AvailableFractions: '0', FC_Price: '10,00,000'},
  {_id: '2', name: 'Altaira By Fracspace', city: 'Bulathkohupitiya, Sri Lanka', AvailableFractions: '20', FC_Price: '50,00,000'},
  {_id: '3', name: 'THE 10 CIRCLES OF ALTAIRA', city: 'BULATHKOHUPITIYA', AvailableFractions: '6', FC_Price: '5,00,000'},
  {_id: '4', name: 'ALLEPPEY BACKWATER COTTAGES', city: 'ALLEPPEY', AvailableFractions: '1', FC_Price: '', image: {Image1: 'https://x/a.jpg'}},
  {_id: '5', name: 'ALTAIRA – VILLA', city: 'BULATHKOHUPITIYA', AvailableFractions: '4', FC_Price: '18,00,000', slug: 'altaira-villa'},
];

describe('clampInt', () => {
  it('clamps and defaults', () => {
    expect(clampInt(12, 3, 10, 6)).toBe(10);
    expect(clampInt('4', 3, 10, 6)).toBe(4);
    expect(clampInt(undefined, 3, 10, 6)).toBe(6);
    expect(clampInt('abc', 3, 10, 6)).toBe(6);
  });
});

describe('titleCase', () => {
  it('title-cases all-caps names and keeps roman numerals', () => {
    expect(titleCase('FRACSPACE ABODE-I')).toBe('Fracspace Abode-I');
    expect(titleCase('HILLTOP BY FRACSPACE')).toBe('Hilltop by Fracspace');
    expect(titleCase('FRACSPACE AVTARA VIDA-IV')).toBe('Fracspace Avtara Vida-IV');
    expect(titleCase('Altaira By Fracspace')).toBe('Altaira By Fracspace');
  });
});

describe('findProperty', () => {
  it('matches slug field, name, bare name, then prefix', () => {
    expect(findProperty(P, 'altaira')._id).toBe('2');
    expect(findProperty(P, 'altaira-villa')._id).toBe('5');
    expect(findProperty(P, 'fracspace-abode-i')._id).toBe('1');
    expect(findProperty(P, 'mansion')).toBeNull();
    expect(findProperty(null, 'x')).toBeNull();
  });
});

describe('recommendedOf / toPropertyCard', () => {
  it('keeps properties with fracs left, up to the limit', () => {
    expect(recommendedOf(P, 3).map(c => c.id)).toEqual(['2', '3', '4']);
    expect(recommendedOf(P, 99)).toHaveLength(4);
  });

  it('hides the price when the backend has none', () => {
    const c = toPropertyCard(P[3]);
    expect(c).toMatchObject({name: 'Alleppey Backwater Cottages', city: 'Alleppey', meta: '', leftLabel: 'Only 1 frac left!', image: 'https://x/a.jpg'});
    expect(toPropertyCard(P[2]).meta).toBe('₹5 L / frac');
    expect(toPropertyCard(P[1]).city).toBe('Bulathkohupitiya');
  });
});

describe('stays', () => {
  it('shortens names and hides missing prices', () => {
    expect(stayShortName('HILLTOP BY FRACSPACE')).toBe('Hilltop');
    const home = {
      retreats: [
        {slug: 'hilltop', name: 'Hilltop by Fracspace', location: 'Munnar, Kerala', fromPrice: 5999, image: 'https://x/h.jpg'},
        {id: 'd', name: 'Dreamscape', city: 'Hyderabad', image: 'https://x/d.jpg'},
        {id: 'n', name: 'No image'},
      ],
    };
    expect(staysOf(home)).toEqual([
      {id: 'hilltop', name: 'Hilltop by Fracspace', short: 'Hilltop', loc: 'Munnar, Kerala', price: '₹5,999', image: 'https://x/h.jpg'},
      {id: 'd', name: 'Dreamscape', short: 'Dreamscape', loc: 'Hyderabad', price: '', image: 'https://x/d.jpg'},
    ]);
    expect(staysOf(home, 1)).toHaveLength(1);
    expect(staysOf(null)).toEqual([]);
  });
});

describe('postcardItems', () => {
  it('numbers rows and prefers place / tagline', () => {
    const rows = postcardItems([
      {id: 'v', place: 'Varanasi', tagline: 'The calling', title: 'X', author: {name: 'Unnath Reddy', role: 'CEO'}, cover: {uri: 'u'}},
      {id: 's', title: 'Chasing', titleAccent: 'Sri Lanka'},
    ]);
    expect(rows).toEqual([
      {id: 'v', no: '01', name: 'Varanasi', sub: 'The calling', by: 'By Unnath Reddy, CEO', image: 'u'},
      {id: 's', no: '02', name: 'Chasing', sub: 'Sri Lanka', by: '', image: null},
    ]);
  });
});

describe('resolveAction', () => {
  const ctx = {properties: P, postcardIds: ['varanasi']};

  it('maps the allowlisted deep links to routes', () => {
    expect(resolveAction('fracspace://listing', ctx)).toEqual({kind: 'route', name: 'Home', params: {details: P}});
    expect(resolveAction('fracspace://property/altaira', ctx)).toEqual({kind: 'route', name: 'LableProperty', params: undefined});
    expect(resolveAction('fracspace://property/the-10-circles-of-altaira', ctx)).toEqual({
      kind: 'route',
      name: 'Property',
      params: {details: P[2], Id: '3', nav: 'HomePage'},
    });
    expect(resolveAction('fracspace://book/altaira-villa', ctx).params.Id).toBe('5');
    expect(resolveAction('fracspace://stays', ctx)).toEqual({kind: 'route', name: 'SpecialSectionStack', params: {screen: 'Stays', params: undefined, initial: false}});
    expect(resolveAction('fracspace://stays/hilltop', ctx).params).toEqual({screen: 'StayDetail', params: {stayId: 'hilltop'}, initial: false});
    expect(resolveAction('fracspace://wallet', ctx).name).toBe('VerificationOrWallet');
    expect(resolveAction('fracspace://passport', ctx)).toEqual({kind: 'route', name: 'Passport', params: undefined});
    expect(resolveAction('fracspace://postcard/varanasi', ctx)).toEqual({kind: 'route', name: 'Postcard', params: {id: 'varanasi'}});
    expect(resolveAction('fracspace://shop', ctx).params.screen).toBe('IvaShop');
    expect(resolveAction('fracspace://concerts', ctx).name).toBe('ConcertDetails');
  });

  it('opens Fracspace Estate from the mansion slide', () => {
    const estate = {_id: 'e', name: 'FRACSPACE ESTATE', AvailableFractions: '30'};
    expect(resolveAction('fracspace://property/fracspace-estate', {properties: [...P, estate]}).params.Id).toBe('e');
  });

  it('sends unknown properties to the listing', () => {
    expect(resolveAction('fracspace://property/mansion', ctx).name).toBe('Home');
  });

  it('opens only fracspace.com https links', () => {
    expect(resolveAction('https://www.fracspace.com/altaira', ctx)).toEqual({kind: 'url', url: 'https://www.fracspace.com/altaira'});
    expect(resolveAction('https://evil.com/?fracspace.com', ctx)).toEqual({kind: 'home'});
    expect(resolveAction('http://fracspace.com', ctx)).toEqual({kind: 'home'});
  });

  it('opens Home for anything it does not recognise', () => {
    ['fracspace://moon', 'fracspace://postcard/unknown', 'tel:123', '', null].forEach(a =>
      expect(resolveAction(a, ctx)).toEqual({kind: 'home'}),
    );
  });
});

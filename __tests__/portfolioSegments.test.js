import {brandView, holdingsIn, holdingsOf, portfolioOf, segmentsOf, brandCardsOf, earningsOf, paidByProperty, pastLabel} from '../src/features/portfolio/logic';

const seg = (key, properties, earned, ok = true, extra = {}) => ({key, name: key[0].toUpperCase() + key.slice(1), code: key.slice(0, 2).toUpperCase(), properties, holdings: properties, earned, earnedComplete: ok, ...extra});

describe('segmentsOf', () => {
  it('is null when the server sent no cards', () => {
    expect(segmentsOf(undefined)).toBeNull();
    expect(segmentsOf(null)).toBeNull();
  });

  it('drops cards and regions with no property', () => {
    const out = segmentsOf([seg('dreamscape', 0, 0), seg('fracspace', 2, 5000, true, {regions: [seg('domestic', 2, 5000), seg('international', 0, 0)]})]);
    expect(out.map(c => c.key)).toEqual(['fracspace']);
    expect(out[0].regions.map(r => r.key)).toEqual(['domestic']);
  });

  it('hides earned when incomplete or nothing paid', () => {
    const [a, b, c] = segmentsOf([seg('dreamscape', 1, 22000, false), seg('fracspace', 1, 0), seg('other', 1, 157000)]);
    expect(a.earned).toBeNull();
    expect(b.earned).toBeNull();
    expect(c.earned).toBe(157000);
  });

  it('Dreamscape has no regions', () => {
    expect(segmentsOf([seg('dreamscape', 3, 1)])[0].regions).toEqual([]);
  });
});

describe('portfolio with cards', () => {
  const data = {
    properties: [
      {holdingId: 'h1', propertyId: 'p1', segment: 'dreamscape', region: 'domestic', earned: 30000, investedAmount: 1000000, fracsOwned: 1},
      {holdingId: 'h2', propertyId: 'p1', segment: 'dreamscape', region: 'domestic', earned: 10000, investedAmount: 1000000, fracsOwned: 1},
      {holdingId: 'h3', propertyId: 'p2', segment: 'dreamscape', region: 'domestic', earned: null, investedAmount: 500000, fracsOwned: 1},
      {holdingId: 'h4', propertyId: 'p3', segment: 'fracspace', region: 'international', earned: 25000, investedAmount: 2000000, fracsOwned: 2},
    ],
    segments: [seg('dreamscape', 2, 40000, true, {investedAmount: 2500000, fracsOwned: 3}), seg('fracspace', 1, 25000)],
  };
  const owned = [
    {_id: 'h1', status: 'active', propertyDetails: {_id: 'p1', name: 'Banjara Hills'}},
    {_id: 'h2', status: 'active', propertyDetails: {_id: 'p1', name: 'Banjara Hills'}},
    {_id: 'h3', status: 'active', propertyDetails: {_id: 'p2', name: 'OU Colony'}},
    {_id: 'h4', status: 'active', propertyDetails: {_id: 'p3', name: 'Seminyak'}},
  ];
  const p = portfolioOf(data);
  const holdings = holdingsOf(owned, p);

  it('keeps the cards and each holding’s card, region and earned', () => {
    expect(p.segments.map(c => c.key)).toEqual(['dreamscape', 'fracspace']);
    expect(holdings.map(h => [h.segment, h.region, h.earned])).toEqual([
      ['dreamscape', 'domestic', 30000],
      ['dreamscape', 'domestic', 10000],
      ['dreamscape', 'domestic', null],
      ['fracspace', 'international', 25000],
    ]);
  });

  it('finds the holdings behind a card or region', () => {
    expect(holdingsIn(holdings, 'dreamscape').map(h => h.id)).toEqual(['h1', 'h2', 'h3']);
    expect(holdingsIn(holdings, 'fracspace', 'domestic')).toEqual([]);
  });

  it('brand view: card totals, one slice per paying property, largest first', () => {
    const v = brandView(p.segments[0], holdings);
    expect(v).toMatchObject({invested: 2500000, earned: 40000, properties: 2, fracs: 3, sliceTotal: 40000});
    expect(v.holdings).toHaveLength(3); // the same property bought twice is 2 holdings
    expect(v.slices).toEqual([{id: 'p1', group: 'own', name: 'Banjara Hills', amount: 40000, share: 1}]);
  });

  it('brand view falls back to the holdings when the card has no totals', () => {
    const v = brandView(p.segments[1], holdings);
    expect(v).toMatchObject({invested: 2000000, fracs: 2, earned: 25000});
  });

  it('an older server: no cards, holdings without a card', () => {
    const old = portfolioOf({properties: [{holdingId: 'h1', propertyId: 'p1'}]});
    expect(old.segments).toBeNull();
    expect(holdingsOf([owned[0]], old)[0].segment).toBeNull();
  });
});

describe('brandCardsOf', () => {
  const ds = {key: 'dreamscape', properties: 1};
  const fs = {key: 'fracspace', properties: 2};
  it('shows the cards only when both kinds are held', () => {
    expect(brandCardsOf([ds, fs])).toEqual([ds, fs]);
  });
  it('one kind, none, or not sent: the plain list', () => {
    expect(brandCardsOf([fs])).toBeNull();
    expect(brandCardsOf([])).toBeNull();
    expect(brandCardsOf(null)).toBeNull();
  });
});

describe('earnings by property include properties they have left', () => {
  // Shaped like a real investor's answer (31 Dec): 4 held, 1 not paid yet, 3 left, 1 shared row.
  const data = {
    properties: [
      {holdingId: 'h1', propertyId: 'hav', segment: 'fracspace', status: 'active', earned: 422466},
      {holdingId: 'h2', propertyId: 'vida4', segment: 'fracspace', status: 'active', earned: 272484},
      {holdingId: 'h3', propertyId: 'alt', segment: 'fracspace', status: 'active', earned: 0},
      {holdingId: 'h4', propertyId: 'first', segment: 'fracspace', status: 'transferred', earned: 118553},
    ],
    segments: [{key: 'fracspace', name: 'Fracspace', properties: 3, earned: 1100000, earnedComplete: true}],
    earnings: {
      total: 1100000,
      quarters: [
        {label: "Jun-Aug'25", amount: 500000, properties: [
          {propertyId: 'hav', name: 'HAVELOCK', segment: 'fracspace', amount: 200000},
          {propertyId: 'stream', name: 'STREAM', segment: 'fracspace', amount: 174960},
          {propertyId: 'first', name: 'THE FIRST', segment: 'fracspace', amount: 61308},
          {propertyId: null, name: 'Vida-IV, Hilltop and Vida-II', segment: 'fracspace', amount: 63732},
        ]},
        {label: "Sep-Nov'26", amount: 600000, properties: [
          {propertyId: 'hav', name: 'HAVELOCK', segment: 'fracspace', amount: 222466},
          {propertyId: 'vida4', name: 'VIDA-IV', segment: 'fracspace', amount: 272484},
          {propertyId: 'first', name: 'THE FIRST', segment: 'fracspace', amount: 57245},
          {propertyId: 'dh', name: 'DREAMSCAPE HOTELS', segment: 'dreamscape', amount: 47805},
        ]},
      ],
    },
  };
  const p = portfolioOf(data);
  const holdings = [
    {id: 'h1', propertyId: 'hav', name: 'Havelock', segment: 'fracspace'},
    {id: 'h2', propertyId: 'vida4', name: 'Vida-IV', segment: 'fracspace'},
    {id: 'h3', propertyId: 'alt', name: 'Altaira', segment: 'fracspace'},
  ];

  it('adds each property up across quarters, per card', () => {
    const paid = paidByProperty(p.earnings, 'fracspace');
    expect(paid.get('hav').amount).toBe(422466);
    expect(paid.get('first').amount).toBe(118553);
    expect(paid.get('').amount).toBe(63732);
    expect(paid.has('dh')).toBe(false);
  });

  it('groups own / left / shared and adds up to the card total', () => {
    const v = brandView(p.segments[0], holdings, p);
    expect(v.slices.map(x => [x.group, x.id, x.amount, x.tag])).toEqual([
      ['own', 'hav', 422466, undefined],
      ['own', 'vida4', 272484, undefined],
      ['past', 'stream', 174960, 'Left'],
      ['past', 'first', 118553, 'Transferred'],
      ['shared', 'shared', 63732, undefined],
    ]);
    expect(v.sliceTotal).toBe(1052195);
    expect(v.groups).toEqual({own: 694950, past: 293513, shared: 63732});
    expect(v.unpaid).toEqual([{id: 'alt', name: 'Altaira'}]);
    expect(v.slices[4].names).toEqual(['Vida-IV, Hilltop and Vida-II']);
  });

  it('without earnings: the held properties only, as before', () => {
    const v = brandView({key: 'fracspace'}, [{...holdings[0], earned: 5}], null);
    expect(v.slices.map(x => x.group)).toEqual(['own']);
    expect(v.groups).toEqual({own: 5, past: null, shared: null});
  });

  it('labels and odd input', () => {
    expect(pastLabel('transferred')).toBe('Transferred');
    expect(pastLabel('exited')).toBe('Exited');
    expect(pastLabel(undefined)).toBe('Left');
    expect(earningsOf(null)).toBeNull();
    expect(earningsOf({quarters: [{label: 'x', amount: 1, properties: [{amount: null}]}]}).quarters[0].properties).toEqual([]);
  });
});

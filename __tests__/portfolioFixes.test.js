// Portfolio review fixes (31 Dec 2026).
import {earnedTotal, earningsSource, figuresFor, holdingsOf, liveOwned, portfolioOf} from '../src/features/portfolio/logic';

describe('screens read the latest holding, not the route snapshot', () => {
  const snap = {_id: 'h1', exitStatus: null};
  it('takes the refreshed holding by _id', () => {
    const fresh = {_id: 'h1', exitStatus: 'requested'};
    expect(liveOwned(snap, [{_id: 'h0'}, fresh])).toBe(fresh);
  });
  it('keeps the snapshot when the list has no match, no list, or no _id', () => {
    expect(liveOwned(snap, [{_id: 'h9'}])).toBe(snap);
    expect(liveOwned(snap, undefined)).toBe(snap);
    expect(liveOwned({name: 'x'}, [{_id: 'h1'}])).toEqual({name: 'x'});
    expect(liveOwned(null, [])).toBeNull();
  });
});

describe('Earnings card uses the quarterly earnings', () => {
  const data = {
    totals: {currentAmount: 1740807, totalPaid: 1740807, earningsComplete: true},
    history: [{label: "Nov'26", amount: 135878}],
    earnings: {total: 1666834, quarters: [{label: "Sep-Nov'26", fyLabel: 'Q3 FY27', amount: 286289, properties: []}]},
  };
  it('rows and total come from earnings when sent', () => {
    const p = portfolioOf(data);
    expect(earningsSource(p, [])).toEqual([{label: "Sep-Nov'26", value: 286289, fyLabel: 'Q3 FY27'}]);
    expect(earnedTotal(p)).toBe(1666834);
  });
  it('without earnings: history, and the total only when complete', () => {
    const p = portfolioOf({...data, earnings: null});
    expect(earningsSource(p, [])).toEqual(p.history);
    expect(earnedTotal(p)).toBe(1740807);
    const q = portfolioOf({...data, earnings: null, totals: {currentAmount: 1740807, earningsComplete: false}});
    expect(earnedTotal(q)).toBeNull();
  });
  it('no portfolio: the old profile figure', () => {
    expect(earnedTotal(null, '₹5,000')).toBe('₹5,000');
  });
});

describe('one property, an active and a transferred row', () => {
  const p = portfolioOf({
    properties: [
      {holdingId: 'old', propertyId: 'P', status: 'transferred', segment: 'fracspace', earned: 100},
      {holdingId: 'new', propertyId: 'P', status: 'active', segment: 'fracspace', earned: 200},
    ],
  });
  it('a property lookup finds the active row', () => {
    expect(figuresFor(p, {_id: 'unmatched', propertyDetails: {_id: 'P'}}).holdingId).toBe('new');
  });
  it('two active rows still cannot be told apart', () => {
    const q = portfolioOf({properties: [{holdingId: 'a', propertyId: 'P', status: 'active'}, {holdingId: 'b', propertyId: 'P', status: 'active'}]});
    expect(figuresFor(q, {_id: 'x', propertyDetails: {_id: 'P'}})).toBeNull();
  });
  it("an unmatched holding falls back to the property's own group", () => {
    const [h] = holdingsOf([{_id: 'x', status: 'active', propertyDetails: {_id: 'Q', name: 'Q', group: {segment: 'dreamscape', region: 'domestic'}}}], portfolioOf({properties: []}));
    expect(h.segment).toBe('dreamscape');
    expect(h.region).toBe('domestic');
  });
});

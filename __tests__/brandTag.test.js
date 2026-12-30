// Which portfolio a property belongs to (getPropertyDetails `group.segment`):
// the tag on Home's Recommended cards and the listing's brand chips.
jest.mock('../src/features/home', () => {
  const {titleCase, BRANDS, brandOf} = jest.requireActual('../src/features/home/logic');
  return {titleCase, BRANDS, brandOf};
});

import {brandOf, recommendedOf, toPropertyCard} from '../src/features/home/logic';
import {brandChips, listTitle, listingOf, toListingCard} from '../src/features/property/logic';

const prop = (id, segment, extra = {}) => ({_id: id, name: `P ${id}`, AvailableFractions: 3, country: 'India', group: segment ? {segment, region: 'domestic'} : undefined, ...extra});

describe('brandOf', () => {
  it('reads group.segment', () => {
    expect(brandOf(prop('a', 'dreamscape'))).toBe('dreamscape');
    expect(brandOf(prop('b', 'fracspace'))).toBe('fracspace');
    expect(brandOf({group: {segment: 'Dreamscape'}})).toBe('dreamscape');
  });
  it('is null without a known segment (older server, odd values)', () => {
    expect(brandOf(prop('c', null))).toBeNull();
    expect(brandOf({group: {segment: 'other'}})).toBeNull();
    expect(brandOf(null)).toBeNull();
  });
});

describe('cards carry the brand', () => {
  it('Recommended card', () => {
    expect(toPropertyCard(prop('a', 'dreamscape')).brand).toBe('dreamscape');
    expect(toPropertyCard(prop('b')).brand).toBeNull();
    expect(recommendedOf([prop('a', 'fracspace')]).map(c => c.brand)).toEqual(['fracspace']);
  });
  it('listing card', () => {
    expect(toListingCard(prop('a', 'fracspace')).brand).toBe('fracspace');
  });
});

describe('listing brand chips', () => {
  const list = [prop('a', 'dreamscape'), prop('b', 'fracspace'), prop('c', 'fracspace')];
  it('All, Dreamscape, Fracspace with counts when both are there', () => {
    expect(brandChips(list)).toEqual([
      {key: 'all', label: 'All'},
      {key: 'dreamscape', label: 'Dreamscape', count: 1},
      {key: 'fracspace', label: 'Fracspace', count: 2},
    ]);
  });
  it('no chips when only one brand (Global is all Fracspace) or none', () => {
    expect(brandChips([prop('b', 'fracspace')])).toEqual([]);
    expect(brandChips([prop('x')])).toEqual([]);
    expect(brandChips(null)).toEqual([]);
  });
  it('filters the list by brand', () => {
    expect(listingOf(list, {brand: 'dreamscape'}).map(c => c.id)).toEqual(['a']);
    expect(listingOf(list, {brand: 'fracspace'}).map(c => c.id)).toEqual(['b', 'c']);
    expect(listingOf(list).length).toBe(3);
  });
  it('title follows the brand, filters win', () => {
    expect(listTitle('dom', false, 'dreamscape')).toBe('Dreamscape properties');
    expect(listTitle('dom', false, 'fracspace')).toBe('Fracspace properties');
    expect(listTitle('dom', true, 'fracspace')).toBe('Filtered properties');
    expect(listTitle('global', false, null)).toBe('Around the world');
    expect(listTitle('dom', false)).toBe('Across India');
  });
});

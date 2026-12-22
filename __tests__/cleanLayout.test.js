import {clean} from '../src/sdui/cleanLayout';

describe('clean (layout)', () => {
  it('sorts by order and drops hidden, duplicate and malformed sections', () => {
    const out = clean(
      {
        version: 3,
        sections: [
          {id: 'b', type: 'stays', state: 'live', order: 20},
          {id: 'a', type: 'recommended', state: 'coming_soon', order: 10, props: {limit: 6}},
          {id: 'h', type: 'press', state: 'hidden', order: 5},
          {id: 'a', type: 'outro', state: 'live', order: 1},
          {id: 'x', type: 'press', state: 'paused', order: 2},
          {type: 'press', state: 'live', order: 3},
          null,
        ],
      },
      'home',
    );
    expect(out.version).toBe(3);
    expect(out.sections.map(s => s.id)).toEqual(['a', 'b']);
    expect(out.sections[0]).toEqual({id: 'a', type: 'recommended', state: 'coming_soon', order: 10, props: {limit: 6}});
    expect(out.sections[1].props).toEqual({});
  });

  it('survives a missing or broken response', () => {
    expect(clean(undefined, 'home').sections).toEqual([]);
    expect(clean({sections: 'nope'}, 'home').sections).toEqual([]);
  });

  it('keeps unknown types (the renderer skips them)', () => {
    expect(clean({sections: [{id: 'n', type: 'brand_new', state: 'live', order: 1}]}, 'home').sections).toHaveLength(1);
  });
});

describe('clean (layout) list name', () => {
  it('reads `items`, the name the backend publishes under (21 Dec doc)', () => {
    const out = clean({version: 2, items: [{id: 'profile.about', type: 'about', state: 'live', order: 1}]}, 'profile');
    expect(out).toEqual({screen: 'profile', version: 2, sections: [{id: 'profile.about', type: 'about', state: 'live', order: 1, props: {}}]});
  });
  it('still reads `sections` (bundled defaults)', () => {
    expect(clean({sections: [{id: 'a', type: 'press', state: 'live', order: 1}]}, 'home').sections).toHaveLength(1);
  });
});

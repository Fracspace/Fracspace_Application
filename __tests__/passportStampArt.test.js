// StampArt fallbacks: a stamp image or a logo that fails to load gives way to
// the property's default stamp; every shape draws.
import React from 'react';
import {Image} from 'react-native';
import {act, create} from 'react-test-renderer';

jest.mock('@features/portfolio', () => jest.requireActual('../src/features/portfolio/logic'));
jest.mock('@ui', () => ({fonts: {extrabold: 'PlusJakartaSans-ExtraBold', serif: 'InstrumentSerif-Regular'}}));
jest.mock('react-native-svg', () => {
  const names = ['Svg', 'Circle', 'Defs', 'Ellipse', 'G', 'Mask', 'Path', 'Polygon', 'Rect', 'Text', 'TextPath'];
  const m = {__esModule: true, default: 'Svg'};
  names.forEach(n => (m[n] = n));
  return m;
});

const {StampArt} = require('../src/features/passport/components/StampArt');
const {STAMP_SHAPES, STAMP_STYLES, cleanRecipe, withRecipe} = require('../src/features/passport/logic');

const base = {id: 'p1', word: 'HILLTOP', label: 'Hilltop', city: 'Coorg', style: STAMP_STYLES[1]};
const stampWith = extra => withRecipe(base, cleanRecipe({propertyId: 'p1', shape: 'shield', ink: '#F08A7A', title: 'Hilltop', ...extra}));
const texts = tree =>
  tree.root
    .findAll(n => typeof n.props.children === 'string')
    .map(n => n.props.children)
    .join('|');

test('a stamp image is shown instead of the drawing, and falls back when it fails', () => {
  let tree;
  act(() => {
    tree = create(<StampArt stamp={stampWith({imageUrl: 'https://x.com/s.png'})} />);
  });
  const img = tree.root.findByType(Image);
  expect(img.props.source).toEqual({uri: 'https://x.com/s.png'});
  act(() => img.props.onError());
  expect(tree.root.findAllByType(Image)).toHaveLength(0);
  expect(texts(tree)).toContain('CO-OWNER'); // the default ticket, no month
});

test('a logo is drawn in the ink; when it fails, the default stamp returns', () => {
  let tree;
  act(() => {
    tree = create(<StampArt stamp={stampWith({logoUrl: 'https://x.com/logo.png'})} />);
  });
  const logo = tree.root.findByType(Image);
  expect(logo.props.style).toEqual(expect.arrayContaining([expect.objectContaining({tintColor: '#F08A7A'})]));
  act(() => logo.props.onError());
  expect(tree.root.findAllByType(Image)).toHaveLength(0);
});

// The board's ribbon, triangle and dome have no room for a place line.
const NO_PLACE = ['ribbon', 'triangle', 'dome'];

test.each(STAMP_SHAPES)('draws %s with the recipe title, place and month', shape => {
  let tree;
  act(() => {
    tree = create(<StampArt stamp={{...stampWith({shape, title: 'Altaira', subtitle: 'Sri Lanka'}), month: 'MAR · 2025'}} />);
  });
  const t = texts(tree);
  expect(t).toMatch(/ALTAIRA/);
  if (!NO_PLACE.includes(shape)) {
    expect(t).toMatch(/SRI LANKA/);
  }
  expect(t).toMatch(shape === 'ring' ? /MAR 2025/ : /MAR · 2025/);
});

test('a wordmark logo takes the wide slot and replaces the title', () => {
  let tree;
  act(() => {
    tree = create(<StampArt stamp={stampWith({shape: 'notched-ticket', logoUrl: 'https://x.com/w.png', logoKind: 'wordmark', subtitle: 'Colombo · Sri Lanka'})} />);
  });
  expect(texts(tree)).not.toContain('HILLTOP');
  expect(texts(tree)).toContain('COLOMBO · SRI LANKA');
  const logo = tree.root.findByType(Image);
  expect(logo.props.style[1].width).toBeCloseTo(66 * 0.92);
});

test('logoTint false keeps the logo in its own colours', () => {
  let tree;
  act(() => {
    tree = create(<StampArt stamp={stampWith({logoUrl: 'https://x.com/logo.png', logoTint: false})} />);
  });
  const style = tree.root.findByType(Image).props.style;
  expect(style.filter(Boolean).some(x => x.tintColor)).toBe(false);
});

test('without a recipe the default stamp is unchanged', () => {
  let tree;
  act(() => {
    tree = create(<StampArt stamp={base} />);
  });
  expect(texts(tree)).toContain('HILLTOP');
  expect(texts(tree)).toContain('CO-OWNER');
});

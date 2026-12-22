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
  expect(texts(tree)).toContain('CO-OWNER'); // the default ticket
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

test.each(STAMP_SHAPES)('draws %s with the recipe title', shape => {
  let tree;
  act(() => {
    tree = create(<StampArt stamp={stampWith({shape, title: 'Altaira', subtitle: 'Sri Lanka'})} />);
  });
  const t = texts(tree);
  expect(t).toMatch(/ALTAIRA|Altaira/);
  expect(t).toMatch(/SRI LANKA/);
});

test('without a recipe the default stamp is unchanged', () => {
  let tree;
  act(() => {
    tree = create(<StampArt stamp={base} />);
  });
  expect(texts(tree)).toContain('HILLTOP');
  expect(texts(tree)).toContain('CO-OWNER');
});

// Fonts and text styles. Weights are separate font files (already bundled from
// Screen/assets/fonts), so pick a family instead of setting fontWeight.
import {colors} from './colors';

export const fonts = {
  regular: 'PlusJakartaSans-Regular', // 400
  medium: 'PlusJakartaSans-Medium', // 500
  semibold: 'PlusJakartaSans-SemiBold', // 600
  bold: 'PlusJakartaSans-Bold', // 700
  extrabold: 'PlusJakartaSans-ExtraBold', // 800
  serif: 'InstrumentSerif-Regular',
  serifItalic: 'InstrumentSerif-Italic',
};

/** CSS em letter-spacing → RN px. */
export const ls = (em, fontSize) => em * fontSize;

const t = (fontFamily, fontSize, extra) => ({fontFamily, fontSize, color: colors.text, ...extra});

// Variants for <Text variant="…">. CSS class from the boards in comments.
export const type = {
  display: t(fonts.extrabold, 32, {lineHeight: 36, letterSpacing: ls(-0.02, 32), color: colors.textStrong}),
  h1: t(fonts.extrabold, 25, {lineHeight: 29, letterSpacing: ls(-0.02, 25), color: colors.textStrong}), // .h1
  h2: t(fonts.bold, 20, {letterSpacing: ls(-0.01, 20), color: colors.textStrong}), // .h2
  h3: t(fonts.bold, 17, {color: colors.textStrong}), // sheet titles
  title: t(fonts.bold, 15, {color: colors.textStrong}), // header title, row titles
  body: t(fonts.regular, 14, {lineHeight: 21}),
  bodyStrong: t(fonts.bold, 14),
  small: t(fonts.regular, 12.5, {lineHeight: 18, color: colors.textMuted}),
  caption: t(fonts.regular, 11.5, {color: colors.muted}), // .muted sub-lines
  label: t(fonts.semibold, 10.5, {letterSpacing: ls(0.08, 10.5), color: colors.label, textTransform: 'uppercase'}), // .tlabel
  kicker: t(fonts.extrabold, 10.5, {letterSpacing: ls(0.14, 10.5), color: colors.label, textTransform: 'uppercase'}),
  button: t(fonts.bold, 14, {color: colors.onInk}), // .cta
  serif: t(fonts.serif, 30, {lineHeight: 34, color: colors.textStrong}),
  serifItalic: t(fonts.serifItalic, 30, {lineHeight: 34, color: colors.textStrong}),
};

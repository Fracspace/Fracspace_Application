import {colors, glassGradient} from './colors';
import {fonts, ls, type} from './typography';

export {colors, glassGradient, fonts, ls, type};

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  gutter: 20, // screen side padding (.sec 20px)
  section: 34, // gap above a section (.sec 34px)
  tabBarClearance: 150, // bottom padding so content clears the floating tab bar
};

export const radii = {
  xs: 6,
  sm: 12,
  md: 18, // .mtab, .sbtn, fields
  lg: 24, // .card
  xl: 30, // bottom sheet top corners
  pill: 999,
};

export const shadows = {
  card: {shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: {width: 0, height: 10}, elevation: 8},
  nav: {shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 20, shadowOffset: {width: 0, height: 18}, elevation: 20},
  cta: {shadowColor: '#FFFFFF', shadowOpacity: 0.18, shadowRadius: 15, shadowOffset: {width: 0, height: 10}, elevation: 0},
  sheet: {shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 25, shadowOffset: {width: 0, height: -20}, elevation: 24},
};

/** Durations (ms) used with E.spring / E.out from @ui/motion. */
export const durations = {
  fast: 200,
  press: 400, // :active scale transitions
  base: 450,
  slow: 600, // entrances
};

export const theme = {colors, fonts, type, spacing, radii, shadows, durations};

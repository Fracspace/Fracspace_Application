// Variant B colours, taken from the "B ·" boards of the Fracspace Co-own Flow
// design (WalletV3B, HomeV3B, ProfileV2B …). Use these names, never raw hex,
// so a palette change is one edit here.

export const colors = {
  // Grounds
  bg: '#111113', // .app background
  bgDeep: '#0B0B0D', // behind sheets / page edge
  bgRaised: '#18181B', // inset fields, nested cards

  // Glass surface: linear-gradient(180deg, #2B2B30 0%, #1E1E22 55%, #19191C 100%)
  glassTop: '#2B2B30',
  glassMid: '#1E1E22',
  glassBottom: '#19191C',

  // Text
  white: '#FFFFFF',
  text: '#EDEDED', // body text
  textStrong: '#FFFFFF', // headings
  textSoft: '#DEDEDE', // paragraphs on cards
  textMuted: '#C6C6C6', // chips, secondary rows
  label: '#A2A2A2', // .tlabel (uppercase labels)
  navText: '#B6B6B6', // tab bar labels
  muted: '#A9A39A', // .muted (warm grey)

  // Ink = the light "primary" fill (.cta, .sbtn, .chip.on) and the text on it
  ink: '#F5F5F7',
  onInk: '#111113',

  // Accents
  periwinkle: '#9FB4FF',
  periwinkleSoft: '#C3CBF2',
  gold: '#F1DDBA',
  goldLight: '#FFF7EA',
  goldDeep: '#F2B85C',
  terracotta: '#C0613E', // centre tab word
  positive: '#7ED6A5', // .pos
  positiveBright: '#6EE7A0',
  negative: '#FF9A8E',

  // Lines
  border: 'rgba(255,255,255,0.11)', // card border
  borderSoft: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.16)', // ghost button
  hairline: 'rgba(255,255,255,0.06)',
  insetHighlight: 'rgba(255,255,255,0.09)', // inset 0 1px 0 on glass

  // Overlays
  scrim: 'rgba(0,0,0,0.6)',
  navGlass: 'rgba(30,30,34,0.78)', // floating tab bar over blur
  pillGlass: 'rgba(17,17,19,0.55)', // pills on photos

  whiteA: a => `rgba(255,255,255,${a})`,
  blackA: a => `rgba(0,0,0,${a})`,
  bgA: a => `rgba(17,17,19,${a})`,
};

/** Gradient props for react-native-linear-gradient's glass surface. */
export const glassGradient = {
  colors: [colors.glassTop, colors.glassMid, colors.glassBottom],
  locations: [0, 0.55, 1],
};

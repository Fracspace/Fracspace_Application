// The design system. Import from '@ui' only:
//   import {Text, GlassCard, Button, colors, spacing} from '@ui';
// Nothing in src/ui may import from features, services or legacy code.

export * from './theme';
export * from './motion';

export {Text} from './primitives/Text';
export {GlassCard} from './primitives/GlassCard';
export {Button} from './primitives/Button';
export {IconButton} from './primitives/IconButton';
export {Pill} from './primitives/Pill';
export {Screen} from './primitives/Screen';

export {Header, BackIcon} from './patterns/Header';
export {SectionHeader} from './patterns/SectionHeader';
export {Sheet, InlineSheet} from './patterns/Sheet';
export {BottomSheetModalProvider as SheetProvider} from '@gorhom/bottom-sheet';

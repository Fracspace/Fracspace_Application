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
export {Switch} from './primitives/Switch';
export {Icon} from './icons';

export {Header, BackIcon} from './patterns/Header';
export {SectionHeader} from './patterns/SectionHeader';
export {Sheet, InlineSheet} from './patterns/Sheet';
export {SegmentedTabs} from './patterns/SegmentedTabs';
export {Skeleton, Bone} from './patterns/Skeleton';
export {Accordion} from './patterns/Accordion';
export {RowGroup, Row} from './patterns/RowGroup';
export {ToastProvider, useToast} from './patterns/Toast';
export {OtpSheet, maskDestination} from './patterns/OtpSheet';
export {ConfirmDialog} from './patterns/ConfirmDialog';
export {OverlayProvider, useOverlay} from './patterns/Overlay';
export {BottomSheetModalProvider as SheetProvider} from '@gorhom/bottom-sheet';

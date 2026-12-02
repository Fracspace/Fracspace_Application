import {trackEvent} from '@legacy/index';

export {trackEvent, trackScreen} from '@legacy/index';

// Events from the layout & announcements spec (section 6).
export const trackSectionView = (screen, section) =>
  trackEvent('section_view', {screen, section_id: section.id, section_type: section.type, position: section.position});
export const trackSectionTap = (screen, section, target) =>
  trackEvent('section_tap', {screen, section_id: section.id, section_type: section.type, target});
export const trackSectionError = (screen, section, message) =>
  trackEvent('section_error', {screen, section_id: section.id, section_type: section.type, message: String(message).slice(0, 100)});

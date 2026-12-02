// Home section registry: layout `type` → component. Every type the backend
// may send for screen=home is listed here (spec: "Home section types").
// Replace each placeholder with the real section as it's built.
import {registerSections} from '@sdui';
import {PlaceholderSection} from './PlaceholderSection';

registerSections('home', {
  announcements: PlaceholderSection,
  recommended: PlaceholderSection,
  flagship: PlaceholderSection,
  stays: PlaceholderSection,
  experience: PlaceholderSection,
  postcards: PlaceholderSection,
  stories: PlaceholderSection,
  press: PlaceholderSection,
  outro: PlaceholderSection,
});

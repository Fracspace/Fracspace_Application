// Home section registry: layout `type` → component. Every type the backend
// may send for screen=home (spec: "Home section types") is listed here.
import {registerSections} from '@sdui';
import {AnnouncementsSection} from './AnnouncementsSection';
import {RecommendedSection} from './RecommendedSection';
import {FlagshipSection} from './FlagshipSection';
import {StaysSection} from './StaysSection';
import {ExperienceSection} from './ExperienceSection';
import {PostcardsSection} from './PostcardsSection';
import {StoriesSection} from './StoriesSection';
import {PressSection} from './PressSection';
import {OutroSection} from './OutroSection';

registerSections('home', {
  announcements: AnnouncementsSection,
  recommended: RecommendedSection,
  flagship: FlagshipSection,
  stays: StaysSection,
  experience: ExperienceSection,
  postcards: PostcardsSection,
  stories: StoriesSection,
  press: PressSection,
  outro: OutroSection,
});

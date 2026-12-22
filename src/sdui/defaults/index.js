// Bundled layouts: used on first launch, offline, or if /app/layout fails.
// Keep them in step with what the backend serves by default.
import home from './home.json';
import announcements from './announcements.json';
import profile from './profile.json';

export const DEFAULT_LAYOUTS = {
  home,
  profile,
};

/** Bundled Home carousel slides: used until GET /app/announcements answers. */
export const DEFAULT_ANNOUNCEMENTS = announcements;

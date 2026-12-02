// Section type → component, per screen. Features register their sections
// (see src/features/home/sections/index.js); the renderer looks them up.
// A type the app doesn't know is skipped, so the backend can add new types
// without breaking older app versions.
//
// A section component receives:
//   props      the section's `props` from the layout (already an object)
//   state      'live' | 'coming_soon'  (draw the teaser for coming_soon)
//   section    {id, type, order, position}
//   onTap(target)  call when the user taps something (analytics)

const registry = {};

export function registerSections(screen, map) {
  registry[screen] = {...registry[screen], ...map};
}

export const getSection = (screen, type) => registry[screen]?.[type] ?? null;

// Pure: turns a /app/layout response into what the renderer draws.
const STATES = ['live', 'coming_soon', 'hidden'];

/**
 * The section list in a layout response: `items`, the name the backend
 * publishes under (21 Dec 2026 doc: data = {version, items, refreshAfterSec,
 * serverTime}), or `sections` (the original spec and the bundled defaults).
 * Anything else → null.
 */
export function sectionList(raw) {
  if (Array.isArray(raw?.items)) {
    return raw.items;
  }
  return Array.isArray(raw?.sections) ? raw.sections : null;
}

/**
 * Keep only well-formed sections, sorted by order. Unknown types are kept
 * here (the renderer skips them) so the analytics can still see them.
 */
export function clean(raw, screen) {
  const list = sectionList(raw) || [];
  const seen = new Set();
  const sections = list
    .filter(s => s && typeof s.id === 'string' && typeof s.type === 'string' && STATES.includes(s.state))
    .filter(s => s.state !== 'hidden')
    .filter(s => (seen.has(s.id) ? false : seen.add(s.id)))
    .map(s => ({
      id: s.id,
      type: s.type,
      state: s.state,
      order: Number.isFinite(s.order) ? s.order : 9999,
      props: s.props && typeof s.props === 'object' ? s.props : {},
    }))
    .sort((a, b) => a.order - b.order);
  return {screen, version: raw?.version ?? 0, sections};
}

// Pure: turns a /app/layout response into what the renderer draws.
const STATES = ['live', 'coming_soon', 'hidden'];

/**
 * Keep only well-formed sections, sorted by order. Unknown types are kept
 * here (the renderer skips them) so the analytics can still see them.
 */
export function clean(raw, screen) {
  const list = Array.isArray(raw?.sections) ? raw.sections : [];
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

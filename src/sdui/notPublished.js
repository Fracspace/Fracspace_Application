// Pure: the backend's "nothing published yet" answer (404, code not_published)
// means "use the bundled default", not an error.
export const isNotPublished = e => e?.status === 404 && e?.code === 'not_published';

// The stamps store: saved copy first, live answer on top, failures keep what
// we have, and nothing at all → every stamp is the default.
jest.mock('@sdui', () => jest.requireActual('../src/sdui/contentStore'));
jest.mock('@features/portfolio', () => jest.requireActual('../src/features/portfolio/logic'));
jest.mock('@services/net', () => ({onReconnect: () => {}}));
jest.mock('@services/http/client', () => ({request: jest.fn()}));
jest.mock('@services/storage', () => ({readJSON: jest.fn(), writeJSON: jest.fn(), remove: jest.fn()}));

const flush = () => new Promise(r => setImmediate(r));
const recipe = (propertyId, extra) => ({propertyId, active: true, order: 1, shape: 'oval', ink: '#6FD1B5', tilt: 3, title: 'Hilltop', subtitle: null, logoUrl: null, imageUrl: null, ...extra});

function load() {
  // Everything from one module registry, so the store sees these mocks and one React.
  let mod, React, renderer, http, storage;
  jest.isolateModules(() => {
    http = require('@services/http/client');
    storage = require('@services/storage');
    mod = require('../src/features/passport/stores');
    React = require('react');
    renderer = require('react-test-renderer');
  });
  return {React, renderer, store: mod.stampsStore, request: http.request, storage};
}

/** Starts the store the way a screen does (subscribe), then lets the reads settle. */
async function start({store, React, renderer}) {
  const {act, create} = renderer;
  function Probe() {
    store.useContent();
    return null;
  }
  let tree;
  await act(async () => {
    tree = create(React.createElement(Probe));
    for (let i = 0; i < 6; i++) {
      await flush();
    }
  });
  return {unmount: () => act(() => tree.unmount())};
}

beforeEach(() => {
  jest.resetModules();
});

test('bundled default until anything arrives: no recipes', () => {
  const {store} = load();
  expect(store.get()).toEqual({updatedAt: null, recipes: {}});
});

test('a live answer replaces it and is saved under appStamps:v1', async () => {
  const env = load();
  const {store, request, storage} = env;
  storage.readJSON.mockResolvedValue(null);
  const live = {updatedAt: '2026-12-21T10:00:00Z', stamps: [recipe('p1')]};
  request.mockResolvedValue(live);
  const tree = await start(env);
  expect(request).toHaveBeenCalledWith('GET', '/app/stamps', expect.any(Object));
  expect(store.get().recipes.p1.shape).toBe('oval');
  expect(storage.writeJSON).toHaveBeenCalledWith('appStamps:v1', expect.objectContaining({data: live}));
  tree.unmount();
});

test('the saved copy is used when the fetch fails', async () => {
  const env = load();
  const {store, request, storage} = env;
  storage.readJSON.mockResolvedValue({data: {updatedAt: 'u1', stamps: [recipe('p9', {title: 'Saved'})]}, fetchedAt: 1});
  request.mockRejectedValue(Object.assign(new Error('offline'), {status: 0}));
  const tree = await start(env);
  expect(store.get().recipes.p9.title).toBe('Saved');
  tree.unmount();
});

test('no saved copy and a failed fetch: every stamp stays default', async () => {
  const env = load();
  const {store, request, storage} = env;
  storage.readJSON.mockResolvedValue(null);
  request.mockRejectedValue(Object.assign(new Error('500'), {status: 500}));
  const tree = await start(env);
  expect(store.get()).toEqual({updatedAt: null, recipes: {}});
  tree.unmount();
});

test('an unusable answer keeps the current copy', async () => {
  const env = load();
  const {store, request, storage} = env;
  storage.readJSON.mockResolvedValue({data: {updatedAt: 'u1', stamps: [recipe('p1')]}, fetchedAt: 1});
  request.mockResolvedValue({oops: true});
  const tree = await start(env);
  expect(store.get().recipes.p1).toBeTruthy();
  expect(storage.writeJSON).not.toHaveBeenCalled();
  tree.unmount();
});

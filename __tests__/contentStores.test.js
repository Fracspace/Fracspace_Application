// Stores for backend-published Home content: layout, announcements, stories
// and press. The endpoints answer `404 not_published` on apitest today
// (4 Dec 2026), so these use sample payloads that follow the contract (the
// `data` part of the {success, message, code, data} envelope).
jest.mock('../src/services/http/client', () => ({request: jest.fn()}));
jest.mock('../src/services/storage', () => ({
  readJSON: jest.fn(() => Promise.resolve(null)),
  writeJSON: jest.fn(() => Promise.resolve()),
  remove: jest.fn(() => Promise.resolve()),
}));

import {request} from '../src/services/http/client';
import {remove, writeJSON} from '../src/services/storage';
import {clean} from '../src/sdui/cleanLayout';
import {cleanAnnouncements} from '../src/sdui/cleanAnnouncements';
import {getLayout, refresh as refreshLayout} from '../src/sdui/layoutStore';
import {createContentStore} from '../src/sdui/contentStore';
import bundledHome from '../src/sdui/defaults/home.json';
import bundledSlides from '../src/sdui/defaults/announcements.json';

const notPublished = () => Object.assign(new Error('Nothing published for home yet'), {status: 404, code: 'not_published'});

const LAYOUT = {
  screen: 'home',
  version: 7,
  variant: null,
  serverTime: '2026-12-04T05:00:00.000Z',
  refreshAfterSec: 300,
  nextChangeAt: null,
  sections: [
    {id: 'home.stays', type: 'stays', state: 'live', order: 30, props: {limit: 3}},
    {id: 'home.flagship', type: 'flagship', state: 'live', order: 10, props: {propertySlug: 'altaira', kicker: 'Flagship · Sri Lanka'}},
    {id: 'home.stories', type: 'stories', state: 'coming_soon', order: 20, props: {}},
    {id: 'home.old', type: 'experience', state: 'hidden', order: 5, props: {}},
    {id: 'home.future', type: 'some_new_type', state: 'live', order: 40},
  ],
};

describe('a published /app/layout parses', () => {
  test('sections in order, hidden dropped, unknown kept for the renderer to skip', () => {
    const l = clean(LAYOUT, 'home');
    expect(l.version).toBe(7);
    expect(l.sections.map(s => [s.id, s.state])).toEqual([
      ['home.flagship', 'live'],
      ['home.stories', 'coming_soon'],
      ['home.stays', 'live'],
      ['home.future', 'live'],
    ]);
    expect(l.sections[0].props.propertySlug).toBe('altaira');
    expect(l.sections[3].props).toEqual({});
  });
});

describe('a published /app/announcements parses', () => {
  test('the bundled slides sent back by the server, plus a badge', () => {
    const live = {...bundledSlides, version: 4, serverTime: '2026-12-04T05:00:00.000Z', refreshAfterSec: 300, nextChangeAt: null};
    live.slides = live.slides.map((s, i) => (i === 0 ? {...s, badge: {value: '25%', label: 'OFF', ring: 'CO-OWNER PERK ✦ EXCLUSIVE RATES ✦'}} : s));
    const out = cleanAnnouncements(live);
    expect(out.slides).toHaveLength(cleanAnnouncements(bundledSlides).slides.length);
    expect(out.slides[0].badge).toMatchObject({value: '25%', label: 'OFF'});
  });
});

describe('layoutStore', () => {
  beforeEach(() => jest.clearAllMocks());
  test('a live layout replaces the bundled one; not_published goes back to it', async () => {
    request.mockResolvedValueOnce(LAYOUT);
    await refreshLayout('home');
    expect(getLayout('home').version).toBe(7);
    expect(writeJSON).toHaveBeenCalled();

    request.mockRejectedValueOnce(notPublished());
    await refreshLayout('home');
    expect(getLayout('home')).toEqual(clean(bundledHome, 'home'));
    expect(remove).toHaveBeenCalledWith('appLayout:v1:home');
  });
  test('any other failure keeps the current layout', async () => {
    request.mockResolvedValueOnce(LAYOUT);
    await refreshLayout('home');
    request.mockRejectedValueOnce(Object.assign(new Error('timeout'), {status: 0}));
    await refreshLayout('home');
    expect(getLayout('home').version).toBe(7);
  });
});

describe('createContentStore', () => {
  const fallback = [{name: 'Bundled'}];
  const make = () =>
    createContentStore({
      path: '/app/press',
      key: 'k',
      clean: d => (Array.isArray(d) ? d.map(x => ({name: x.name})) : null),
      fallback,
    });
  beforeEach(() => jest.clearAllMocks());

  test('starts with the bundled list', () => {
    expect(make().get()).toBe(fallback);
  });
  test('live list, then not_published back to bundled', async () => {
    const s = make();
    request.mockResolvedValueOnce([{name: 'Forbes India'}]);
    await s.refresh();
    expect(s.get()).toEqual([{name: 'Forbes India'}]);
    expect(request).toHaveBeenCalledWith('GET', '/app/press', {timeout: 5000});
    request.mockRejectedValueOnce(notPublished());
    await s.refresh();
    expect(s.get()).toBe(fallback);
    expect(remove).toHaveBeenCalledWith('k');
  });
  test('an unusable response or a failure keeps what we have', async () => {
    const s = make();
    request.mockResolvedValueOnce([{name: 'A'}]);
    await s.refresh();
    request.mockResolvedValueOnce({unexpected: true});
    await s.refresh();
    request.mockRejectedValueOnce(Object.assign(new Error('500'), {status: 500}));
    await s.refresh();
    expect(s.get()).toEqual([{name: 'A'}]);
  });
  test('an empty published list is kept (the section hides)', async () => {
    const s = make();
    request.mockResolvedValueOnce([]);
    await s.refresh();
    expect(s.get()).toEqual([]);
  });
});

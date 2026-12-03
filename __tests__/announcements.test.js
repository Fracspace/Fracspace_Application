import {cleanAnnouncements, cleanMedia, cleanSlide, slideSeconds} from '../src/sdui/cleanAnnouncements';
import bundled from '../src/sdui/defaults/announcements.json';

const IMG = 'https://cdn.fracspace.com/a.webp';
const base = {id: 's1', order: 1, title: 'Hello', media: {type: 'image', url: IMG}};

describe('cleanMedia', () => {
  it('keeps known media types', () => {
    expect(cleanMedia({type: 'image', url: IMG, focalPoint: {x: 2, y: 0.3}})).toEqual({
      type: 'image',
      url: IMG,
      fallbackImage: null,
      focalPoint: {x: 1, y: 0.3},
    });
    expect(cleanMedia({type: 'lottie', url: IMG, fallbackImage: IMG}).loop).toBe(true);
    expect(cleanMedia({type: 'video', url: IMG, poster: IMG, loop: false})).toMatchObject({type: 'video', loop: false, poster: IMG});
    expect(cleanMedia({type: 'scene', name: 'passport'})).toEqual({type: 'scene', name: 'passport', fallbackImage: null});
  });

  it('falls back to fallbackImage for unknown types and scenes, else null', () => {
    expect(cleanMedia({type: 'hologram', fallbackImage: IMG})).toMatchObject({type: 'image', url: IMG});
    expect(cleanMedia({type: 'scene', name: 'volcano', fallbackImage: IMG})).toMatchObject({type: 'image', url: IMG});
    expect(cleanMedia({type: 'scene', name: 'volcano'})).toBeNull();
    expect(cleanMedia({type: 'image', url: 'ftp://x'})).toBeNull();
    expect(cleanMedia(undefined)).toBeNull();
  });
});

describe('cleanSlide', () => {
  it('applies defaults for unknown enums and trims text to the limits', () => {
    const s = cleanSlide({...base, motion: 'spin', tone: 'neon', accent: 'pink', subtitle: 'x'.repeat(120), kicker: ' K '});
    expect(s).toMatchObject({motion: 'fade-up', tone: 'dark', accent: 'periwinkle', kicker: 'K', durationSec: null, cta: null});
    expect(s.subtitle.length).toBe(90);
  });

  it('needs an id, a title and something to draw', () => {
    expect(cleanSlide({...base, title: '  '})).toBeNull();
    expect(cleanSlide({...base, id: 3})).toBeNull();
    expect(cleanSlide({...base, media: {type: 'gif'}})).toBeNull();
  });

  it('keeps a CTA only with both label and action, and clamps duration', () => {
    expect(cleanSlide({...base, cta: {label: 'Go'}}).cta).toBeNull();
    expect(cleanSlide({...base, cta: {label: 'Go', action: 'fracspace://wallet'}}).cta).toEqual({label: 'Go', action: 'fracspace://wallet'});
    expect(cleanSlide({...base, durationSec: 30}).durationSec).toBe(12);
    expect(cleanSlide({...base, durationSec: 30, media: {type: 'video', url: IMG, poster: IMG}}).durationSec).toBe(15);
    expect(cleanSlide({...base, durationSec: 1}).durationSec).toBe(4);
  });
});

describe('cleanAnnouncements', () => {
  it('sorts, drops duplicates and bad slides', () => {
    const out = cleanAnnouncements({
      version: 7,
      slides: [{...base, id: 'b', order: 20}, {...base, id: 'a', order: 10}, {...base, id: 'a', order: 1}, null, {id: 'x'}],
    });
    expect(out.version).toBe(7);
    expect(out.slides.map(s => s.id)).toEqual(['a', 'b']);
  });

  it('treats a missing list as empty (hides the carousel)', () => {
    expect(cleanAnnouncements({}).slides).toEqual([]);
  });

  it('accepts the bundled launch slides', () => {
    const out = cleanAnnouncements(bundled);
    expect(out.slides.map(s => s.id)).toEqual(['ann_mansion_2026', 'ann_passport_2026', 'ann_stays_25off']);
    expect(out.slides[2].badge).toEqual({value: '25%', label: 'OFF', ring: expect.any(String)});
  });
});

describe('slideSeconds', () => {
  it("uses the slide's own duration, else the section's autoAdvanceSec (4–10, default 6)", () => {
    expect(slideSeconds({durationSec: 9}, 5)).toBe(9);
    expect(slideSeconds({durationSec: null}, 5)).toBe(5);
    expect(slideSeconds({durationSec: null}, 40)).toBe(10);
    expect(slideSeconds({durationSec: null})).toBe(6);
  });
});

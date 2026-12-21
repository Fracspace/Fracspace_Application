// Home popup (GET /app/popups?screen=home, backend doc of 21 Dec 2026,
// section 2): parsing, the action allowlist, dates against serverTime, and
// which popup shows (frequency, maxShows, version reset). Live apitest
// answered `popups: []` on 21 Dec 2026, so these are contract-shaped samples.
import {
  canShow,
  cardWidth,
  cleanPopup,
  cleanPopups,
  datesOk,
  isAllowedAction,
  pickPopup,
  recordShow,
  refetchDelay,
  seenKeyFor,
} from '../src/features/home/popupLogic';
import {_reset, getLaunchState, noteLinkOpen, setLaunchBlock} from '../src/services/launch';

const IMG = 'https://cdn.fracspace.com/popups/estate.jpg';
const MP4 = 'https://cdn.fracspace.com/popups/estate.mp4';
const BASE = {
  id: 'estate-launch',
  version: 1,
  priority: 10,
  startAt: '2026-12-20T00:00:00.000Z',
  endAt: '2026-12-31T00:00:00.000Z',
  frequency: 'once',
  maxShows: null,
  audience: 'all',
  platforms: ['android', 'ios'],
  minAppVersion: '2.4.0',
  kicker: 'New launch',
  title: 'Fracspace Estate is open',
  body: 'Co-own a private mansion in Goa from ₹25 L a frac.',
  media: {type: 'image', url: IMG, aspect: '4:5'},
  imageOnly: false,
  cta: {label: 'View property', action: 'fracspace://property/fracspace-estate'},
  secondaryCta: {label: 'Later'},
  dismissible: true,
};
const RESPONSE = {screen: 'home', version: 3, nextChangeAt: null, popups: [BASE], refreshAfterSec: 300, serverTime: '2026-12-21T09:25:22.770Z'};
const NOW = Date.parse('2026-12-21T09:25:22.770Z');

describe('the live answer', () => {
  test('the empty list on apitest (21 Dec 2026) means no popup', () => {
    const live = {screen: 'home', version: 0, nextChangeAt: null, popups: [], refreshAfterSec: 300, serverTime: '2026-12-21T09:25:22.770Z'};
    const c = cleanPopups(live);
    expect(c.popups).toEqual([]);
    expect(pickPopup(c.popups, {serverNow: NOW, deviceNow: NOW})).toBeNull();
  });
  test('unusable responses', () => {
    expect(cleanPopups(null)).toBeNull();
    expect(cleanPopups({screen: 'home'})).toBeNull();
  });
});

describe('cleanPopup', () => {
  test('keeps the contract fields', () => {
    expect(cleanPopup(BASE)).toMatchObject({
      id: 'estate-launch',
      version: 1,
      key: 'estate-launch@1',
      frequency: 'once',
      maxShows: null,
      kicker: 'New launch',
      title: 'Fracspace Estate is open',
      media: {type: 'image', url: IMG, poster: null, aspect: '4:5', ratio: 0.8},
      cta: {label: 'View property', action: 'fracspace://property/fracspace-estate'},
      secondaryCta: {label: 'Later', action: null},
      dismissible: true,
    });
  });
  test('text is optional and cut to the limits', () => {
    const p = cleanPopup({...BASE, kicker: 'K'.repeat(30), title: 'T'.repeat(50), body: null});
    expect(p.kicker).toHaveLength(20);
    expect(p.kicker.endsWith('…')).toBe(true);
    expect(p.title).toHaveLength(40);
    expect(p.body).toBe('');
  });
  test('imageOnly draws no text, and needs an image', () => {
    const p = cleanPopup({...BASE, imageOnly: true});
    expect([p.kicker, p.title, p.body]).toEqual(['', '', '']);
    expect(cleanPopup({...BASE, imageOnly: true, media: null})).toBeNull();
  });
  test('a popup with nothing to draw is dropped', () => {
    expect(cleanPopup({...BASE, media: null, title: '', body: ''})).toBeNull();
    expect(cleanPopup({...BASE, media: null, kicker: '', body: ''}).title).toBe('Fracspace Estate is open');
  });
  test('media: https only, video needs its poster, unknown aspect → 4:5', () => {
    expect(cleanPopup({...BASE, media: {type: 'image', url: 'http://x/a.jpg'}, title: ''}).media).toBeNull();
    expect(cleanPopup({...BASE, media: {type: 'video', url: MP4}}).media).toBeNull();
    expect(cleanPopup({...BASE, media: {type: 'video', url: MP4, poster: IMG, aspect: '16:9'}}).media).toEqual({type: 'video', url: MP4, poster: IMG, aspect: '16:9', ratio: 16 / 9});
    expect(cleanPopup({...BASE, media: {type: 'image', url: IMG, aspect: '3:2'}}).media.aspect).toBe('4:5');
    expect(cleanPopup({...BASE, media: {type: 'lottie', url: IMG}}).media).toBeNull();
  });
  test('frequency and maxShows', () => {
    expect(cleanPopup({...BASE, frequency: 'hourly'}).frequency).toBe('once');
    expect(cleanPopup({...BASE, frequency: 'daily', maxShows: 3}).maxShows).toBe(3);
    expect(cleanPopup({...BASE, maxShows: 500}).maxShows).toBe(100);
    expect(cleanPopup({...BASE, maxShows: 0}).maxShows).toBe(1);
  });
  test('the same id + version twice is kept once', () => {
    expect(cleanPopups({...RESPONSE, popups: [BASE, {...BASE, title: 'Copy'}, {...BASE, version: 2}]}).popups.map(p => p.key)).toEqual(['estate-launch@1', 'estate-launch@2']);
  });
});

describe('actions (the announcement allowlist)', () => {
  test.each([
    'fracspace://property/fracspace-estate',
    'fracspace://book/altaira',
    'fracspace://listing',
    'fracspace://stays',
    'fracspace://stays/hilltop',
    'fracspace://passport',
    'fracspace://wallet',
    'fracspace://postcard/varanasi',
    'fracspace://shop',
    'fracspace://concerts',
    'https://fracspace.com/offers',
    'https://www.fracspace.com/offers?x=1',
  ])('allowed: %s', a => expect(isAllowedAction(a)).toBe(true));
  test.each([
    'https://evil.com/fracspace.com',
    'https://fracspace.com.evil.com/',
    'http://fracspace.com/offers',
    'fracspace://property',
    'fracspace://settings',
    ['javascript', 'alert(1)'].join(':'),
    '',
    null,
  ])('ignored: %s', a => expect(isAllowedAction(a)).toBe(false));
  test('a cta outside the allowlist is dropped; a secondary keeps its label and just closes', () => {
    const p = cleanPopup({...BASE, cta: {label: 'Go', action: 'https://evil.com'}, secondaryCta: {label: 'Later', action: 'fracspace://nope'}});
    expect(p.cta).toBeNull();
    expect(p.secondaryCta).toEqual({label: 'Later', action: null});
  });
  test('a cta needs both label and action', () => {
    expect(cleanPopup({...BASE, cta: {label: '', action: 'fracspace://listing'}}).cta).toBeNull();
    expect(cleanPopup({...BASE, cta: {label: 'Go'}}).cta).toBeNull();
  });
});

describe('dismissible', () => {
  test('false keeps only the buttons', () => {
    expect(cleanPopup({...BASE, dismissible: false}).dismissible).toBe(false);
  });
  test('missing means dismissible', () => {
    const {dismissible, ...rest} = BASE;
    expect(dismissible).toBe(true);
    expect(cleanPopup(rest).dismissible).toBe(true);
  });
  test('false with no usable button stays dismissible (never a trap)', () => {
    expect(cleanPopup({...BASE, dismissible: false, cta: {label: 'Go', action: 'https://evil.com'}, secondaryCta: null}).dismissible).toBe(true);
  });
});

describe('dates against serverTime', () => {
  const p = cleanPopup(BASE);
  test('inside the window', () => {
    expect(datesOk(p, NOW)).toBe(true);
    expect(datesOk(p, Date.parse(BASE.startAt))).toBe(true);
  });
  test('before start or at/after end (a cached copy can be stale)', () => {
    expect(datesOk(p, Date.parse('2026-12-19T23:59:59Z'))).toBe(false);
    expect(datesOk(p, Date.parse(BASE.endAt))).toBe(false);
  });
  test('no dates = always', () => {
    expect(datesOk(cleanPopup({...BASE, startAt: null, endAt: undefined}), 0)).toBe(true);
  });
  test('pickPopup uses the server clock, not the phone', () => {
    const late = Date.parse('2027-01-02T00:00:00Z');
    expect(pickPopup([p], {serverNow: late, deviceNow: NOW})).toBeNull();
    expect(pickPopup([p], {serverNow: NOW, deviceNow: late})).toBe(p);
  });
});

describe('frequency, maxShows and version', () => {
  const day1 = new Date(2026, 11, 21, 10).getTime();
  const day1Later = new Date(2026, 11, 21, 22).getTime();
  const day2 = new Date(2026, 11, 22, 8).getTime();

  test('once: shown one time only', () => {
    const p = cleanPopup(BASE);
    expect(canShow(p, null, day1)).toBe(true);
    const seen = recordShow({}, p, day1);
    expect(canShow(p, seen[p.key], day2)).toBe(false);
  });
  test('a new version shows again; a typo fix (same version) does not', () => {
    const v1 = cleanPopup(BASE);
    const seen = recordShow({}, v1, day1);
    const typo = cleanPopup({...BASE, title: 'Fracspace Estate is now open'});
    const v2 = cleanPopup({...BASE, version: 2});
    expect(pickPopup([typo], {seen, serverNow: NOW, deviceNow: day2})).toBeNull();
    expect(pickPopup([v2], {seen, serverNow: NOW, deviceNow: day2})).toBe(v2);
  });
  test('daily: once a day', () => {
    const p = cleanPopup({...BASE, frequency: 'daily'});
    const seen = recordShow({}, p, day1);
    expect(canShow(p, seen[p.key], day1Later)).toBe(false);
    expect(canShow(p, seen[p.key], day2)).toBe(true);
  });
  test('daily with maxShows stops after the cap', () => {
    const p = cleanPopup({...BASE, frequency: 'daily', maxShows: 2});
    let seen = recordShow({}, p, day1);
    seen = recordShow(seen, p, day2);
    expect(seen[p.key].shows).toBe(2);
    expect(canShow(p, seen[p.key], new Date(2026, 11, 23).getTime())).toBe(false);
  });
  test('everyLaunch: each launch, until maxShows', () => {
    const p = cleanPopup({...BASE, frequency: 'everyLaunch', maxShows: 3});
    let seen = {};
    for (let i = 0; i < 3; i++) {
      expect(canShow(p, seen[p.key], day1)).toBe(true);
      seen = recordShow(seen, p, day1);
    }
    expect(canShow(p, seen[p.key], day1)).toBe(false);
    expect(canShow(cleanPopup({...BASE, frequency: 'everyLaunch'}), {shows: 99, lastShownAt: day1}, day1)).toBe(true);
  });
  test('the first popup this user may still see wins, in the server order', () => {
    const a = cleanPopup({...BASE, id: 'a'});
    const b = cleanPopup({...BASE, id: 'b'});
    expect(pickPopup([a, b], {seen: {}, serverNow: NOW, deviceNow: day1})).toBe(a);
    expect(pickPopup([a, b], {seen: recordShow({}, a, day1), serverNow: NOW, deviceNow: day2})).toBe(b);
  });
  test('the seen map stays small', () => {
    let seen = {};
    for (let i = 0; i < 60; i++) {
      seen = recordShow(seen, cleanPopup({...BASE, id: `p${i}`}), day1 + i);
    }
    expect(Object.keys(seen)).toHaveLength(50);
    expect(seen['p0@1']).toBeUndefined();
    expect(seen['p59@1']).toBeDefined();
  });
  test('seen state is per user', () => {
    expect(seenKeyFor('A@x.com')).toBe('homePopupsSeen:v1:a@x.com');
    expect(seenKeyFor('')).toBe('homePopupsSeen:v1:guest');
    expect(seenKeyFor(undefined)).toBe('homePopupsSeen:v1:guest');
  });
});

describe('refetch and layout', () => {
  test('nextChangeAt within 6 h schedules one more look', () => {
    expect(refetchDelay({nextChangeAt: '2026-12-21T10:00:00.000Z', serverTime: '2026-12-21T09:00:00.000Z'})).toBe(3600 * 1000 + 1000);
    expect(refetchDelay({nextChangeAt: null, serverTime: '2026-12-21T09:00:00.000Z'})).toBeNull();
    expect(refetchDelay({nextChangeAt: '2026-12-25T00:00:00.000Z', serverTime: '2026-12-21T09:00:00.000Z'})).toBeNull();
  });
  test('the card keeps a 4:5 image within 55% of the screen height', () => {
    expect(cardWidth({screenW: 390, screenH: 844, ratio: 0.8})).toBe(340);
    expect(cardWidth({screenW: 390, screenH: 640, ratio: 0.8})).toBe(281);
    expect(cardWidth({screenW: 390, screenH: 844})).toBe(340);
  });
});

describe('launch state (App.js)', () => {
  beforeEach(_reset);
  test('the splash blocks until App clears it', () => {
    expect(getLaunchState().blocks).toEqual(['splash']);
    setLaunchBlock('splash', false);
    setLaunchBlock('update', true);
    expect(getLaunchState().blocks).toEqual(['update']);
    setLaunchBlock('update', false);
    expect(getLaunchState().blocks).toEqual([]);
  });
  test('a link or push launch is remembered (first source wins)', () => {
    noteLinkOpen('notification');
    noteLinkOpen('onDeepLink');
    expect(getLaunchState().linked).toBe('notification');
  });
});

import {allowedUrl, announcementOf, bodyPlan, connectRows, profileSections, titleOf} from '../src/features/profile/layout';
import {clean} from '../src/sdui/cleanLayout';
import profileDefault from '../src/sdui/defaults/profile.json';

const FALLBACK = clean(profileDefault, 'profile');
const types = list => list.map(s => s.type);
const layout = items => clean({version: 4, items}, 'profile');

describe('profile layout: sections', () => {
  it('bundled order is compStays, referral, account, connect, about', () => {
    expect(types(profileSections(undefined, FALLBACK))).toEqual(['compStays', 'referral', 'account', 'connect', 'about']);
  });

  it('follows the server order, skips unknown types, hidden and duplicate types', () => {
    const out = profileSections(
      layout([
        {id: 'profile.about', type: 'about', state: 'live', order: 5},
        {id: 'profile.account', type: 'account', state: 'coming_soon', order: 10},
        {id: 'profile.wallet', type: 'walletThing', state: 'live', order: 15},
        {id: 'profile.referral', type: 'referral', state: 'hidden', order: 20},
        {id: 'profile.about2', type: 'about', state: 'live', order: 25},
        {id: 'profile.connect', type: 'connect', state: 'live', order: 30},
      ]),
      FALLBACK,
    );
    expect(out.map(s => [s.id, s.state])).toEqual([
      ['profile.about', 'live'],
      ['profile.account', 'coming_soon'],
      ['profile.connect', 'live'],
    ]);
  });

  it('falls back to the bundled order for an empty, unusable or missing layout', () => {
    expect(types(profileSections(layout([]), FALLBACK))).toEqual(types(FALLBACK.sections));
    expect(types(profileSections(layout([{id: 'x', type: 'mystery', state: 'live', order: 1}]), FALLBACK))).toEqual(types(FALLBACK.sections));
    expect(types(profileSections(clean({items: 'nope'}, 'profile'), FALLBACK))).toEqual(types(FALLBACK.sections));
    expect(types(profileSections(null, FALLBACK))).toEqual(types(FALLBACK.sections));
  });

  it('keeps announcements only when image and title are usable; several are allowed', () => {
    const ok = {image: 'https://cdn.fracspace.com/a.jpg', title: 'New stays open'};
    const out = profileSections(
      layout([
        {id: 'profile.a1', type: 'announcement', state: 'live', order: 1, props: ok},
        {id: 'profile.a2', type: 'announcement', state: 'live', order: 2, props: {...ok, image: 'http://x/a.jpg'}},
        {id: 'profile.a3', type: 'announcement', state: 'live', order: 3, props: {...ok, title: ''}},
        {id: 'profile.a4', type: 'announcement', state: 'live', order: 4, props: {...ok, title: 'Second'}},
      ]),
      FALLBACK,
    );
    expect(out.map(s => s.id)).toEqual(['profile.a1', 'profile.a4']);
  });
});

describe('profile layout: props', () => {
  it('title overrides within their limit, else built-in', () => {
    expect(titleOf({title: '  Your  stays '})).toBe('Your stays');
    expect(titleOf({title: 'x'.repeat(33)})).toBeNull();
    expect(titleOf({title: 'x'.repeat(40)}, 40)).toBe('x'.repeat(40));
    expect(titleOf({title: 7})).toBeNull();
    expect(titleOf(undefined)).toBeNull();
  });

  it('url allowlist: https on the listed hosts only', () => {
    ['https://fracspace.com/x', 'https://www.fracspace.com', 'https://www.instagram.com/fracspace', 'https://whatsapp.com/channel/1', 'https://wa.me/919', 'https://play.google.com/store/apps/details?id=com.fracspace', 'https://apps.apple.com/in/app/x'].forEach(u =>
      expect(allowedUrl(u)).toBe(u),
    );
    ['http://fracspace.com', 'https://evil.com', 'ftp://fracspace.com/x', 'https://fracspace.com.evil.com/x', 'https://evilfracspace.com', 'https://user@evil.com', 'https://google.com', '', null].forEach(u =>
      expect(allowedUrl(u)).toBeNull(),
    );
  });

  it('connect items: order given, each kind once, chat without url, bad urls dropped', () => {
    expect(
      connectRows({
        items: [
          {kind: 'rate', label: 'Rate us'},
          {kind: 'chat', url: 'https://fracspace.com/chat'},
          {kind: 'fax'},
          {kind: 'instagram', url: 'https://evil.com'},
          {kind: 'rate', label: 'Again'},
          {kind: 'whatsapp', url: 'https://wa.me/919880626111'},
          null,
        ],
      }),
    ).toEqual([
      {kind: 'rate', label: 'Rate us', url: null},
      {kind: 'chat', label: null, url: null},
      {kind: 'instagram', label: null, url: null},
      {kind: 'whatsapp', label: null, url: 'https://wa.me/919880626111'},
    ]);
  });

  it('connect without usable items → built-in rows (null)', () => {
    expect(connectRows({})).toBeNull();
    expect(connectRows({items: []})).toBeNull();
    expect(connectRows({items: [{kind: 'fax'}]})).toBeNull();
    expect(connectRows({items: 'chat'})).toBeNull();
  });

  it('announcement props', () => {
    const base = {image: 'https://cdn.fracspace.com/a.jpg', title: 'Hello'};
    expect(announcementOf({...base, text: 'Body', cta: {label: 'Open', action: 'fracspace://stays'}})).toEqual({
      image: base.image,
      title: 'Hello',
      text: 'Body',
      cta: {label: 'Open', action: 'fracspace://stays'},
    });
    expect(announcementOf({...base, text: 'x'.repeat(141), cta: {label: 'Open'}})).toEqual({image: base.image, title: 'Hello', text: null, cta: null});
    expect(announcementOf({...base, title: 'x'.repeat(41)})).toBeNull();
    expect(announcementOf({title: 'Hello'})).toBeNull();
  });
});

describe('profile layout: body plan', () => {
  const S = (type, state = 'live') => ({id: `profile.${type}`, type, state});

  it('bundled order: List a Property under the invite card, cards close together', () => {
    const plan = bodyPlan(FALLBACK.sections, {compStays: true, referral: true});
    expect(plan.map(p => [p.key, p.gap])).toEqual([
      ['profile.compStays', 'first'],
      ['profile.referral', 'tight'],
      ['listProperty', 'tight'],
      ['profile.account', 'gap'],
      ['profile.connect', 'gap'],
      ['profile.about', 'gap'],
    ]);
  });

  it('leaves out compStays / referral when the user has none, List a Property keeps its slot', () => {
    const plan = bodyPlan(FALLBACK.sections, {compStays: false, referral: false});
    expect(plan.map(p => [p.key, p.gap])).toEqual([
      ['listProperty', 'first'],
      ['profile.account', 'gap'],
      ['profile.connect', 'gap'],
      ['profile.about', 'gap'],
    ]);
  });

  it('no referral in the layout → List a Property ends the body; coming-soon cards are spaced like lists', () => {
    const plan = bodyPlan([S('announcement'), S('compStays', 'coming_soon'), S('about')], {compStays: true});
    expect(plan.map(p => [p.key, p.gap])).toEqual([
      ['profile.announcement', 'first'],
      ['profile.compStays', 'gap'],
      ['profile.about', 'gap'],
      ['listProperty', 'gap'],
    ]);
  });
});

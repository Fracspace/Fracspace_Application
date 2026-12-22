import {ROW_KINDS, allowedUrl, announcementOf, bodyPlan, isPublished, profileSections, rowsFor, rowsOf, titleOf} from '../src/features/profile/layout';
import {clean} from '../src/sdui/cleanLayout';
import profileDefault from '../src/sdui/defaults/profile.json';

const FALLBACK = clean(profileDefault, 'profile');
const types = list => list.map(s => s.type);
const layout = (items, version = 4) => clean({version, items}, 'profile');

describe('profile layout: sections', () => {
  it('bundled order is compStays, referral, listProperty, account, connect, about', () => {
    expect(types(profileSections(undefined, FALLBACK))).toEqual(['compStays', 'referral', 'listProperty', 'account', 'connect', 'about']);
    expect(isPublished(FALLBACK)).toBe(false);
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

  it('bundled order only until something is published (version 0 / missing layout)', () => {
    expect(types(profileSections(null, FALLBACK))).toEqual(types(FALLBACK.sections));
    expect(types(profileSections(layout([{id: 'profile.about', type: 'about', state: 'live', order: 1}], 0), FALLBACK))).toEqual(types(FALLBACK.sections));
  });

  it('a published layout is the whole body: no built-in extras, even when nothing in it is usable', () => {
    expect(types(profileSections(layout([{id: 'profile.about', type: 'about', state: 'live', order: 1}]), FALLBACK))).toEqual(['about']);
    expect(profileSections(layout([]), FALLBACK)).toEqual([]);
    expect(profileSections(layout([{id: 'x', type: 'mystery', state: 'live', order: 1}]), FALLBACK)).toEqual([]);
  });

  it('a row section whose items leave no rows is hidden; coming_soon keeps its teaser', () => {
    const out = profileSections(
      layout([
        {id: 'profile.account', type: 'account', state: 'live', order: 1, props: {items: []}},
        {id: 'profile.connect', type: 'connect', state: 'live', order: 2, props: {items: [{kind: 'fax'}]}},
        {id: 'profile.about', type: 'about', state: 'coming_soon', order: 3, props: {items: []}},
        {id: 'profile.listProperty', type: 'listProperty', state: 'live', order: 4},
      ]),
      FALLBACK,
    );
    expect(out.map(s => s.id)).toEqual(['profile.about', 'profile.listProperty']);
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

  it('rows: exactly the listed kinds, in order, each once, unknown skipped', () => {
    expect(
      rowsOf('account', {
        items: [
          {kind: 'saved', label: 'Saved'},
          {kind: 'documents', label: 'Documents'},
          {kind: 'wallet', label: 'Wallet'},
          {kind: 'saved', label: 'Again'},
          null,
          'purchases',
        ],
      }),
    ).toEqual([
      {kind: 'saved', label: 'Saved', url: null},
      {kind: 'documents', label: 'Documents', url: null},
    ]);
  });

  it('rows: missing items → built-in rows; empty or nothing usable → none', () => {
    expect(rowsOf('account', {})).toBeNull();
    expect(rowsOf('about', {items: 'policies'})).toBeNull();
    expect(rowsFor('account', {}).map(r => r.kind)).toEqual(ROW_KINDS.account);
    expect(rowsFor('about', undefined).map(r => r.kind)).toEqual(['policies', 'privacyData', 'aboutFracspace']);
    expect(rowsOf('connect', {items: []})).toEqual([]);
    expect(rowsOf('connect', {items: [{kind: 'fax'}]})).toEqual([]);
    expect(rowsOf('compStays', {items: [{kind: 'x'}]})).toBeNull();
  });

  it('rows: backend label wins; empty or over 40 characters → built-in (null)', () => {
    const r = rowsOf('about', {items: [{kind: 'policies', label: '  Our   policies '}, {kind: 'privacyData', label: 'x'.repeat(41)}, {kind: 'aboutFracspace', label: ''}]});
    expect(r.map(x => x.label)).toEqual(['Our policies', null, null]);
  });

  it('connect urls: allowlist only, never on chat; account/about rows take no url', () => {
    expect(
      rowsOf('connect', {
        items: [
          {kind: 'chat', url: 'https://fracspace.com/chat'},
          {kind: 'instagram', url: 'https://evil.com'},
          {kind: 'whatsapp', url: 'https://wa.me/919880626111'},
        ],
      }).map(x => x.url),
    ).toEqual([null, null, 'https://wa.me/919880626111']);
    expect(rowsOf('account', {items: [{kind: 'saved', url: 'https://fracspace.com'}]})[0].url).toBeNull();
  });

  it('the live apitest layout (version 6) draws all its rows with its labels', () => {
    const account = {items: [{kind: 'documents', label: 'Documents'}, {kind: 'purchases', label: 'Purchase History'}, {kind: 'siteVisits', label: 'Site Visits'}, {kind: 'saved', label: 'Saved'}, {kind: 'notifications', label: 'Notifications'}]};
    const connect = {
      items: [
        {kind: 'chat', label: 'Chat with us'},
        {kind: 'instagram', label: 'Follow us on Instagram', url: 'https://www.instagram.com/fracspace?igsh=MXhtdWZpeDV5MWI3eA=='},
        {kind: 'whatsapp', label: 'Join our WhatsApp Channel', url: 'https://whatsapp.com/channel/0029VaoLalvGzzKMazD5eC0r'},
        {kind: 'rate', label: 'Rate our app'},
      ],
    };
    expect(rowsFor('account', account).map(r => r.label)).toEqual(['Documents', 'Purchase History', 'Site Visits', 'Saved', 'Notifications']);
    expect(rowsFor('connect', connect).map(r => [r.kind, r.label, !!r.url])).toEqual([
      ['chat', 'Chat with us', false],
      ['instagram', 'Follow us on Instagram', true],
      ['whatsapp', 'Join our WhatsApp Channel', true],
      ['rate', 'Rate our app', false],
    ]);
    expect(rowsFor('about', {}).length).toBe(3);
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

  it('bundled order: cards close together, lists spaced', () => {
    const plan = bodyPlan(FALLBACK.sections, {compStays: true, referral: true});
    expect(plan.map(p => [p.key, p.gap])).toEqual([
      ['profile.compStays', 'first'],
      ['profile.referral', 'tight'],
      ['profile.listProperty', 'tight'],
      ['profile.account', 'gap'],
      ['profile.connect', 'gap'],
      ['profile.about', 'gap'],
    ]);
  });

  it('leaves out sections with nothing for this user', () => {
    const plan = bodyPlan(FALLBACK.sections, {compStays: false, referral: false, account: false});
    expect(plan.map(p => [p.key, p.gap])).toEqual([
      ['profile.listProperty', 'first'],
      ['profile.connect', 'gap'],
      ['profile.about', 'gap'],
    ]);
  });

  it('no extras: only what the layout lists; coming-soon cards spaced like lists', () => {
    const plan = bodyPlan([S('announcement'), S('compStays', 'coming_soon'), S('about')], {compStays: true});
    expect(plan.map(p => [p.key, p.gap])).toEqual([
      ['profile.announcement', 'first'],
      ['profile.compStays', 'gap'],
      ['profile.about', 'gap'],
    ]);
  });
});

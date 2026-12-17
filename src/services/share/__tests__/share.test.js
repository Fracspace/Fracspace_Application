/* eslint-env jest */
import {Share} from 'react-native';
import appsFlyer from 'react-native-appsflyer';
import {_reset, clip, linkParams, longLink, previewImage, publicImage, shareLink, shareMessage, shareUrl, shortLink, withPreview} from '..';

jest.mock('react-native-appsflyer', () => ({
  setAppInviteOneLinkID: jest.fn(),
  generateInviteLink: jest.fn(),
}));

beforeEach(() => {
  _reset();
  jest.clearAllMocks();
  jest.spyOn(Share, 'share').mockResolvedValue({action: 'sharedAction'});
});

describe('linkParams', () => {
  it('puts routing first, then the preview, and drops empty values', () => {
    expect(
      linkParams({
        route: 'property',
        id: 42,
        params: {af_sub1: 'CODE', af_sub2: 42, deep_link_sub2: '', x: null},
        title: '  Altaira   Villa ',
        description: 'Goa',
        image: 'https://cdn.example.com/a.jpg',
      }),
    ).toEqual({
      deep_link_value: 'property',
      deep_link_sub1: '42',
      af_sub1: 'CODE',
      af_sub2: '42',
      af_og_title: 'Altaira Villa',
      af_og_description: 'Goa',
      af_og_image: 'https://wsrv.nl/?url=https%3A%2F%2Fcdn.example.com%2Fa.jpg&w=1200&h=630&fit=cover&output=jpg&q=75',
    });
  });

  it('leaves out images crawlers cannot fetch', () => {
    expect(linkParams({route: 'x', image: 'http://cdn/a.jpg'}).af_og_image).toBeUndefined();
    expect(linkParams({route: 'x', image: 12}).af_og_image).toBeUndefined();
    expect(linkParams({route: 'x', image: {uri: 'https://cdn/a.jpg'}}).af_og_image).toBe('https://wsrv.nl/?url=https%3A%2F%2Fcdn%2Fa.jpg&w=1200&h=630&fit=cover&output=jpg&q=75');
  });
});

it('clip cuts long text on a word', () => {
  expect(clip('short', 10)).toBe('short');
  const out = clip('A lovely three bedroom villa by the sea in North Goa', 30);
  expect(out.length).toBeLessThanOrEqual(30);
  expect(out).toBe('A lovely three bedroom villa…');
});

it('publicImage accepts https only', () => {
  expect(publicImage('https://a/b.png')).toBe('https://a/b.png');
  expect(publicImage('file:///a.png')).toBeNull();
  expect(publicImage(undefined)).toBeNull();
});

it('longLink encodes every param on the OVdL template', () => {
  expect(longLink({deep_link_value: 'stay_detail', af_og_title: 'Sea & Sky'})).toBe(
    'https://fracspace.onelink.me/OVdL?deep_link_value=stay_detail&af_og_title=Sea%20%26%20Sky',
  );
});

describe('withPreview', () => {
  it('adds the preview to a OneLink, keeping params it already has', () => {
    expect(withPreview('https://fracspace.onelink.me/OVdL/abc?code=X', {title: 'Join', image: 'https://wsrv.nl/?url=x'})).toBe(
      'https://fracspace.onelink.me/OVdL/abc?code=X&af_og_title=Join&af_og_image=https%3A%2F%2Fwsrv.nl%2F%3Furl%3Dx',
    );
    expect(withPreview('https://fracspace.onelink.me/OVdL?af_og_title=Old', {title: 'New'})).toBe(
      'https://fracspace.onelink.me/OVdL?af_og_title=Old',
    );
  });

  it('leaves other links alone', () => {
    expect(withPreview('https://fracspace.com/signup?code=X', {title: 'Join'})).toBe('https://fracspace.com/signup?code=X');
  });
});

it('shareMessage puts the link last on its own line', () => {
  expect(shareMessage('Look at this', 'https://l')).toBe('Look at this\n\nhttps://l');
  expect(shareMessage('', 'https://l')).toBe('https://l');
});

describe('shortLink', () => {
  it('returns the short link and reuses it', async () => {
    appsFlyer.generateInviteLink.mockImplementation((o, ok) => ok('https://fracspace.onelink.me/OVdL/s1'));
    const p = {deep_link_value: 'property', deep_link_sub1: '1'};
    await expect(shortLink(p)).resolves.toBe('https://fracspace.onelink.me/OVdL/s1');
    await expect(shortLink(p)).resolves.toBe('https://fracspace.onelink.me/OVdL/s1');
    expect(appsFlyer.generateInviteLink).toHaveBeenCalledTimes(1);
    expect(appsFlyer.setAppInviteOneLinkID).toHaveBeenCalledWith('OVdL', expect.any(Function));
    expect(appsFlyer.generateInviteLink.mock.calls[0][0]).toEqual({channel: 'app_share', campaign: 'property', userParams: p});
  });

  it('gives null on error', async () => {
    appsFlyer.generateInviteLink.mockImplementation((o, ok, fail) => fail('nope'));
    await expect(shortLink({deep_link_value: 'x'})).resolves.toBeNull();
  });

  it('gives null when AppsFlyer never answers', async () => {
    jest.useFakeTimers();
    appsFlyer.generateInviteLink.mockImplementation(() => {});
    const p = shortLink({deep_link_value: 'x'}, {timeoutMs: 3000});
    jest.advanceTimersByTime(3000);
    await expect(p).resolves.toBeNull();
    jest.useRealTimers();
  });
});

describe('shareLink', () => {
  it('shares the short link under the message', async () => {
    appsFlyer.generateInviteLink.mockImplementation((o, ok) => ok('https://fracspace.onelink.me/OVdL/s2'));
    const res = await shareLink({route: 'stay_detail', id: 'sea-view', title: 'Sea View', message: 'Check out Sea View'});
    expect(Share.share).toHaveBeenCalledWith({message: 'Check out Sea View\n\nhttps://fracspace.onelink.me/OVdL/s2'});
    expect(res).toEqual({shared: true, url: 'https://fracspace.onelink.me/OVdL/s2'});
  });

  it('falls back to the long link', async () => {
    appsFlyer.generateInviteLink.mockImplementation((o, ok, fail) => fail('offline'));
    const res = await shareLink({route: 'concert_section', id: 'c1', title: 'Religious India'});
    expect(res.url).toBe('https://fracspace.onelink.me/OVdL?deep_link_value=concert_section&deep_link_sub1=c1&af_og_title=Religious%20India');
  });

  it('reports a dismissed sheet', async () => {
    appsFlyer.generateInviteLink.mockImplementation((o, ok) => ok('https://fracspace.onelink.me/OVdL/s3'));
    Share.share.mockResolvedValue({action: 'dismissedAction'});
    await expect(shareLink({route: 'property', id: 1})).resolves.toMatchObject({shared: false});
  });

  it('ignores a second tap while the first is still open', async () => {
    let answer;
    appsFlyer.generateInviteLink.mockImplementation((o, ok) => {
      answer = ok;
    });
    const first = shareLink({route: 'property', id: 1});
    await expect(shareLink({route: 'property', id: 1})).resolves.toEqual({shared: false, url: null});
    answer('https://fracspace.onelink.me/OVdL/s4');
    await first;
    expect(Share.share).toHaveBeenCalledTimes(1);
  });
});

it('shareUrl adds the preview to a ready-made OneLink', async () => {
  await shareUrl('https://fracspace.onelink.me/OVdL/r?code=AB', {message: 'Join me', title: 'Fracspace'});
  expect(Share.share).toHaveBeenCalledWith({message: 'Join me\n\nhttps://fracspace.onelink.me/OVdL/r?code=AB&af_og_title=Fracspace'});
});

describe('previewImage', () => {
  it('resizes through wsrv, encoding the photo URL (spaces too)', () => {
    expect(previewImage('https://cdn/Fracspace Estate/5e.jpeg')).toBe('https://wsrv.nl/?url=https%3A%2F%2Fcdn%2FFracspace%2520Estate%2F5e.jpeg&w=1200&h=630&fit=cover&output=jpg&q=75');
  });
  it('leaves an already-resized URL and bad input alone', () => {
    expect(previewImage('https://wsrv.nl/?url=x')).toBe('https://wsrv.nl/?url=x');
    expect(previewImage('http://cdn/a.jpg')).toBeNull();
    expect(previewImage(null)).toBeNull();
  });
});

/* eslint-env jest */
import {concertShare, propertyShare, stayShare} from '../kinds';
import {linkParams} from '../links';
import {referralShareText} from '@features/profile/logic';

const RAW = {
  _id: 'p1',
  name: 'altaira villa',
  Location: 'Assagao, Goa',
  city: 'goa, india',
  Type: '3 BHK',
  P_Type: 'villa',
  image: {Image1: 'https://cdn.example.com/1.jpg', Image2: 'https://cdn.example.com/2.jpg'},
};

describe('propertyShare', () => {
  it('builds the referral link with ids that survive an install', () => {
    const s = propertyShare(RAW, 'ABC');
    expect(s).toMatchObject({
      route: 'property',
      id: 'p1',
      params: {af_sub1: 'ABC', af_sub2: 'p1', deep_link_sub2: 'ABC'},
      title: 'Altaira Villa',
      description: '3 BHK · Villa · Assagao, Goa. Co-own it on Fracspace.',
      image: 'https://cdn.example.com/1.jpg',
      campaign: 'property_referral',
    });
    expect(linkParams(s)).toMatchObject({deep_link_value: 'property', deep_link_sub1: 'p1', af_sub1: 'ABC', af_sub2: 'p1'});
  });

  it('builds the plain property link without a code', () => {
    expect(propertyShare(RAW)).toMatchObject({route: 'property_share', id: 'p1', campaign: 'property_share'});
    expect(propertyShare(RAW).params).toBeUndefined();
  });

  it('reads the new detail model too', () => {
    const d = {id: 'p2', name: 'Sea Breeze', location: '', city: 'Kochi', images: ['https://c/a.png'], layout: '2 BHK', type: 'Apartment'};
    expect(propertyShare(d)).toMatchObject({
      id: 'p2',
      title: 'Sea Breeze',
      description: '2 BHK · Apartment · Kochi. Co-own it on Fracspace.',
      image: 'https://c/a.png',
    });
  });

  it('falls back when there is nothing to show', () => {
    expect(propertyShare({_id: 'p3', image: ['http://insecure/a.jpg']})).toMatchObject({
      title: 'A property on Fracspace',
      description: 'Co-own a holiday home on Fracspace.',
      image: null,
    });
  });
});

it('stayShare uses the slug and the first web photo', () => {
  const s = stayShare({
    id: 9,
    slug: 'sea-view',
    name: 'Sea View',
    address: 'Varkala, Kerala',
    about: 'Cliff-top rooms over the beach.',
    gallery: [{img: 12}, {img: {uri: 'https://cdn/s.jpg'}}],
  });
  expect(s).toEqual({
    route: 'stay_detail',
    id: 'sea-view',
    title: 'Sea View',
    description: 'Varkala, Kerala · Cliff-top rooms over the beach.',
    image: 'https://cdn/s.jpg',
    message: 'Check out Sea View in Varkala, Kerala on Fracspace.',
    campaign: 'stay_share',
  });
});

it('concertShare routes to the concert by its deep link id', () => {
  expect(
    concertShare({id: 'religious-india-2026', deepLinkSub1: 'ri26', title: 'Religious India', artist: 'Harish Sagane & Band', subtitle: 'An evening of devotion.', heroImage: 'https://cdn/h.jpeg'}),
  ).toEqual({
    route: 'concert_section',
    id: 'ri26',
    title: 'Religious India — Harish Sagane & Band',
    description: 'An evening of devotion.',
    image: 'https://cdn/h.jpeg',
    message: 'Religious India — Harish Sagane & Band',
    campaign: 'concert_share',
  });
});

describe('referralShareText', () => {
  it('adds the invite preview to a OneLink', () => {
    expect(referralShareText({referralCode: 'AB', shareLinkBase: 'https://fracspace.onelink.me/OVdL/inv'})).toBe(
      'Invest smarter with Fracspace 🚀\nJoin using my link:\nhttps://fracspace.onelink.me/OVdL/inv?code=AB&af_og_title=Join%20me%20on%20Fracspace&af_og_description=Co-own%20luxury%20holiday%20homes%2C%20a%20fraction%20at%20a%20time.',
    );
  });

  it('keeps any other link as it was', () => {
    expect(referralShareText({referralCode: 'AB', shareLinkBase: 'https://fracspace.com/join'})).toBe(
      'Invest smarter with Fracspace 🚀\nJoin using my link:\nhttps://fracspace.com/join?code=AB',
    );
  });
});

it('turns names stored in capitals into title case', () => {
  const s = propertyShare({_id: 'p4', name: 'FRACSPACE ESTATE', Type: '4-SUITE LUXURY MANSION', P_Type: 'MANSION / FARM STAY', Location: 'Yeddumailaram, Shankarpalle, Telangana'});
  expect(s.title).toBe('Fracspace Estate');
  expect(s.description).toBe('4-Suite Luxury Mansion · Mansion / Farm Stay · Yeddumailaram, Shankarpalle, Telangana. Co-own it on Fracspace.');
  expect(propertyShare({_id: 'p5', name: 'x', Type: '3 BHK'}).description).toBe('3 BHK. Co-own it on Fracspace.');
});

it('uses the backend shareImage before the big gallery photos', () => {
  expect(propertyShare({...RAW, shareImage: 'https://cdn/share.jpg'}).image).toBe('https://cdn/share.jpg');
  expect(stayShare({slug: 's', name: 'S', shareImage: 'https://cdn/s-share.jpg', gallery: [{img: {uri: 'https://cdn/big.jpg'}}]}).image).toBe('https://cdn/s-share.jpg');
  expect(concertShare({id: 'c', shareImage: 'https://cdn/c.jpg', heroImage: 'https://cdn/h.jpg'}).image).toBe('https://cdn/c.jpg');
  expect(stayShare({slug: 's', shareImage: 'not-a-url', gallery: [{img: {uri: 'https://cdn/big.jpg'}}]}).image).toBe('https://cdn/big.jpg');
});

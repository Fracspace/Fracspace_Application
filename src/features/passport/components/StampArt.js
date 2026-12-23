// A passport stamp in a 100×100 viewBox, drawn like the PassportV2B board's
// sixteen stamps: a 2.6 outer frame, a fine (often dashed) inner frame, the
// month on top ("MAR · 2025", the holding's first payment), the property's
// logo in the middle and its name / place below, all in one ink.
//
// What each stamp shows comes from its backend recipe (GET /app/stamps):
// shape, ink, tilt, logo (tinted to the ink unless `logoTint` is false;
// `logoKind` "wordmark" gets the wide slot and no title, as on the board),
// title, subtitle and the ring's arc text, or a finished stamp image.
// Without a recipe the stamp takes the board's look for its position, a
// small icon instead of a logo, the property's short name and its city.
//
// Fallbacks: when the stamp image or the logo fails to load, the property's
// default stamp is drawn instead (`stamp.base`).
import React, {useEffect, useState} from 'react';
import {Image, StyleSheet, View} from 'react-native';
import Svg, {Circle, Defs, Ellipse, G, Path, Polygon, Rect, Text as SvgText, TextPath} from 'react-native-svg';
import {fonts} from '@ui';
import {fitFont} from '../logic';

const BOLD = fonts.extrabold;
// SVG text needs the weight too, or iOS draws the family's regular face.
const HEAVY = '800';
const OUT = 2.6;
const IN = 1;
const DASH = '3 2';
const KICKER = 'CO-OWNER';

// ---- fallback icons, drawn in a 26×26 box ----

const ICONS = {
  house: ink => <Path d="M4 12 13 4l9 8v10H4Z" fill={ink} stroke={ink} strokeWidth={1.6} strokeLinejoin="round" />,
  hills: ink => (
    <>
      <Path d="M1 22 9 9l5 7 4-5 7 11Z" fill={ink} stroke={ink} strokeWidth={1.6} strokeLinejoin="round" />
      <Circle cx={20} cy={6} r={3.2} fill={ink} />
    </>
  ),
  waves: ink => <Path d="M2 10q3-4 5.5 0t5.5 0 5.5 0 5.5 0M2 17q3-4 5.5 0t5.5 0 5.5 0 5.5 0" fill="none" stroke={ink} strokeWidth={2} strokeLinecap="round" />,
};

// ---- frame geometry ----

const P = (r, a) => [50 + r * Math.cos(a), 50 + r * Math.sin(a)].map(v => v.toFixed(1));

/** The Bali stamp's sunburst: n spikes between radius `inner` and `outer`. */
const sunburst = (n, outer, inner) =>
  Array.from({length: n * 2}, (_, i) => P(i % 2 ? inner : outer, -Math.PI / 2 + (i * Math.PI) / n).join(',')).join(' ');

/** The Alleppey stamp's flower: n arcs of radius `bump` around a circle of radius r. */
function flower(n, r, bump) {
  const pts = Array.from({length: n + 1}, (_, i) => P(r, -Math.PI / 2 + (i * 2 * Math.PI) / n).join(' '));
  return `M${pts[0]}${pts
    .slice(1)
    .map(p => ` A${bump} ${bump} 0 0 1 ${p}`)
    .join('')}Z`;
}

const SUN = sunburst(24, 48, 43);
const FLOWER = flower(14, 41, 10);

const line = {fill: 'none', strokeLinejoin: 'round'};

/**
 * Per shape: the frame, and where things go.
 *   date: [y, size, width]       top line (month, or CO-OWNER)
 *   mark / word: [x, y, w, h]    logo slot for a mark / a wordmark (or the icon)
 *   title: [y, size, width]      name (marks only); `solo` = its y when there's no sub
 *   sub: [y, size, width]        place under the title; `subWord` = its y under a wordmark
 *   noSub: no room for a place; titleAlways: the title shows under a wordmark too
 */
const SHAPES = {
  ticket: {
    frame: ink => (
      <>
        <Rect x={5} y={16} width={90} height={68} rx={10} {...line} stroke={ink} strokeWidth={OUT} />
        <Rect x={10} y={21} width={80} height={58} rx={7} {...line} stroke={ink} strokeWidth={IN} strokeDasharray={DASH} />
      </>
    ),
    date: [33, 6.5, 66],
    mark: [37, 37, 26, 24],
    word: [17, 39, 66, 19],
    title: [68, 9, 70],
    solo: 72,
    sub: [75.5, 5, 66],
    subWord: 70,
    icon: 'hills',
  },
  octagon: {
    frame: ink => (
      <>
        <Polygon points="32,4 68,4 96,32 96,68 68,96 32,96 4,68 4,32" {...line} stroke={ink} strokeWidth={OUT} />
        <Polygon points="34,10 66,10 90,34 90,66 66,90 34,90 10,66 10,34" {...line} stroke={ink} strokeWidth={IN} />
      </>
    ),
    date: [30, 6.5, 46],
    mark: [36, 33, 28, 28],
    word: [20, 38, 60, 18],
    title: [71, 8, 60],
    sub: [80, 6, 48],
    subWord: 70,
    icon: 'waves',
  },
  sunburst: {
    frame: ink => (
      <>
        <Polygon points={SUN} {...line} stroke={ink} strokeWidth={2.2} />
        <Circle cx={50} cy={50} r={38} fill="none" stroke={ink} strokeWidth={IN} />
      </>
    ),
    date: [30, 6.5, 46],
    mark: [37, 34, 26, 25],
    word: [26, 36, 48, 21],
    title: [70, 9, 50],
    sub: [78, 5.5, 44],
    subWord: 70,
    icon: 'waves',
  },
  hexagon: {
    frame: ink => (
      <>
        <Polygon points="50,3 91,26.5 91,73.5 50,97 9,73.5 9,26.5" {...line} stroke={ink} strokeWidth={OUT} />
        <Polygon points="50,9 86,29.5 86,70.5 50,91 14,70.5 14,29.5" {...line} stroke={ink} strokeWidth={IN} strokeDasharray={DASH} />
      </>
    ),
    date: [25, 6.5, 40],
    mark: [34, 29, 32, 32],
    word: [20, 37, 60, 18],
    title: [71, 8.5, 56],
    sub: [79, 5.5, 44],
    subWord: 69,
    icon: 'house',
  },
  'notched-ticket': {
    frame: ink => (
      <>
        <Path d="M4 18H96V44A6 6 0 0 0 96 56V82H4V56A6 6 0 0 0 4 44Z" {...line} stroke={ink} strokeWidth={OUT} />
        <Path d="M10 24H90V78H10Z" {...line} stroke={ink} strokeWidth={IN} strokeDasharray="1 2.4" />
      </>
    ),
    date: [33, 6.5, 66],
    mark: [37, 37, 26, 24],
    word: [17, 39, 66, 19],
    title: [68, 8.5, 70],
    solo: 71,
    sub: [75, 5.2, 70],
    subWord: 70,
    icon: 'hills',
  },
  shield: {
    frame: ink => (
      <>
        <Path d="M50 3 93 15V50C93 74 73 90 50 97 27 90 7 74 7 50V15Z" {...line} stroke={ink} strokeWidth={OUT} />
        <Path d="M50 9 87 19V50C87 70 70 84 50 91 30 84 13 70 13 50V19Z" {...line} stroke={ink} strokeWidth={IN} />
      </>
    ),
    date: [30, 6.5, 56],
    mark: [37, 35, 26, 24],
    word: [21, 37, 58, 18],
    title: [68, 8, 52],
    sub: [76, 5.5, 40],
    subWord: 68,
    icon: 'house',
  },
  'dotted-frame': {
    frame: ink => (
      <>
        <Rect x={12} y={5} width={76} height={90} rx={2} fill="none" stroke={ink} strokeWidth={4.5} strokeLinecap="round" strokeDasharray="0 6.2" />
        <Rect x={18} y={11} width={64} height={78} rx={3} fill="none" stroke={ink} strokeWidth={1.2} />
      </>
    ),
    date: [24, 6, 56],
    mark: [36, 32, 28, 28],
    word: [21, 35, 58, 22],
    title: [72, 8, 58],
    sub: [80, 5, 58],
    subWord: 74,
    icon: 'hills',
  },
  oval: {
    frame: ink => (
      <>
        <Ellipse cx={50} cy={50} rx={47} ry={36} fill="none" stroke={ink} strokeWidth={OUT} />
        <Ellipse cx={50} cy={50} rx={41} ry={30} fill="none" stroke={ink} strokeWidth={IN} strokeDasharray={DASH} />
      </>
    ),
    date: [30, 6, 50],
    mark: [39, 34, 22, 21],
    word: [25, 35, 50, 19],
    title: [63, 7.5, 60],
    sub: [70, 5, 46],
    subWord: 66,
    icon: 'waves',
  },
  arch: {
    frame: ink => (
      <>
        <Path d="M8 95V46A42 42 0 0 1 92 46V95Z" {...line} stroke={ink} strokeWidth={OUT} />
        <Path d="M14 89V46A36 36 0 0 1 86 46V89Z" {...line} stroke={ink} strokeWidth={IN} />
        <Path d="M14 80H86" stroke={ink} strokeWidth={IN} strokeDasharray="2 2" />
      </>
    ),
    date: [32, 6, 50],
    mark: [37, 38, 26, 26],
    word: [17, 44, 66, 15],
    title: [74, 7.5, 66],
    sub: [86.5, 5, 64],
    subWord: 73,
    icon: 'house',
  },
  scallop: {
    frame: ink => (
      <>
        <Path d={FLOWER} {...line} stroke={ink} strokeWidth={2.4} />
        <Circle cx={50} cy={50} r={35} fill="none" stroke={ink} strokeWidth={IN} />
      </>
    ),
    date: [31, 6, 46],
    mark: [38, 36, 24, 23],
    word: [21, 41, 58, 15],
    title: [66, 7.5, 54],
    sub: [73, 5, 42],
    subWord: 67,
    icon: 'waves',
  },
  diamond: {
    frame: ink => (
      <>
        <Polygon points="50,2 98,50 50,98 2,50" {...line} stroke={ink} strokeWidth={OUT} />
        <Polygon points="50,9 91,50 50,91 9,50" {...line} stroke={ink} strokeWidth={IN} strokeDasharray={DASH} />
      </>
    ),
    date: [31, 5.5, 36],
    mark: [39, 37, 22, 22],
    word: [28, 38, 44, 20],
    title: [67, 6.5, 44],
    sub: [74, 4.8, 30],
    subWord: 68,
    icon: 'house',
  },
  ribbon: {
    frame: ink => (
      <>
        <Path d="M2 24H98L89 50 98 76H2L11 50Z" {...line} stroke={ink} strokeWidth={OUT} />
        <Path d="M13 30H87L80 50 87 70H13L20 50Z" {...line} stroke={ink} strokeWidth={IN} strokeDasharray={DASH} />
      </>
    ),
    date: [40, 5.5, 60],
    mark: [43, 42, 14, 13],
    word: [22, 44.5, 56, 9.5],
    title: [63, 6, 60],
    subWord: 63,
    noSub: true,
    icon: 'waves',
  },
  'rounded-square': {
    frame: ink => (
      <>
        <Rect x={4} y={4} width={92} height={92} rx={28} fill="none" stroke={ink} strokeWidth={OUT} />
        <Rect x={10} y={10} width={80} height={80} rx={23} fill="none" stroke={ink} strokeWidth={IN} strokeDasharray={DASH} />
      </>
    ),
    date: [23, 6, 50],
    mark: [34, 28, 32, 32],
    word: [24, 32, 52, 24],
    title: [71, 6.5, 66],
    sub: [80, 5, 50],
    subWord: 71,
    icon: 'hills',
  },
  triangle: {
    frame: ink => (
      <>
        <Polygon points="50,3 97,91 3,91" {...line} stroke={ink} strokeWidth={OUT} />
        <Polygon points="50,14 87,85 13,85" {...line} stroke={ink} strokeWidth={IN} />
      </>
    ),
    // The board prints the month at the foot of the triangle.
    date: [81, 5.2, 60],
    mark: [39, 44, 22, 20],
    word: [30, 46, 40, 22],
    title: [73, 5.5, 46],
    noSub: true,
    icon: 'house',
  },
  dome: {
    frame: ink => (
      <>
        <Path d="M3 74A47 47 0 0 1 97 74Z" {...line} stroke={ink} strokeWidth={OUT} />
        <Path d="M10 68A40 40 0 0 1 90 68Z" fill="none" stroke={ink} strokeWidth={IN} strokeDasharray={DASH} />
        <Path d="M3 80H97" stroke={ink} strokeWidth={1.2} />
      </>
    ),
    date: [39, 5.5, 56],
    mark: [39, 42, 22, 22],
    word: [30, 43, 40, 20],
    title: [90, 6, 92],
    noSub: true,
    titleAlways: true,
    icon: 'waves',
  },
};

const upper = v => (v ? String(v).toUpperCase() : '');
const titleOf = s => upper(s.title || s.word);
const subOf = s => upper(s.subtitle || s.city);

/** A centred line of stamp text, shrunk to fit `w`. */
function Line({text, y, size, w, ink, spacing = 0.2}) {
  if (!text) {
    return null;
  }
  const fs = fitFont(text, size, w, spacing);
  return (
    <SvgText x={50} y={y} textAnchor="middle" fontSize={fs} fontFamily={BOLD} fontWeight={HEAVY} letterSpacing={fs * spacing} fill={ink}>
      {text}
    </SvgText>
  );
}

/** Where the logo (or the fallback icon) sits: [x, y, w, h] in viewBox units. */
export function logoSlot(shape, kind) {
  if (shape === 'ring') {
    return kind === 'wordmark' ? [27, 40, 46, 15] : [35, 28, 30, 30];
  }
  const sp = SHAPES[shape] || SHAPES.ticket;
  return kind === 'wordmark' ? sp.word : sp.mark;
}

function Icon({name, box, ink}) {
  const [x, y, w, h] = box;
  const k = Math.min(w, h) / 26;
  return <G transform={`translate(${x + (w - 26 * k) / 2} ${y + (h - 26 * k) / 2}) scale(${k})`}>{ICONS[name](ink)}</G>;
}

function Framed({stamp, shape, ink, logo}) {
  const sp = SHAPES[shape];
  const wordmark = logo && stamp.logoKind === 'wordmark';
  const title = wordmark && !sp.titleAlways ? '' : titleOf(stamp);
  const sub = sp.noSub ? '' : subOf(stamp);
  const subY = wordmark ? sp.subWord : sp.sub?.[0];
  const titleY = sub || !sp.solo ? sp.title[0] : sp.solo;
  return (
    <>
      {sp.frame(ink)}
      <Line text={stamp.month || KICKER} y={sp.date[0]} size={sp.date[1]} w={sp.date[2]} ink={ink} />
      {logo ? null : <Icon name={sp.icon} box={sp.mark} ink={ink} />}
      <Line text={title} y={titleY} size={sp.title[1]} w={sp.title[2]} ink={ink} />
      {sub && subY ? <Line text={sub} y={subY} size={sp.sub?.[1] || 5.2} w={sp.sub?.[2] || 60} ink={ink} spacing={0.24} /> : null}
    </>
  );
}

/** Abode's ring: the arc carries brand, place and month; the name sits under the logo. */
function Ring({stamp, ink, id, logo}) {
  const place = upper(stamp.subtitle || stamp.city);
  const month = stamp.month ? stamp.month.replace(' · ', ' ') : '';
  const arc = upper(stamp.arcText) || ['FRACSPACE', place, KICKER, month].filter(Boolean).join(' ★ ');
  const word = logo && stamp.logoKind === 'wordmark' ? '' : titleOf(stamp);
  const arcText = `${arc} ★ `;
  return (
    <>
      <Defs>
        <Path id={id} d="M50 50 m-35 0 a35 35 0 1 1 70 0 a35 35 0 1 1 -70 0" />
      </Defs>
      <G fill="none" stroke={ink}>
        <Circle cx={50} cy={50} r={47} strokeWidth={OUT} />
        <Circle cx={50} cy={50} r={42} strokeWidth={IN} />
        <Circle cx={50} cy={50} r={27} strokeWidth={IN} />
      </G>
      <SvgText fontSize={fitFont(arcText, 7, 214, 0.21)} fontFamily={BOLD} fontWeight={HEAVY} letterSpacing={1.5} fill={ink}>
        <TextPath href={`#${id}`}>{arcText}</TextPath>
      </SvgText>
      {logo ? null : <Icon name="house" box={[38, 30, 24, 24]} ink={ink} />}
      <Line text={word} y={69} size={7.5} w={44} ink={ink} spacing={0.13} />
    </>
  );
}

/** `stamp` from passportOf(). `uid` keeps the ring's text path id unique per drawing. */
export function StampArt({stamp, size = 92, uid = 'g', opacity = 0.92}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [stamp.imageUrl, stamp.logoUrl]);
  const s = failed && stamp.base ? stamp.base : stamp;
  const fail = () => setFailed(true);
  const box = {width: size, height: size};

  if (s.imageUrl) {
    return <Image source={{uri: s.imageUrl}} style={[box, {opacity}]} resizeMode="contain" onError={fail} />;
  }

  const ink = s.style.ink;
  const shape = s.style.shape === 'ring' || SHAPES[s.style.shape] ? s.style.shape : 'ticket';
  const logo = !!s.logoUrl;
  const k = size / 100;
  const [lx, ly, lw, lh] = logoSlot(shape, s.logoKind);
  return (
    <View style={box}>
      <Svg width={size} height={size} viewBox="0 0 100 100" opacity={opacity}>
        {shape === 'ring' ? <Ring stamp={s} ink={ink} logo={logo} id={`arc-${uid}-${s.id}`} /> : <Framed stamp={s} shape={shape} ink={ink} logo={logo} />}
      </Svg>
      {logo ? (
        <Image
          source={{uri: s.logoUrl}}
          onError={fail}
          resizeMode="contain"
          style={[styles.logo, {left: lx * k, top: ly * k, width: lw * k, height: lh * k, opacity}, s.logoTint !== false && {tintColor: ink}]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  logo: {position: 'absolute'},
});

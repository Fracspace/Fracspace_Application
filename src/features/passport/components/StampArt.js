// A passport stamp in a 100×100 viewBox, in the style of the PassportV2B
// board's stamps: a heavy outer frame (2.6), a fine inner frame (1), a small
// kicker line, an icon or logo, and the name — all in one ink.
//
// Default stamps cycle the board's three looks (Abode's ring, Hilltop's
// ticket, Altaira's octagon). A backend recipe (GET /app/stamps) can pick any
// of the nine shapes, the ink, the tilt, a logo, the title and the subtitle,
// or send a finished stamp image. The board prints a month ("JUN · 2025");
// there is no stamp date, so that line reads "CO-OWNER" (or the recipe's
// subtitle).
//
// Fallbacks: when the stamp image or the logo fails to load, the property's
// default stamp is drawn instead (`stamp.base`).
import React, {useEffect, useState} from 'react';
import {Image, StyleSheet, View} from 'react-native';
import Svg, {Circle, Defs, Ellipse, G, Mask, Path, Polygon, Rect, Text as SvgText, TextPath} from 'react-native-svg';
import {fonts} from '@ui';
import {fitFont, inkWear} from '../logic';

const BOLD = fonts.extrabold;
// SVG text needs the weight too, or iOS draws the family's regular face.
const HEAVY = '800';
// Pressed-ink strokes (owner's pick B, 21 Dec 2026): heavier than the board's 2.6 / 1.
const OUTER = 3.6;
const INNER = 1.3;
const KICKER = 'CO-OWNER';

// ---- icons (centred on x 50; cy = the icon's middle) ----

const House = ({ink, cy}) => <Path d={`M39 ${cy} 50 ${cy - 9}l11 9v10H39Z`} fill={ink} stroke={ink} strokeWidth={2} strokeLinejoin="round" />;
const Hills = ({ink, cy}) => (
  <>
    <Path d={`M26 ${cy + 10} 38 ${cy - 6}l7 9 6-7 15 14Z`} fill={ink} stroke={ink} strokeWidth={2} strokeLinejoin="round" />
    <Circle cx={66} cy={cy - 8} r={4.2} fill={ink} />
  </>
);
const Waves = ({ink, cy}) => <Path d={`M30 ${cy}q5-6 10 0 5-6 10 0 5-6 10 0 5-6 10 0`} fill="none" stroke={ink} strokeWidth={2.6} strokeLinecap="round" />;

// ---- frames ----

const pt = (r, a) => `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;

/** A scalloped (postage-edge) circle: n bumps whose tips reach R. */
function scallopPath(r, R, n) {
  const step = (2 * Math.PI) / n;
  const c = 2 * R - r * Math.cos(step / 2); // puts the curve's middle on R
  let d = `M${pt(r, -Math.PI / 2)}`;
  for (let i = 0; i < n; i++) {
    const a0 = -Math.PI / 2 + i * step;
    d += ` Q${pt(c, a0 + step / 2)} ${pt(r, a0 + step)}`;
  }
  return `${d} Z`;
}

const hexPoints = r =>
  Array.from({length: 6}, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    return pt(r, a).replace(' ', ',');
  }).join(' ');

const SHIELD = 'M50 4 92 16v30c0 26-20 42-42 50C28 88 8 72 8 46V16Z';
const SHIELD_IN = 'M50 11 85 21v25c0 22-16.5 35.5-35 42.5C31.5 81.5 15 68 15 46V21Z';
const NOTCHED = 'M5 16H95V44A6 6 0 0 0 95 56V84H5V56A6 6 0 0 0 5 44Z';

const FRAMES = {
  ticket: ink => (
    <>
      <Rect x={5} y={16} width={90} height={68} rx={10} fill="none" stroke={ink} strokeWidth={OUTER} />
      <Rect x={10} y={21} width={80} height={58} rx={7} fill="none" stroke={ink} strokeWidth={INNER} strokeDasharray="3 2" />
    </>
  ),
  'notched-ticket': ink => (
    <>
      <Path d={NOTCHED} fill="none" stroke={ink} strokeWidth={OUTER} strokeLinejoin="round" />
      <Rect x={14} y={22} width={72} height={56} rx={5} fill="none" stroke={ink} strokeWidth={INNER} strokeDasharray="3 2" />
    </>
  ),
  'dotted-frame': ink => (
    <>
      <Rect x={5} y={12} width={90} height={76} rx={6} fill="none" stroke={ink} strokeWidth={OUTER} strokeDasharray="0.01 5.4" strokeLinecap="round" />
      <Rect x={10} y={17} width={80} height={66} rx={4} fill="none" stroke={ink} strokeWidth={INNER} />
    </>
  ),
  hexagon: ink => (
    <>
      <Polygon points={hexPoints(47)} fill="none" stroke={ink} strokeWidth={OUTER} strokeLinejoin="round" />
      <Polygon points={hexPoints(41)} fill="none" stroke={ink} strokeWidth={INNER} strokeLinejoin="round" />
    </>
  ),
  shield: ink => (
    <>
      <Path d={SHIELD} fill="none" stroke={ink} strokeWidth={OUTER} strokeLinejoin="round" />
      <Path d={SHIELD_IN} fill="none" stroke={ink} strokeWidth={INNER} strokeLinejoin="round" />
    </>
  ),
  oval: ink => (
    <>
      <Ellipse cx={50} cy={50} rx={47} ry={37} fill="none" stroke={ink} strokeWidth={OUTER} />
      <Ellipse cx={50} cy={50} rx={41} ry={31} fill="none" stroke={ink} strokeWidth={INNER} />
    </>
  ),
  scallop: ink => (
    <>
      <Path d={scallopPath(44, 48, 18)} fill="none" stroke={ink} strokeWidth={OUTER} strokeLinejoin="round" />
      <Circle cx={50} cy={50} r={38} fill="none" stroke={ink} strokeWidth={INNER} />
    </>
  ),
};

// Where the kicker, icon and title sit in each framed shape, and how wide they may run.
const LAYOUT = {
  ticket: {top: 33, topW: 70, icon: 50, title: 72, titleW: 70, Icon: Hills},
  'notched-ticket': {top: 33, topW: 62, icon: 50, title: 72, titleW: 62, Icon: Hills},
  'dotted-frame': {top: 30, topW: 70, icon: 50, title: 75, titleW: 70, Icon: Hills},
  hexagon: {top: 30, topW: 44, icon: 47, title: 72, titleW: 50, Icon: House},
  shield: {top: 27, topW: 58, icon: 43, title: 67, titleW: 52, Icon: House},
  oval: {top: 33, topW: 56, icon: 50, title: 68, titleW: 62, Icon: Waves},
  scallop: {top: 33, topW: 48, icon: 50, title: 69, titleW: 52, Icon: Waves},
};

/** Logo box (viewBox units) per shape: centre y and size. */
const LOGO = {ring: {cy: 51, size: 22}, octagon: {cy: 44, size: 16}};
const logoBox = shape => LOGO[shape] || {cy: LAYOUT[shape]?.icon ?? 50, size: 24};

const kickerOf = s => (s.subtitle ? s.subtitle.toUpperCase() : KICKER);
const titleOf = s => (s.title ? s.title.toUpperCase() : s.word);

function Framed({stamp, shape, ink, logo}) {
  const L = LAYOUT[shape];
  const top = kickerOf(stamp);
  const title = titleOf(stamp);
  return (
    <>
      {FRAMES[shape](ink)}
      <SvgText x={50} y={L.top} textAnchor="middle" fontSize={fitFont(top, 6.5, L.topW, 0.22)} fontFamily={BOLD} fontWeight={HEAVY} letterSpacing={1.4} fill={ink}>
        {top}
      </SvgText>
      {logo ? null : <L.Icon ink={ink} cy={L.icon} />}
      <SvgText x={50} y={L.title} textAnchor="middle" fontSize={fitFont(title, 9.5, L.titleW, 0.21)} fontFamily={BOLD} fontWeight={HEAVY} letterSpacing={2} fill={ink}>
        {title}
      </SvgText>
    </>
  );
}

function Ring({stamp, ink, id, logo}) {
  const place = stamp.subtitle || stamp.city;
  const arc = `FRACSPACE ★ ${place ? `${place.toUpperCase()} ★ ` : ''}CO-OWNER ★ `;
  const word = titleOf(stamp);
  return (
    <>
      <Defs>
        <Path id={id} d="M50 50 m-35 0 a35 35 0 1 1 70 0 a35 35 0 1 1 -70 0" />
      </Defs>
      <G fill="none" stroke={ink}>
        <Circle cx={50} cy={50} r={47} strokeWidth={OUTER} />
        <Circle cx={50} cy={50} r={42} strokeWidth={INNER} />
        <Circle cx={50} cy={50} r={27} strokeWidth={INNER} />
      </G>
      <SvgText fontSize={fitFont(arc, 7, 200, 0.21)} fontFamily={BOLD} fontWeight={HEAVY} letterSpacing={1.5} fill={ink}>
        <TextPath href={`#${id}`}>{arc}</TextPath>
      </SvgText>
      {logo ? null : <House ink={ink} cy={50} />}
      <SvgText x={50} y={69} textAnchor="middle" fontSize={fitFont(word, 7.5, 44, 0.13)} fontFamily={BOLD} fontWeight={HEAVY} letterSpacing={1} fill={ink}>
        {word}
      </SvgText>
    </>
  );
}

function Octagon({stamp, ink, logo}) {
  const name = stamp.title || stamp.label;
  const place = (stamp.subtitle || stamp.city || KICKER).toUpperCase();
  return (
    <>
      <Polygon points="32,4 68,4 96,32 96,68 68,96 32,96 4,68 4,32" fill="none" stroke={ink} strokeWidth={OUTER} strokeLinejoin="round" />
      <Polygon points="34,10 66,10 90,34 90,66 66,90 34,90 10,66 10,34" fill="none" stroke={ink} strokeWidth={INNER} strokeLinejoin="round" />
      <SvgText x={50} y={30} textAnchor="middle" fontSize={6.5} fontFamily={BOLD} fontWeight={HEAVY} letterSpacing={1.4} fill={ink}>
        {KICKER}
      </SvgText>
      {logo ? null : <Waves ink={ink} cy={46} />}
      <SvgText x={50} y={62} textAnchor="middle" fontSize={fitFont(name, 13, 66)} fontFamily={fonts.serif} fill={ink}>
        {name}
      </SvgText>
      <SvgText x={50} y={74} textAnchor="middle" fontSize={fitFont(place, 6, 58, 0.27)} fontFamily={BOLD} fontWeight={HEAVY} letterSpacing={1.6} fill={ink}>
        {place}
      </SvgText>
    </>
  );
}

/**
 * Where the ink didn't take: a mask (white = ink, black = none, grey = thin)
 * seeded by the property, so each stamp wears its own way and never changes.
 */
const InkWear = React.memo(function InkWear({id, seed}) {
  const w = React.useMemo(() => inkWear(seed), [seed]);
  return (
    <Defs>
      <Mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={100} height={100}>
        <Rect x={0} y={0} width={100} height={100} fill="#FFFFFF" />
        {w.patches.map((p, i) => (
          <Ellipse key={`p${i}`} cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill="#000000" fillOpacity={p.a} />
        ))}
        {w.scratches.map((c, i) => (
          <Path key={`s${i}`} d={c.d} stroke="#000000" strokeWidth={c.w} strokeLinecap="round" />
        ))}
        {w.holes.map((h, i) => (
          <Circle key={`h${i}`} cx={h.x} cy={h.y} r={h.r} fill="#000000" />
        ))}
      </Mask>
    </Defs>
  );
});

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

  const {shape, ink} = s.style;
  const logo = !!s.logoUrl;
  const k = size / 100;
  const lb = logoBox(shape);
  const maskId = `ink-${uid}-${s.id}`;
  return (
    <View style={box}>
      <Svg width={size} height={size} viewBox="0 0 100 100" opacity={opacity}>
        <InkWear id={maskId} seed={s.id} />
        <G mask={`url(#${maskId})`}>
          {shape === 'ring' ? <Ring stamp={s} ink={ink} logo={logo} id={`arc-${uid}-${s.id}`} /> : null}
          {shape === 'octagon' ? <Octagon stamp={s} ink={ink} logo={logo} /> : null}
          {LAYOUT[shape] ? <Framed stamp={s} shape={shape} ink={ink} logo={logo} /> : null}
        </G>
      </Svg>
      {logo ? (
        // Tinted to the stamp's ink, like the board's one-colour stamps.
        <Image
          source={{uri: s.logoUrl}}
          onError={fail}
          resizeMode="contain"
          style={[styles.logo, {left: (50 - lb.size / 2) * k, top: (lb.cy - lb.size / 2) * k, width: lb.size * k, height: lb.size * k, tintColor: ink, opacity}]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  logo: {position: 'absolute'},
});

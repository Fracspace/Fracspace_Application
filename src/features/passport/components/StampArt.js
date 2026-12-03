// A passport stamp, drawn from the PassportV2B board's three stamps (100×100
// viewBox): Abode's ring, Hilltop's ticket, Altaira's octagon. The board
// prints a month ("JUN · 2025"); there is no stamp date in the backend, so
// that line reads "CO-OWNER" instead (product decision, 3 Dec 2026).
import React from 'react';
import Svg, {Circle, Defs, G, Path, Polygon, Rect, Text as SvgText, TextPath} from 'react-native-svg';
import {fonts} from '@ui';
import {fitFont} from '../logic';

const BOLD = fonts.extrabold;

function Ring({ink, word, city, id}) {
  const arc = `FRACSPACE ★ ${city ? `${city.toUpperCase()} ★ ` : ''}CO-OWNER ★ `;
  return (
    <>
      <Defs>
        <Path id={id} d="M50 50 m-35 0 a35 35 0 1 1 70 0 a35 35 0 1 1 -70 0" />
      </Defs>
      <G fill="none" stroke={ink}>
        <Circle cx={50} cy={50} r={47} strokeWidth={2.6} />
        <Circle cx={50} cy={50} r={42} strokeWidth={1} />
        <Circle cx={50} cy={50} r={27} strokeWidth={1} />
      </G>
      <SvgText fontSize={fitFont(arc, 7, 200, 0.21)} fontFamily={BOLD} letterSpacing={1.5} fill={ink}>
        <TextPath href={`#${id}`}>{arc}</TextPath>
      </SvgText>
      <Path d="M39 50 50 41l11 9v10H39Z" fill="none" stroke={ink} strokeWidth={2} strokeLinejoin="round" />
      <SvgText x={50} y={69} textAnchor="middle" fontSize={fitFont(word, 7.5, 44, 0.13)} fontFamily={BOLD} letterSpacing={1} fill={ink}>
        {word}
      </SvgText>
    </>
  );
}

function Ticket({ink, word}) {
  return (
    <>
      <Rect x={5} y={16} width={90} height={68} rx={10} fill="none" stroke={ink} strokeWidth={2.6} />
      <Rect x={10} y={21} width={80} height={58} rx={7} fill="none" stroke={ink} strokeWidth={1} strokeDasharray="3 2" />
      <SvgText x={50} y={33} textAnchor="middle" fontSize={6.5} fontFamily={BOLD} letterSpacing={1.4} fill={ink}>
        CO-OWNER
      </SvgText>
      <Path d="M26 60 38 44l7 9 6-7 15 14Z" fill="none" stroke={ink} strokeWidth={2} strokeLinejoin="round" />
      <Circle cx={66} cy={42} r={4} fill="none" stroke={ink} strokeWidth={1.6} />
      <SvgText x={50} y={72} textAnchor="middle" fontSize={fitFont(word, 9.5, 70, 0.21)} fontFamily={BOLD} letterSpacing={2} fill={ink}>
        {word}
      </SvgText>
    </>
  );
}

function Octagon({ink, label, city}) {
  const place = city ? city.toUpperCase() : 'CO-OWNER';
  return (
    <>
      <Polygon points="32,4 68,4 96,32 96,68 68,96 32,96 4,68 4,32" fill="none" stroke={ink} strokeWidth={2.6} strokeLinejoin="round" />
      <Polygon points="34,10 66,10 90,34 90,66 66,90 34,90 10,66 10,34" fill="none" stroke={ink} strokeWidth={1} strokeLinejoin="round" />
      <SvgText x={50} y={30} textAnchor="middle" fontSize={6.5} fontFamily={BOLD} letterSpacing={1.4} fill={ink}>
        CO-OWNER
      </SvgText>
      <Path d="M30 46q5-6 10 0 5-6 10 0 5-6 10 0 5-6 10 0" fill="none" stroke={ink} strokeWidth={1.6} strokeLinecap="round" />
      <SvgText x={50} y={62} textAnchor="middle" fontSize={fitFont(label, 13, 66)} fontFamily={fonts.serif} fill={ink}>
        {label}
      </SvgText>
      <SvgText x={50} y={74} textAnchor="middle" fontSize={fitFont(place, 6, 58, 0.27)} fontFamily={BOLD} letterSpacing={1.6} fill={ink}>
        {place}
      </SvgText>
    </>
  );
}

/** `stamp` from passportOf(). `uid` keeps the ring's text path id unique per drawing. */
export function StampArt({stamp, size = 92, uid = 'g', opacity = 0.92}) {
  const {style, word, label, city} = stamp;
  const ink = style.ink;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" opacity={opacity}>
      {style.shape === 'ring' ? <Ring ink={ink} word={word} city={city} id={`arc-${uid}-${stamp.id}`} /> : null}
      {style.shape === 'ticket' ? <Ticket ink={ink} word={word} /> : null}
      {style.shape === 'octagon' ? <Octagon ink={ink} label={label} city={city} /> : null}
    </Svg>
  );
}

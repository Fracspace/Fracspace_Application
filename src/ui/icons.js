// Line icons used across the Variant B boards (24×24 viewBox, round caps).
//   <Icon name="chevronRight" size={16} color={colors.label} />
import React from 'react';
import Svg, {Circle, Path, Rect} from 'react-native-svg';
import {colors} from './theme';

const P = (d, extra) => ({type: 'path', d, ...extra});

// Each icon: default stroke width + its shapes.
const ICONS = {
  back: {w: 2, s: [P('M14.5 5.5 8 12l6.5 6.5')]},
  close: {w: 2.4, s: [P('M6 6l12 12M18 6 6 18')]},
  chevronDown: {w: 2.2, s: [P('m6 9 6 6 6-6')]},
  chevronRight: {w: 2.2, s: [P('m9 6 6 6-6 6')]},
  arrowRight: {w: 2, s: [P('M5 12h14M13 6l6 6-6 6')]},
  arrowUpRight: {w: 2, s: [P('M7 17 17 7M9 7h8v8')]},
  check: {w: 2.8, s: [P('m5 12 5 5 9-10')]},
  sms: {w: 1.8, s: [P('M4 5h16v11H9l-5 4Z')]},
  whatsapp: {w: 1.8, s: [P('M20.5 11.6a8.5 8.5 0 0 1-12.6 7.4L3.5 20l1.1-4.2A8.5 8.5 0 1 1 20.5 11.6Z')]},
  mail: {w: 1.8, s: [{type: 'rect', x: 3, y: 5, width: 18, height: 14, rx: 3}, P('m4 7 8 6 8-6')]},
  tag: {w: 1.8, s: [P('M3 12V4h8l10 10-8 8Z'), {type: 'circle', cx: 7.5, cy: 8.5, r: 1.4}]},
  download: {w: 1.8, s: [P('M12 4v11M7 10l5 5 5-5M5 20h14')]},
  edit: {w: 1.8, s: [P('M4 20h4L19 9l-4-4L4 16v4Z')]},
  flag: {w: 1.8, s: [P('M5 21V4M5 4h11l-2 4 2 4H5')]},
  instagram: {w: 1.8, s: [{type: 'rect', x: 3.5, y: 3.5, width: 17, height: 17, rx: 5}, {type: 'circle', cx: 12, cy: 12, r: 4}]},
  youtube: {w: 1.8, s: [{type: 'rect', x: 2.5, y: 5.5, width: 19, height: 13, rx: 4}, P('m10 9.5 5 2.5-5 2.5Z', {fill: true})]},
  facebook: {w: 1.8, s: [P('M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8Z')]},
  pin: {w: 1.8, s: [P('M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z'), {type: 'circle', cx: 12, cy: 10, r: 2.3}]},
  phone: {w: 1.8, s: [P('M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z')]},
  heart: {w: 1.8, s: [P('M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z')]},
  heartFilled: {w: 1.8, s: [P('M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z', {fill: true})]},
  bell: {w: 1.7, s: [P('M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9'), P('M10.3 21a1.94 1.94 0 0 0 3.4 0')]},
  cash: {w: 1.8, s: [P('M3 7h18v10H3z'), {type: 'circle', cx: 12, cy: 12, r: 2.5}, P('M6 10v4M18 10v4')]},
  sun: {w: 1.8, s: [P('M12 3v3M12 18v3M4.6 6.6l2.1 2.1M17.3 15.3l2.1 2.1M3 12h3M18 12h3M4.6 17.4l2.1-2.1M17.3 8.7l2.1-2.1'), {type: 'circle', cx: 12, cy: 12, r: 3}]},
  wallet: {w: 1.8, s: [P('M19 7V5.5A1.5 1.5 0 0 0 17.5 4h-12A2.5 2.5 0 0 0 3 6.5v11A2.5 2.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V9a2 2 0 0 0-2-2H5.5'), P('M16.5 13.5h.01', {w: 2.6})]},
  calendar: {w: 1.8, s: [{type: 'rect', x: 4, y: 5, width: 16, height: 15, rx: 2.5}, P('M8 3v4M16 3v4M4 10h16')]},
  sparkle: {w: 1.8, s: [P('M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6')]},
  gift: {w: 1.8, s: [{type: 'rect', x: 3.5, y: 8, width: 17, height: 12, rx: 2}, P('M3.5 12h17M12 8v12M12 8S10.5 4 8 4.5 7 8 12 8Zm0 0s1.5-4 4-3.5S17 8 12 8Z')]},
  bank: {w: 1.8, s: [P('M3 10 12 4l9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18')]},
  trash: {w: 1.9, s: [P('M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3')]},
};

export function Icon({name, size = 20, color = colors.white, strokeWidth}) {
  const icon = ICONS[name];
  if (!icon) {
    return null;
  }
  const sw = strokeWidth ?? icon.w;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {icon.s.map((sh, i) => {
        const common = {stroke: color, strokeWidth: sh.w ?? sw, strokeLinecap: 'round', strokeLinejoin: 'round', fill: sh.fill ? color : 'none'};
        if (sh.type === 'rect') {
          return <Rect key={i} {...common} x={sh.x} y={sh.y} width={sh.width} height={sh.height} rx={sh.rx} />;
        }
        if (sh.type === 'circle') {
          return <Circle key={i} {...common} cx={sh.cx} cy={sh.cy} r={sh.r} />;
        }
        return <Path key={i} {...common} d={sh.d} />;
      })}
    </Svg>
  );
}

export const ICON_NAMES = Object.keys(ICONS);

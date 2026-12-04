import React from 'react';
import {StyleSheet, View} from 'react-native';
import Svg from 'react-native-svg';

// The board's scenes are SVGs with viewBox 0 0 390 610 drawn with
// preserveAspectRatio "xMidYMid slice". Moving parts are separate layers
// (RN views animate cheaply on the UI thread); this maps a viewBox point to
// the layer's pixels so they line up with the static art.

export const VB_W = 390;
export const VB_H = 610;

/** Scale and offset of a `slice` fit of the 390×610 viewBox into w×h. */
export function sliceFit(w, h) {
  const s = Math.max(w / VB_W, h / VB_H);
  return {s, ox: (w - VB_W * s) / 2, oy: (h - VB_H * s) / 2};
}

/** viewBox point → pixel point. */
export const toPx = (fit, x, y) => ({x: fit.ox + x * fit.s, y: fit.oy + y * fit.s});

/**
 * A piece of the static art drawn only over its own viewBox rectangle
 * (x, y, w, h), not the whole slide. react-native-svg rasterises every <Svg>
 * into a bitmap the size of the view (and on Android uploads it as a GPU
 * texture), so a full-screen <Svg> per layer cost ~8 MB each, twice over
 * during the cross-fade. Children keep the 390×610 viewBox coordinates.
 *
 * `lowRes` (> 1) draws the bitmap that many times smaller and scales it back
 * up (filtered): only for smooth gradients, where it looks the same.
 */
export function VbSvg({fit, x, y, w, h, lowRes = 1, children}) {
  const p = toPx(fit, x, y);
  const pw = (w * fit.s) / lowRes;
  const ph = (h * fit.s) / lowRes;
  const svg = (
    <Svg width={pw} height={ph} viewBox={`${x} ${y} ${w} ${h}`} preserveAspectRatio="none">
      {children}
    </Svg>
  );
  if (lowRes === 1) {
    return (
      <View style={[styles.abs, {left: p.x, top: p.y, width: pw, height: ph}]} pointerEvents="none">
        {svg}
      </View>
    );
  }
  return (
    <View
      style={[styles.abs, styles.fromCorner, {left: p.x, top: p.y, width: pw, height: ph, transform: [{scale: lowRes}]}]}
      pointerEvents="none">
      {svg}
    </View>
  );
}

const styles = StyleSheet.create({abs: {position: 'absolute'}, fromCorner: {transformOrigin: 'left top'}});

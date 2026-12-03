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

// Where each video sits in the frame. Pure math, no browser code, so it is tested in node.
// Rects are in pixels: { x, y, w, h }.

export const ASPECTS = {
  '9:16': { w: 9, h: 16, label: 'Reels' },
  '4:5': { w: 4, h: 5, label: 'Feed' },
  '1:1': { w: 1, h: 1, label: 'Square' },
  '16:9': { w: 16, h: 9, label: 'Wide' },
};

// Output size for an aspect at 720p or 1080p (short side), even numbers for the encoder.
export function outputSize(aspect, resolution) {
  const a = ASPECTS[aspect] || ASPECTS['9:16'];
  const short = resolution === 720 ? 720 : 1080;
  const even = (n) => Math.round(n / 2) * 2;
  if (a.w <= a.h) return { width: short, height: even((short * a.h) / a.w) };
  return { width: even((short * a.w) / a.h), height: short };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// layout: side | stack | pip. split: 0.2..0.8 share for the main clip. pip: {x, y, w} as 0..1 of the frame.
export function layoutRects(layout, W, H, split = 0.5, pip = { x: 0.62, y: 0.62, w: 0.34 }, swap = false) {
  const s = clamp(split, 0.2, 0.8);
  let a, b;
  if (layout === 'side') {
    const cut = Math.round(W * s);
    a = { x: 0, y: 0, w: cut, h: H };
    b = { x: cut, y: 0, w: W - cut, h: H };
  } else if (layout === 'stack') {
    const cut = Math.round(H * s);
    a = { x: 0, y: 0, w: W, h: cut };
    b = { x: 0, y: cut, w: W, h: H - cut };
  } else {
    const w = clamp(pip.w, 0.15, 0.9) * W;
    const h = w * 1.33;
    const x = clamp(pip.x, 0, 1) * (W - w);
    const y = clamp(pip.y, 0, 1) * (H - h);
    a = { x: 0, y: 0, w: W, h: H };
    b = { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
    return { main: a, overlay: b, divider: null };
  }
  const main = swap ? b : a;
  const overlay = swap ? a : b;
  const divider = layout === 'side' ? { x: a.x + a.w, y: 0, vertical: true } : { x: 0, y: a.y + a.h, vertical: false };
  return { main, overlay, divider };
}

// Crop a source of size sw x sh to cover a rect, centered. Returns source crop {sx, sy, sw, sh}.
export function coverCrop(sw, sh, rw, rh) {
  const sr = sw / sh, rr = rw / rh;
  if (sr > rr) { const w = sh * rr; return { sx: (sw - w) / 2, sy: 0, sw: w, sh }; }
  const h = sw / rr; return { sx: 0, sy: (sh - h) / 2, sw, sh: h };
}

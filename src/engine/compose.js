// Draws one frame of a project: the main clip and the reaction clip in their spots.
import { layoutRects, coverCrop } from './layout.js';

function drawCover(ctx, src, sw, sh, r) {
  if (!src || !sw || !sh || r.w <= 0 || r.h <= 0) return;
  const c = coverCrop(sw, sh, r.w, r.h);
  ctx.drawImage(src, c.sx, c.sy, c.sw, c.sh, r.x, r.y, r.w, r.h);
}

function roundRect(ctx, r, rad) {
  ctx.beginPath();
  ctx.moveTo(r.x + rad, r.y);
  ctx.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, rad);
  ctx.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, rad);
  ctx.arcTo(r.x, r.y + r.h, r.x, r.y, rad);
  ctx.arcTo(r.x, r.y, r.x + r.w, r.y, rad);
  ctx.closePath();
}

// frames: { main: {src, w, h} | null, overlay: {src, w, h} | null }
export function drawFrame(ctx, W, H, project, frames) {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  const rects = layoutRects(project.layout, W, H, project.split, project.pip, project.swap);
  if (frames.main) drawCover(ctx, frames.main.src, frames.main.w, frames.main.h, rects.main);
  if (frames.overlay) {
    if (project.layout === 'pip') {
      const rad = Math.round(W * 0.03);
      ctx.save(); roundRect(ctx, rects.overlay, rad); ctx.clip();
      drawCover(ctx, frames.overlay.src, frames.overlay.w, frames.overlay.h, rects.overlay);
      ctx.restore();
      ctx.lineWidth = Math.max(2, Math.round(W * 0.006)); ctx.strokeStyle = '#ffffff';
      roundRect(ctx, rects.overlay, rad); ctx.stroke();
    } else {
      drawCover(ctx, frames.overlay.src, frames.overlay.w, frames.overlay.h, rects.overlay);
    }
  }
  return rects;
}

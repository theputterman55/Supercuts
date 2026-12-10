// Live preview: plays the project's layers together and draws them on a canvas.
import { drawFrame } from './compose.js';
import { sourceTime, projectDuration } from './timeline.js';
import { urlFor } from '../media.js';

export class Player {
  constructor(canvas, project, mediaById) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.project = project; this.media = mediaById;
    this.els = {}; this.t = 0; this.playing = false; this.onTime = null; this.onEnd = null; this.raf = 0;
    this.afterDraw = null;
  }
  get duration() { return projectDuration(this.project) || 0; }

  async load() {
    const p = this.project;
    const waits = [];
    for (const k of ['main', 'overlay', 'music', 'voice']) {
      const c = p.tracks[k]; const m = c && this.media[c.mediaId];
      if (this.els[k] && this.els[k]._mid === c?.mediaId) continue;
      if (this.els[k]) { try { this.els[k].pause?.(); } catch {} this.els[k].remove?.(); }
      delete this.els[k];
      if (!m) continue;
      let el;
      if (m.kind === 'image') { el = new Image(); el.src = urlFor(m); waits.push(el.decode().catch(() => {})); }
      else {
        el = document.createElement(m.kind === 'audio' ? 'audio' : 'video');
        el.playsInline = true; el.preload = 'auto'; el.src = urlFor(m); el.crossOrigin = 'anonymous';
        waits.push(new Promise((r) => { el.addEventListener('loadeddata', r, { once: true }); el.addEventListener('error', r, { once: true }); }));
      }
      el._mid = m.id; el._kind = m.kind;
      this.els[k] = el;
    }
    await Promise.all(waits);
    this.applyVolumes();
    await this.seek(this.t);
  }
  applyVolumes() {
    for (const [k, el] of Object.entries(this.els)) {
      if (el._kind === 'image') continue;
      const v = this.project.tracks[k]?.vol; el.volume = Math.max(0, Math.min(1, v ?? 1));
    }
  }
  frames() {
    const out = { main: null, overlay: null };
    for (const k of ['main', 'overlay']) {
      const el = this.els[k]; const c = this.project.tracks[k];
      if (!el || sourceTime(c, this.t) == null) continue;
      if (el._kind === 'image') out[k] = { src: el, w: el.naturalWidth, h: el.naturalHeight };
      else if (el.readyState >= 2) out[k] = { src: el, w: el.videoWidth, h: el.videoHeight };
    }
    return out;
  }
  draw() {
    const rects = drawFrame(this.ctx, this.canvas.width, this.canvas.height, this.project, this.frames());
    this.afterDraw?.(rects);
    return rects;
  }
  async seek(t) {
    this.t = Math.max(0, Math.min(t, this.duration || 0));
    const waits = [];
    for (const [k, el] of Object.entries(this.els)) {
      if (el._kind === 'image') continue;
      const st = sourceTime(this.project.tracks[k], this.t);
      if (!this.playing) el.pause();
      if (st != null && Math.abs(el.currentTime - st) > 0.03) {
        waits.push(new Promise((r) => { el.addEventListener('seeked', r, { once: true }); setTimeout(r, 800); }));
        el.currentTime = st;
      }
    }
    await Promise.all(waits);
    this.draw(); this.onTime?.(this.t);
  }
  play() {
    if (this.playing) return;
    if (this.t >= this.duration - 0.05) this.t = 0;
    this.playing = true; this.t0 = performance.now() - this.t * 1000;
    const tick = () => {
      if (!this.playing) return;
      this.t = (performance.now() - this.t0) / 1000;
      if (this.t >= this.duration) { this.pause(); this.t = this.duration; this.draw(); this.onEnd?.(); return; }
      this.sync(); this.draw(); this.onTime?.(this.t);
      this.raf = requestAnimationFrame(tick);
    };
    this.sync(true);
    this.raf = requestAnimationFrame(tick);
  }
  sync(force) {
    for (const [k, el] of Object.entries(this.els)) {
      if (el._kind === 'image') continue;
      const st = sourceTime(this.project.tracks[k], this.t);
      if (st == null) { if (!el.paused) el.pause(); continue; }
      if (force || Math.abs(el.currentTime - st) > 0.3) el.currentTime = st;
      if (el.paused) el.play().catch(() => {});
    }
  }
  pause() {
    this.playing = false; cancelAnimationFrame(this.raf);
    for (const el of Object.values(this.els)) if (el._kind !== 'image') el.pause();
  }
  destroy() { this.pause(); for (const el of Object.values(this.els)) { el.removeAttribute?.('src'); el.load?.(); } this.els = {}; }
}

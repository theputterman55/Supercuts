// Project timing. Each layer: { mediaId, in, out, start, vol }. in/out are seconds inside the file,
// start is where the layer begins on the project timeline. Pure math, tested in node.

export const LAYERS = ['main', 'overlay', 'music', 'voice'];

export const clipLen = (c) => (c ? Math.max(0, c.out - c.in) : 0);

export function projectDuration(p) {
  let d = 0;
  for (const k of LAYERS) {
    const c = p.tracks?.[k];
    if (c && c.mediaId) d = Math.max(d, (c.start || 0) + clipLen(c));
  }
  // The main video sets the length when there is one.
  const m = p.tracks?.main;
  if (m && m.mediaId) d = (m.start || 0) + clipLen(m);
  return d;
}

// Time inside the file for project time t, or null when the layer is not playing at t.
export function sourceTime(c, t) {
  if (!c || !c.mediaId) return null;
  const local = t - (c.start || 0);
  if (local < 0 || local >= clipLen(c)) return null;
  return c.in + local;
}

// Keep edits valid: in < out inside the file length, start >= 0, at least 0.2 s long.
export function normalizeClip(c, fileDuration) {
  const min = 0.2;
  const dur = Math.max(min, fileDuration || c.out || min);
  let inn = Math.max(0, Math.min(c.in || 0, dur - min));
  let out = Math.min(dur, Math.max(c.out ?? dur, inn + min));
  return { ...c, in: inn, out, start: Math.max(0, c.start || 0) };
}

export function fmtTime(s) {
  s = Math.max(0, s || 0);
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${r.toString().padStart(2, '0')}`;
}

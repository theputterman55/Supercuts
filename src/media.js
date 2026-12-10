// Reading files: length, size, a small picture, and saving them to the library.
import { db, uid, listMedia } from './db.js';

const urls = new Map();
export function urlFor(media) {
  if (!media) return '';
  if (!urls.has(media.id)) urls.set(media.id, URL.createObjectURL(media.blob));
  return urls.get(media.id);
}

export function kindOf(file) {
  const t = file.type || '';
  if (t.startsWith('video/')) return 'video';
  if (t.startsWith('image/')) return 'image';
  if (t.startsWith('audio/')) return 'audio';
  const n = (file.name || '').toLowerCase();
  if (/\.(mp4|mov|webm|mkv|m4v)$/.test(n)) return 'video';
  if (/\.(jpe?g|png|webp|gif|heic)$/.test(n)) return 'image';
  if (/\.(m4a|mp3|wav|aac|ogg|opus|flac)$/.test(n)) return 'audio';
  return 'other';
}

// Wait for one event, but give up after a while so a file the phone can't read never leaves the app stuck.
function once(el, ev, ms = 8000) { return new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('Timed out reading this file')), ms); el.addEventListener(ev, (e) => { clearTimeout(t); res(e); }, { once: true }); el.addEventListener('error', () => { clearTimeout(t); rej(el.error || new Error('Could not read this file')); }, { once: true }); }); }

// Length, size and a small picture for a video, photo or audio file.
export async function probe(blob, kind) {
  const url = URL.createObjectURL(blob);
  try {
    if (kind === 'image') {
      const img = new Image(); img.src = url; await once(img, 'load');
      return { duration: 5, width: img.naturalWidth, height: img.naturalHeight, thumb: await thumbFrom(img, img.naturalWidth, img.naturalHeight) };
    }
    if (kind === 'audio') {
      const a = document.createElement('audio'); a.preload = 'metadata'; a.src = url; await once(a, 'loadedmetadata');
      return { duration: finite(a.duration), width: 0, height: 0, thumb: null };
    }
    const v = document.createElement('video'); v.preload = 'auto'; v.muted = true; v.playsInline = true; v.src = url;
    await once(v, 'loadedmetadata');
    let duration = finite(v.duration);
    if (!duration) { v.currentTime = 1e7; await once(v, 'seeked').catch(() => {}); duration = finite(v.duration); v.currentTime = 0; }
    v.currentTime = Math.min(0.5, duration / 2 || 0); await once(v, 'seeked');
    return { duration, width: v.videoWidth, height: v.videoHeight, thumb: await thumbFrom(v, v.videoWidth, v.videoHeight) };
  } finally { URL.revokeObjectURL(url); }
}
const finite = (d) => (Number.isFinite(d) && d > 0 ? d : 0);

async function thumbFrom(src, w, h) {
  if (!w || !h) return null;
  const s = 240 / Math.max(w, h);
  const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.75));
}

let nameCounts = null;
async function nextName(kind) {
  if (!nameCounts) {
    nameCounts = {};
    for (const m of await listMedia()) nameCounts[m.kind] = (nameCounts[m.kind] || 0) + 1;
  }
  nameCounts[kind] = (nameCounts[kind] || 0) + 1;
  const word = { video: 'Video', image: 'Photo', audio: 'Audio' }[kind] || 'File';
  return `${word} ${nameCounts[kind]}`;
}

// Save a file to the library. extra can carry sourceId (for extracted audio) or a name.
export async function addMedia(blob, { kind, name, sourceId, origName } = {}) {
  kind = kind || kindOf(blob);
  const info = await probe(blob, kind).catch(() => ({ duration: 0, width: 0, height: 0, thumb: null }));
  const m = { id: uid(), kind, name: name || (await nextName(kind)), origName: origName || blob.name || '', blob, type: blob.type, size: blob.size, created: Date.now(), sourceId: sourceId || null, ...info };
  await db.put('media', m);
  return m;
}

export const getMedia = (id) => (id ? db.get('media', id) : Promise.resolve(null));

// Decode the sound of any video or audio file into an AudioBuffer.
export async function decodeAudio(blob, ctx) {
  const buf = await blob.arrayBuffer();
  const c = ctx || new (window.AudioContext || window.webkitAudioContext)();
  try { return await c.decodeAudioData(buf); } finally { if (!ctx && c.close) c.close(); }
}

// Peaks for drawing a waveform, n bars from 0 to 1.
export function peaks(buffer, n = 120) {
  const ch = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(ch.length / n));
  const out = [];
  for (let i = 0; i < n; i++) {
    let m = 0; const s = i * step;
    for (let j = s; j < Math.min(ch.length, s + step); j += 16) m = Math.max(m, Math.abs(ch[j]));
    out.push(m);
  }
  const max = Math.max(0.01, ...out);
  return out.map((v) => v / max);
}

// Save a file to the phone: share sheet when asked and allowed, else a download to Downloads.
export async function saveToPhone(blob, filename, how = 'download') {
  if (how === 'share' && navigator.canShare) {
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: filename }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return 'downloaded';
}

export function safeName(s, fallback = 'supercuts') {
  return (s || fallback).replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 80) || fallback;
}

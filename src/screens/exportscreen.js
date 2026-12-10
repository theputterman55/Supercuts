// Export: pick a Facebook size, make the video, save it to the phone or share it.
import { h, icon, header, btn, btn2, seg, field, toast, go } from '../ui.js';
import { ASPECTS, outputSize } from '../engine/layout.js';
import { exportProject, canExportFast } from '../engine/export.js';
import { projectDuration, fmtTime } from '../engine/timeline.js';
import { saveToPhone, safeName } from '../media.js';
import { loadSettings } from '../settings.js';
import { saveProject } from '../db.js';
import { loadProject } from './common.js';

export async function exportScreen(id) {
  const loaded = await loadProject(id);
  if (!loaded) { go('#/projects'); return { el: h('div') }; }
  const { p, media } = loaded;
  const s = loadSettings();
  const opt = { aspect: p.aspect, res: s.resolution, fps: s.fps, name: p.name };
  const bar = h('div', {}); const barWrap = h('div', { class: 'bar' }, bar);
  const msg = h('p', { class: 'sub big' });
  const out = h('div', { class: 'col' });
  let abort = null, lock = null;
  const sizeNote = h('p', { class: 'sub' });
  const note = async () => {
    const { width, height } = outputSize(opt.aspect, opt.res);
    const fast = await canExportFast(width, height);
    sizeNote.textContent = `${width} x ${height}, ${fmtTime(projectDuration(p))} long. ${fast ? 'This phone can make it faster than real time.' : 'This phone records it in real time, so keep the screen on.'}`;
  };

  const run = async () => {
    if (!p.tracks.main) return toast('Add a main video first');
    if (opt.aspect !== p.aspect) { p.aspect = opt.aspect; await saveProject(p); }
    const { width, height } = outputSize(opt.aspect, opt.res);
    abort = new AbortController();
    try { lock = await navigator.wakeLock?.request('screen'); } catch {}
    go1.hidden = true; cancel.hidden = false; barWrap.hidden = false; out.replaceChildren();
    try {
      const blob = await exportProject(p, media, { width, height, fps: opt.fps, signal: abort.signal,
        onProgress: (f, label) => { bar.style.width = `${Math.round(f * 100)}%`; msg.textContent = `${label}… ${Math.round(f * 100)}%`; } });
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      const fname = `${safeName(opt.name)}.${ext}`;
      msg.textContent = `Your video is ready: ${fname}, ${(blob.size / 1e6).toFixed(1)} MB.`;
      const vid = h('video', { controls: true, playsinline: true, style: { width: '100%', maxHeight: '40dvh', borderRadius: '10px', background: '#000' } }); vid.src = URL.createObjectURL(blob);
      out.replaceChildren(vid,
        btn('Save to phone', () => saveToPhone(blob, fname, 'download').then(() => toast('Saved to Downloads')), { icon: 'export' }),
        navigator.canShare ? btn('Share to Facebook', () => saveToPhone(blob, fname, 'share'), { icon: 'upload' }) : null,
        ext === 'webm' ? h('p', { class: 'sub' }, 'This phone made a WebM file. Facebook takes it, but some gallery apps may not show it.') : null);
    } catch (e) {
      msg.textContent = e.message === 'cancelled' ? 'Export stopped.' : `The export didn't finish: ${e.message}`;
    } finally { lock?.release?.(); go1.hidden = false; cancel.hidden = true; barWrap.hidden = true; }
  };
  const go1 = btn('Export video', run, { icon: 'export' });
  const cancel = btn2('Stop export', () => abort?.abort(), { cls: 'center' }); cancel.hidden = true; barWrap.hidden = true;

  const el = h('div', { class: 'screen' }, header('Export'),
    h('div', { class: 'scroll pad col' },
      seg('Size', Object.entries(ASPECTS).map(([v, a]) => ({ value: v, label: v, sub: a.label })), opt.aspect, (v) => { opt.aspect = v; note(); }),
      seg('Quality', [{ value: 720, label: '720p', sub: 'Smaller file' }, { value: 1080, label: '1080p', sub: 'Sharper' }], opt.res, (v) => { opt.res = v; note(); }),
      seg('Smoothness', [{ value: 30, label: '30 fps' }, { value: 60, label: '60 fps' }], opt.fps, (v) => (opt.fps = v)),
      field('fname', 'File name', opt.name, (v) => (opt.name = v)),
      h('button', { class: 'item', type: 'button', onclick: () => toast('The cover maker is coming in phase two') }, icon('gallery', 22),
        h('span', { class: 'grow' }, h('b', {}, 'Cover'), h('small', {}, 'Coming in phase two')), icon('chev', 20)),
      sizeNote, go1, cancel, barWrap, msg, out));
  note();
  return { el, destroy: () => abort?.abort() };
}

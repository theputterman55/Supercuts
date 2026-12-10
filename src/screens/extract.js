// Extract audio: pick a video, choose the part, save the sound as M4A, MP3 or WAV.
import { h, icon, header, btn, btn2, seg, field, toast, thumbEl, go } from '../ui.js';
import { db } from '../db.js';
import { extractAudio, FORMATS } from '../engine/extract.js';
import { addMedia, decodeAudio, peaks, saveToPhone, safeName, urlFor } from '../media.js';
import { fmtTime } from '../engine/timeline.js';
import { loadSettings } from '../settings.js';
import { pickMedia } from './common.js';

export async function extractScreen(query) {
  const s = loadSettings();
  const st = { m: null, start: 0, end: 0, format: s.extractFormat, name: '' };
  const body = h('div', { class: 'col' });
  const pickBox = h('div', { class: 'col' });
  const waveC = h('canvas', { width: 600, height: 96 });
  const wave = h('div', { class: 'wave' }, waveC);
  const startR = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Start' });
  const endR = h('input', { type: 'range', min: 0, max: 1000, value: 1000, 'aria-label': 'End' });
  const range = h('div', { class: 'row', style: { justifyContent: 'space-between' } });
  const bar = h('div', {}); const barWrap = h('div', { class: 'bar' }, bar); barWrap.hidden = true;
  const msg = h('p', { class: 'sub big' }); const out = h('div', { class: 'col' });
  let pk = null;

  const drawWave = () => {
    const ctx = waveC.getContext('2d'); const W = waveC.width, H = waveC.height;
    ctx.clearRect(0, 0, W, H);
    const d = st.m?.duration || 1;
    const a = (st.start / d) * W, b = (st.end / d) * W;
    const n = pk?.length || 0;
    for (let i = 0; i < n; i++) {
      const x = (i / n) * W, bh = Math.max(2, pk[i] * (H - 8));
      ctx.fillStyle = x >= a && x <= b ? '#2ec4b6' : '#4a525c'; ctx.fillRect(x, (H - bh) / 2, Math.max(1, W / n - 1), bh);
    }
    ctx.fillStyle = '#fff'; ctx.fillRect(a - 1, 0, 3, H); ctx.fillRect(b - 2, 0, 3, H);
    range.replaceChildren(h('span', {}, `Start ${fmtTime(st.start)}`), h('b', {}, `${fmtTime(st.end - st.start)} long`), h('span', {}, `End ${fmtTime(st.end)}`));
  };
  startR.oninput = () => { st.start = Math.min((startR.value / 1000) * st.m.duration, st.end - 0.5); drawWave(); };
  endR.oninput = () => { st.end = Math.max((endR.value / 1000) * st.m.duration, st.start + 0.5); drawWave(); };

  async function choose(m) {
    st.m = m; st.start = 0; st.end = m.duration || 0; st.name = `${m.name} audio`; startR.value = 0; endR.value = 1000;
    pickBox.replaceChildren(h('div', { class: 'item' }, thumbEl(m, 56), h('span', { class: 'grow' }, h('b', {}, m.name), h('small', {}, fmtTime(m.duration))),
      h('button', { class: 'btn small', type: 'button', onclick: pick }, 'Change')));
    body.hidden = false; pk = null; drawWave(); out.replaceChildren(); msg.textContent = '';
    nameField.querySelector('input').value = st.name;
    try { pk = peaks(await decodeAudio(m.blob), 150); drawWave(); } catch { msg.textContent = 'Could not draw the sound wave, but you can still extract.'; }
  }
  const pick = () => pickMedia('Pick a video', ['video'], choose);
  const nameField = field('aname', 'Name', st.name, (v) => (st.name = v));

  const run = async () => {
    goBtn.disabled = true; barWrap.hidden = false; out.replaceChildren(); msg.textContent = 'Pulling out the sound…';
    try {
      const blob = await extractAudio(st.m.blob, { start: st.start, end: st.end, format: st.format, onProgress: (f) => { bar.style.width = `${Math.round(f * 100)}%`; } });
      const f = FORMATS[st.format]; const fname = `${safeName(st.name)}.${f.ext}`;
      const saved = await addMedia(blob, { kind: 'audio', name: st.name, sourceId: st.m.id });
      msg.textContent = `Done: ${fname}, ${(blob.size / 1e6).toFixed(1)} MB. It's in your Audio list too.`;
      out.replaceChildren(h('audio', { controls: true, src: urlFor(saved), style: { width: '100%' } }),
        btn('Save to phone', () => saveToPhone(blob, fname, s.saveTo).then((r) => r === 'downloaded' && toast('Saved to Downloads')), { icon: 'export' }),
        btn2('See all audio', () => go('#/audio'), { cls: 'center' }));
    } catch (e) { msg.textContent = e.message; }
    finally { goBtn.disabled = false; barWrap.hidden = true; }
  };
  const goBtn = btn('Extract audio', run, { icon: 'music' });
  body.hidden = true;
  body.append(h('h2', { class: 'sect' }, 'Part to keep'), wave,
    h('div', { class: 'slider' }, h('div', { class: 'row' }, h('span', {}, 'Start')), startR),
    h('div', { class: 'slider' }, h('div', { class: 'row' }, h('span', {}, 'End')), endR), range,
    seg('Format', Object.entries(FORMATS).map(([v, f]) => ({ value: v, label: f.label, sub: v === 'm4a' ? 'Best for phones' : v === 'mp3' ? 'Plays anywhere' : 'Full quality' })), st.format, (v) => (st.format = v)),
    nameField, goBtn, barWrap, msg, out);
  pickBox.append(h('div', { class: 'dash' }, h('p', {}, 'Pick the video to pull the sound from.'), btn('Pick a video', () => pick(), { icon: 'video' })));
  const el = h('div', { class: 'screen' }, header('Extract audio'), h('div', { class: 'scroll pad col' }, pickBox, body));
  const mid = new URLSearchParams(query).get('m');
  if (mid) { const m = await db.get('media', mid); if (m) await choose(m); }
  return { el };
}

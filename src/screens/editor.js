// The split editor: live preview, drag the divider or the reaction box, and the editor bar.
import { h, icon, header, btn, btn2, seg, sheet, editorBar, go, toast, thumbEl, toggle } from '../ui.js';
import { saveProject } from '../db.js';
import { Player } from '../engine/player.js';
import { ASPECTS, layoutRects } from '../engine/layout.js';
import { fmtTime, normalizeClip, clipLen } from '../engine/timeline.js';
import { loadProject, pickMedia, saveSoon, LAYOUT_NAMES } from './common.js';

export function previewSize(aspect, short = 540) {
  const a = ASPECTS[aspect] || ASPECTS['9:16'];
  return a.w <= a.h ? { w: short, h: Math.round((short * a.h) / a.w) } : { w: Math.round((short * a.w) / a.h), h: short };
}

// A stage that fits the screen, with a canvas sized to the project.
export function makeStage(p, maxH = '52dvh') {
  const a = ASPECTS[p.aspect] || ASPECTS['9:16'];
  const { w, h: ht } = previewSize(p.aspect);
  const canvas = h('canvas', { width: w, height: ht });
  const stage = h('div', { class: 'stage', style: { aspectRatio: `${a.w} / ${a.h}`, maxHeight: maxH, maxWidth: 'calc(100% - 2rem)', height: maxH } }, canvas);
  return { stage, canvas };
}

export function playRow(player) {
  const playBtn = h('button', { class: 'round', type: 'button', 'aria-label': 'Play' }, icon('play', 20));
  const range = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Position' });
  const time = h('span', { class: 'sub', style: { minWidth: '92px', textAlign: 'right' } }, '0:00 / 0:00');
  const set = () => { playBtn.replaceChildren(icon(player.playing ? 'pause' : 'play', 20)); playBtn.setAttribute('aria-label', player.playing ? 'Pause' : 'Play'); };
  playBtn.onclick = () => { player.playing ? player.pause() : player.play(); set(); };
  range.oninput = () => player.seek((range.value / 1000) * player.duration);
  player.onTime = (t) => { range.value = player.duration ? (t / player.duration) * 1000 : 0; time.textContent = `${fmtTime(t)} / ${fmtTime(player.duration)}`; };
  player.onEnd = set;
  return { el: h('div', { class: 'playrow' }, playBtn, range, time), refresh: () => { set(); player.onTime(player.t); } };
}

export async function editorScreen(id) {
  const loaded = await loadProject(id);
  if (!loaded) { go('#/projects'); return { el: h('div') }; }
  const { p, media } = loaded;
  const { stage, canvas } = makeStage(p);
  const player = new Player(canvas, p, media);
  const pr = playRow(player);
  const emptyHint = h('p', { class: 'hint' });
  const save = () => saveSoon(p);

  // Divider grip and box outline drawn on top of the preview.
  player.afterDraw = (r) => {
    const ctx = player.ctx;
    if (r.divider) {
      ctx.fillStyle = '#fff';
      if (r.divider.vertical) { ctx.fillRect(r.divider.x - 2, 0, 4, canvas.height); ctx.beginPath(); ctx.arc(r.divider.x, canvas.height / 2, 16, 0, 7); ctx.fill(); }
      else { ctx.fillRect(0, r.divider.y - 2, canvas.width, 4); ctx.beginPath(); ctx.arc(canvas.width / 2, r.divider.y, 16, 0, 7); ctx.fill(); }
    }
    for (const [k, label] of [['main', 'Main video'], ['overlay', 'Reaction']]) {
      if (p.tracks[k]) continue;
      const rr = r[k]; if (!rr) continue;
      ctx.fillStyle = k === 'main' ? '#2b3440' : '#3a2f45'; ctx.fillRect(rr.x + 2, rr.y + 2, rr.w - 4, rr.h - 4);
      ctx.fillStyle = '#c9d1d9'; ctx.font = `600 ${Math.round(canvas.width * 0.045)}px system-ui`; ctx.textAlign = 'center';
      ctx.fillText(`Tap to add ${label.toLowerCase()}`, rr.x + rr.w / 2, rr.y + rr.h / 2);
    }
  };

  const refresh = async () => {
    await player.load(); pr.refresh();
    emptyHint.textContent = !p.tracks.main ? 'Add the video you are reacting to first.' : !p.tracks.overlay ? 'Now record your reaction, or add one from your phone.' : 'Drag the white line or the box to adjust.';
  };
  const setClip = (k, m) => {
    const cur = p.tracks[k];
    p.tracks[k] = normalizeClip({ mediaId: m.id, in: 0, out: m.duration || 5, start: k === 'main' ? 0 : cur?.start || 0, vol: cur?.vol ?? (k === 'music' ? 0.5 : 1) }, m.duration || 5);
    media[m.id] = m; save(); refresh();
  };

  // Drag the divider, or move the reaction box. A quick tap on an empty spot adds a clip.
  // The picker opens when the finger lifts, so the same tap can't land on the new window and close it again.
  let drag = null, tap = null;
  stage.addEventListener('pointerdown', (e) => {
    const b = canvas.getBoundingClientRect();
    const x = ((e.clientX - b.left) / b.width) * canvas.width, y = ((e.clientY - b.top) / b.height) * canvas.height;
    const r = layoutRects(p.layout, canvas.width, canvas.height, p.split, p.pip, p.swap);
    const inR = (q) => q && x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h;
    tap = null;
    if (r.divider && (r.divider.vertical ? Math.abs(x - r.divider.x) < 40 : Math.abs(y - r.divider.y) < 40)) drag = { kind: 'split', b };
    else if (p.layout === 'pip' && inR(r.overlay) && p.tracks.overlay) drag = { kind: 'pip', b, ox: x - r.overlay.x, oy: y - r.overlay.y, r };
    else {
      const k = inR(r.overlay) ? 'overlay' : 'main';
      if (!p.tracks[k]) tap = { k, x: e.clientX, y: e.clientY, id: e.pointerId };
      return;
    }
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 12) tap = null;
    if (!drag) return;
    const b = drag.b;
    if (drag.kind === 'split') {
      const v = p.layout === 'side' ? (e.clientX - b.left) / b.width : (e.clientY - b.top) / b.height;
      p.split = Math.max(0.2, Math.min(0.8, p.swap ? 1 - v : v));
    } else {
      const x = ((e.clientX - b.left) / b.width) * canvas.width - drag.ox, y = ((e.clientY - b.top) / b.height) * canvas.height - drag.oy;
      const bw = drag.r.overlay.w, bh = drag.r.overlay.h;
      p.pip = { ...p.pip, x: Math.max(0, Math.min(1, x / Math.max(1, canvas.width - bw))), y: Math.max(0, Math.min(1, y / Math.max(1, canvas.height - bh))) };
    }
    player.draw();
  });
  const end = (e) => {
    if (drag) { drag = null; save(); }
    const t = tap; tap = null;
    if (t && e.type === 'pointerup' && e.pointerId === t.id) { e.preventDefault(); t.k === 'main' ? pickMain() : pickOverlay(); }
  };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  const pickMain = () => pickMedia('Main video', ['video', 'image'], (m) => setClip('main', m));
  const pickOverlay = () => pickMedia('Reaction', ['video', 'image'], (m) => setClip('overlay', m),
    (s) => btn('Record reaction', () => { s.close(); go(`#/record/${p.id}`); }, { icon: 'camera' }));

  const clipRow = (k, title, ic, pick) => {
    const c = p.tracks[k], m = c && media[c.mediaId];
    return h('div', { class: 'item' }, m ? thumbEl(m, 52) : h('span', { class: 'thumb', style: { width: '52px', height: '52px' } }, icon(ic, 22)),
      h('span', { class: 'grow' }, h('b', {}, title), h('small', {}, m ? `${m.name} · ${fmtTime(clipLen(c))}` : 'Empty')),
      h('button', { class: 'btn small', type: 'button', onclick: pick }, m ? 'Change' : 'Add'));
  };
  const clipsSheet = () => {
    const s = sheet('Clips', [
      clipRow('main', 'Main video', 'video', () => { s.close(); pickMain(); }),
      clipRow('overlay', 'Reaction', 'camera', () => { s.close(); pickOverlay(); }),
      clipRow('music', 'Music', 'music', () => { s.close(); pickMedia('Music', ['audio'], (m) => setClip('music', m)); }),
      clipRow('voice', 'Voice over', 'mic', () => { s.close(); pickMedia('Voice over', ['audio'], (m) => setClip('voice', m)); }),
      btn('Record reaction', () => { s.close(); go(`#/record/${p.id}`); }, { icon: 'camera' }),
      btn2('Trim on the timeline', () => { s.close(); go(`#/timeline/${p.id}`); }, { cls: 'center' })]);
  };
  const layoutSheet = () => {
    const sizeRow = h('div', { class: 'slider' });
    const drawSize = () => {
      const isPip = p.layout === 'pip';
      const val = isPip ? Math.round(p.pip.w * 100) : Math.round(p.split * 100);
      const out = h('span', {}, `${val}%`);
      sizeRow.replaceChildren(h('div', { class: 'row' }, h('span', {}, isPip ? 'Box size' : 'Main video share'), out),
        h('input', { type: 'range', min: isPip ? 20 : 20, max: isPip ? 60 : 80, value: val, 'aria-label': isPip ? 'Box size' : 'Main video share',
          oninput: (e) => { const v = e.target.value / 100; if (isPip) p.pip = { ...p.pip, w: v }; else p.split = v; out.textContent = `${e.target.value}%`; player.draw(); save(); } }));
    };
    drawSize();
    sheet('Layout', [
      seg('Layout', ['side', 'stack', 'pip'].map((v) => ({ value: v, label: LAYOUT_NAMES[v] })), p.layout, (v) => { p.layout = v; drawSize(); player.draw(); save(); }),
      sizeRow,
      toggle('Swap places', 'Put the reaction where the main video is', p.swap, (v) => { p.swap = v; player.draw(); save(); }),
      seg('Size', Object.entries(ASPECTS).map(([v, a]) => ({ value: v, label: v, sub: a.label })), p.aspect, async (v) => {
        p.aspect = v; await saveProject(p); location.reload(); })]);
  };
  const audioSheet = () => {
    const rows = [['main', 'Main video'], ['overlay', 'Reaction'], ['music', 'Music'], ['voice', 'Voice over']].filter(([k]) => p.tracks[k] && media[p.tracks[k].mediaId]?.kind !== 'image');
    sheet('Audio', rows.length ? [h('p', { class: 'sub' }, 'Set how loud each layer is in the final video.'), ...rows.map(([k, title]) => {
      const out = h('span', {}, `${Math.round((p.tracks[k].vol ?? 1) * 100)}%`);
      return h('div', { class: 'slider' }, h('div', { class: 'row' }, h('b', {}, title), out),
        h('input', { type: 'range', min: 0, max: 100, value: Math.round((p.tracks[k].vol ?? 1) * 100), 'aria-label': `${title} volume`,
          oninput: (e) => { p.tracks[k].vol = e.target.value / 100; out.textContent = `${e.target.value}%`; player.applyVolumes(); save(); } }));
    }), toggle('Clean up voice', 'Coming in phase two', false, () => {}, { disabled: true })] : [h('p', { class: 'sub big' }, 'Add a clip first.')]);
  };

  const el = h('div', { class: 'screen' },
    header(p.name, h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Export', onclick: () => go(`#/export/${p.id}`) }, icon('export', 22))),
    h('div', { class: 'scroll', style: { paddingTop: '.5rem' } }, stage, pr.el, emptyHint,
      h('div', { class: 'btns', style: { padding: '.75rem 1rem' } }, btn('Record reaction', () => go(`#/record/${p.id}`), { icon: 'camera' }))),
    editorBar(p.id, null, { clips: clipsSheet, layout: layoutSheet, audio: audioSheet }));
  await refresh();
  return { el, destroy: () => { player.destroy(); saveProject(p); } };
}

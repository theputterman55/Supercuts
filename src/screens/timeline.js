// The layered timeline: one row per layer. Drag a block to move it, drag its white ends to trim.
import { h, icon, header, editorBar, go, toast } from '../ui.js';
import { saveProject } from '../db.js';
import { Player } from '../engine/player.js';
import { clipLen, fmtTime, normalizeClip } from '../engine/timeline.js';
import { loadProject, pickMedia, saveSoon } from './common.js';
import { makeStage, playRow } from './editor.js';

const ROWS = [
  { k: 'main', label: 'Main', ic: 'video', color: 'var(--clip)', kinds: ['video', 'image'] },
  { k: 'overlay', label: 'Reaction', ic: 'camera', color: 'var(--cam)', kinds: ['video', 'image'] },
  { k: 'text', label: 'Text', ic: 'text', color: 'var(--card2)', soon: true },
  { k: 'music', label: 'Music', ic: 'music', color: 'var(--music)', kinds: ['audio'] },
  { k: 'voice', label: 'Voice', ic: 'mic', color: 'var(--voice)', kinds: ['audio'] },
];

export async function timelineScreen(id) {
  const loaded = await loadProject(id);
  if (!loaded) { go('#/projects'); return { el: h('div') }; }
  const { p, media } = loaded;
  const { stage, canvas } = makeStage(p, '34dvh');
  const player = new Player(canvas, p, media);
  const pr = playRow(player);
  const tl = h('div', { class: 'tl' });
  const ruler = h('div', { class: 'ruler' });
  const head = h('div', { class: 'playhead' });
  const info = h('p', { class: 'hint' }, 'Drag a block to move it. Drag its white ends to trim.');
  let sel = null;

  const span = () => Math.max(10, Math.ceil((player.duration || 0) + 2));
  const lanes = {};
  const laneW = () => lanes.main?.clientWidth || 300;
  const pxs = () => laneW() / span();

  function render() {
    tl.replaceChildren(ruler);
    const sp = span(); const step = sp > 60 ? 15 : sp > 30 ? 10 : 5;
    ruler.replaceChildren(...Array.from({ length: Math.floor(sp / step) + 1 }, (_, i) => h('span', { style: { left: `${((i * step) / sp) * 100}%` } }, fmtTime(i * step))));
    for (const R of ROWS) {
      const lane = h('div', { class: 'tl-lane' }); lanes[R.k] = lane;
      const c = p.tracks[R.k]; const m = c && media[c.mediaId];
      if (c && m) {
        const blk = h('div', { class: 'blk' + (sel === R.k ? ' sel' : ''), style: { left: `${((c.start || 0) / sp) * 100}%`, width: `${(clipLen(c) / sp) * 100}%`, background: R.color } },
          h('span', { class: 'hdl l', 'data-h': 'l' }), m.name, h('span', { class: 'hdl r', 'data-h': 'r' }));
        blk.addEventListener('pointerdown', (e) => startDrag(e, R.k, e.target.dataset.h || 'move', m));
        lane.append(blk);
      }
      lane.addEventListener('pointerdown', (e) => { if (e.target === lane) { const b = lane.getBoundingClientRect(); player.seek(((e.clientX - b.left) / b.width) * sp); } });
      const add = R.soon ? h('button', { class: 'tl-add', type: 'button', 'aria-label': `${R.label} is coming in phase two`, onclick: () => toast('Text is coming in phase two') }, icon('plus', 18))
        : h('button', { class: 'tl-add', type: 'button', 'aria-label': c ? `Change ${R.label}` : `Add ${R.label}`, onclick: () => pickMedia(R.label, R.kinds, (mm) => {
          const cur = p.tracks[R.k];
          p.tracks[R.k] = normalizeClip({ mediaId: mm.id, in: 0, out: mm.duration || 5, start: R.k === 'main' ? 0 : player.t, vol: cur?.vol ?? (R.k === 'music' ? 0.5 : 1) }, mm.duration || 5);
          media[mm.id] = mm; saveProject(p); player.load().then(() => { render(); pr.refresh(); });
        }) }, icon(c ? 'swap' : 'plus', 18));
      tl.append(h('div', { class: 'tl-row' }, h('div', { class: 'tl-lbl' }, icon(R.ic, 18), h('span', {}, R.label), add), lane));
    }
    tl.append(head); moveHead();
  }
  function moveHead() { const lane = lanes.main; if (!lane) return; head.style.left = `${lane.offsetLeft + (player.t / span()) * laneW()}px`; }

  function startDrag(e, k, mode, m) {
    e.stopPropagation(); sel = k;
    const c = p.tracks[k]; const x0 = e.clientX; const orig = { ...c }; const fileDur = m.duration || orig.out;
    const target = e.currentTarget; target.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const dt = (ev.clientX - x0) / pxs();
      let n = { ...orig };
      if (mode === 'move') n.start = k === 'main' ? 0 : Math.max(0, orig.start + dt);
      else if (mode === 'l') { const inn = Math.max(0, Math.min(orig.out - 0.2, orig.in + dt)); n.in = inn; if (k !== 'main') n.start = Math.max(0, orig.start + (inn - orig.in)); }
      else n.out = Math.min(fileDur, Math.max(orig.in + 0.2, orig.out + dt));
      p.tracks[k] = normalizeClip(n, fileDur);
      const cc = p.tracks[k]; const sp = span();
      target.style.left = `${(cc.start / sp) * 100}%`; target.style.width = `${(clipLen(cc) / sp) * 100}%`;
      info.textContent = `${m.name}: starts ${fmtTime(cc.start)}, ${fmtTime(clipLen(cc))} long`;
      player.seek(mode === 'r' ? cc.start + clipLen(cc) - 0.05 : cc.start);
    };
    const up = () => { target.removeEventListener('pointermove', move); target.removeEventListener('pointerup', up); saveSoon(p, 0); render(); pr.refresh(); };
    target.addEventListener('pointermove', move); target.addEventListener('pointerup', up);
  }

  const onTime = player.onTime; player.onTime = (t) => { onTime(t); moveHead(); };
  const el = h('div', { class: 'screen' }, header(`${p.name}: timeline`),
    h('div', { class: 'scroll', style: { paddingTop: '.5rem' } }, stage, pr.el, tl, info),
    editorBar(p.id, 'Trim', { clips: () => history.back(), layout: () => history.back(), audio: () => history.back() }));
  await player.load(); pr.refresh();
  requestAnimationFrame(render);
  const onResize = () => render(); addEventListener('resize', onResize);
  return { el, destroy: () => { removeEventListener('resize', onResize); player.destroy(); saveProject(p); } };
}

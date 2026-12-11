// New project: pick a layout and a size, name it, then open the editor.
import { h, header, btn, seg, field, go, toast } from '../ui.js';
import { uid } from '../db.js';
import { saveProject } from '../db.js';
import { loadSettings } from '../settings.js';
import { LAYOUT_NAMES } from './common.js';

const LAYOUTS = [
  { value: 'side', sub: 'Two videos next to each other', mini: () => [h('div', { class: 'a', style: { flex: 1 } }), h('div', { class: 'b', style: { flex: 1, borderLeft: '2px solid #fff' } })] },
  { value: 'stack', sub: 'One video above the other', mini: () => [h('div', { style: { display: 'flex', flexDirection: 'column', flex: 1 } }, h('div', { class: 'a', style: { flex: 1 } }), h('div', { class: 'b', style: { flex: 1, borderTop: '2px solid #fff' } }))] },
  { value: 'pip', sub: 'Your face in a box over the video', mini: () => [h('div', { class: 'a', style: { flex: 1 } }), h('div', { class: 'b', style: { position: 'absolute', right: '8px', bottom: '8px', width: '34%', height: '52%', border: '2px solid #fff', borderRadius: '6px' } })] },
  { value: 'cutout', sub: 'Coming in phase two', soon: true, mini: () => [h('div', { class: 'a', style: { flex: 1 } }), h('div', { class: 'l', style: { position: 'absolute', left: '30%', bottom: 0, width: '40%', height: '70%', borderRadius: '40% 40% 0 0', opacity: '.8' } })] },
];

// Name sits on one line beside its label so the whole page fits one phone screen.
const slimField = (el) => { el.classList.add('slim'); return el; };

export async function newProjectScreen() {
  const s = loadSettings();
  let n = 1; try { n = Number(localStorage.getItem('supercuts.count') || 0) + 1; } catch {}
  const state = { name: `Project ${n}`, layout: s.layout, aspect: s.aspect };
  const grid = h('div', { class: 'lgrid' });
  for (const L of LAYOUTS) {
    const card = h('button', { class: 'lcard', type: 'button', 'aria-pressed': String(L.value === state.layout), onclick: () => {
      if (L.soon) return toast('Background cutout is coming in phase two');
      for (const c of grid.children) c.setAttribute('aria-pressed', 'false');
      card.setAttribute('aria-pressed', 'true'); state.layout = L.value;
    } }, h('div', { class: 'mini' }, L.mini()), h('b', {}, L.soon ? 'Cutout' : LAYOUT_NAMES[L.value]), h('small', {}, L.sub));
    grid.append(card);
  }
  const create = async () => {
    const p = { id: uid(), name: state.name.trim() || `Project ${n}`, created: Date.now(), layout: state.layout, split: 0.5, pip: { x: 0.92, y: 0.92, w: 0.36 }, swap: false, aspect: state.aspect,
      tracks: { main: null, overlay: null, music: null, voice: null } };
    await saveProject(p);
    try { localStorage.setItem('supercuts.count', String(n)); } catch {}
    // Replace this page so back from the editor skips the picker.
    history.replaceState({ depth: history.state?.depth ?? 0 }, '', `#/editor/${p.id}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  };
  return { el: h('div', { class: 'screen' }, header('New project'),
    h('div', { class: 'scroll pad col tight' },
      slimField(field('pname', 'Name', state.name, (v) => (state.name = v))),
      h('h2', { class: 'sect' }, 'Layout'), grid,
      seg('Size', [{ value: '9:16', label: '9:16', sub: 'Reels' }, { value: '4:5', label: '4:5', sub: 'Feed' }, { value: '1:1', label: '1:1', sub: 'Square' }, { value: '16:9', label: '16:9', sub: 'Wide' }], state.aspect, (v) => (state.aspect = v)),
      h('p', { class: 'sub' }, 'You can change the layout and size later.'),
      btn('Create project', create, { icon: 'check' }))) };
}

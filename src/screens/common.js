// Shared bits for screens: a project's media, a media picker sheet, small formatting.
import { h, icon, sheet, thumbEl, fileInput, toast, btn } from '../ui.js';
import { db, listMedia, saveProject } from '../db.js';
import { addMedia, kindOf } from '../media.js';
import { fmtTime } from '../engine/timeline.js';

export const ago = (t) => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400); return d === 1 ? 'yesterday' : `${d} days ago`;
};
export const mb = (n) => (n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : (n / 1e6).toFixed(1) + ' MB');
export const LAYOUT_NAMES = { side: 'Side by side', stack: 'Top and bottom', pip: 'Reaction box' };

export async function loadProject(id) {
  const p = await db.get('projects', id);
  if (!p) return null;
  const media = {};
  for (const c of Object.values(p.tracks)) if (c?.mediaId && !media[c.mediaId]) media[c.mediaId] = await db.get('media', c.mediaId);
  return { p, media };
}

let saveT;
export function saveSoon(p, ms = 400) { clearTimeout(saveT); saveT = setTimeout(() => saveProject(p), ms); }

// Add files from the phone into the library, with a toast for each step.
export async function importFiles(files, kinds) {
  const added = [];
  for (const f of files) {
    const k = kindOf(f);
    if (kinds && !kinds.includes(k)) { toast(`${f.name} is not a ${kinds.join(' or ')} file`); continue; }
    toast(`Adding ${f.name || 'file'}…`, 8000);
    added.push(await addMedia(f, { kind: k, origName: f.name }));
  }
  if (added.length) toast(added.length === 1 ? `Added ${added[0].name}` : `Added ${added.length} files`);
  return added;
}

// Pick one item from the library (filtered by kind), or add one from the phone.
export function pickMedia(title, kinds, onpick, extra) {
  const accept = kinds.map((k) => k + '/*').join(',');
  const body = h('div', { class: 'col' });
  const s = sheet(title, body);
  body.append(h('div', { class: 'btns' },
    btn('Add from phone', () => fileInput({ accept, multiple: false }, async (files) => {
      const [m] = await importFiles(files, kinds); if (m) { s.close(); onpick(m); }
    }), { icon: 'upload' }), extra ? extra(s) : null));
  const list = h('div', { class: 'list' });
  body.append(h('p', { class: 'sub' }, 'Or pick from your library'), list);
  Promise.all(kinds.map((k) => listMedia(k))).then((groups) => {
    const items = groups.flat().sort((a, b) => b.created - a.created);
    if (!items.length) list.append(h('p', { class: 'sub' }, 'Nothing here yet.'));
    for (const m of items) list.append(h('button', { class: 'item', type: 'button', onclick: () => { s.close(); onpick(m); } },
      thumbEl(m, 52), h('span', { class: 'grow' }, h('b', {}, m.name), h('small', {}, `${fmtTime(m.duration)} · ${ago(m.created)}`)), icon('chev', 20)));
  });
  return s;
}

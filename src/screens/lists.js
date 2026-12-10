// Projects, Videos, Audio and Tools screens.
import { h, icon, header, footer, btn, thumbEl, go, sheet, btn2, toast, confirmBox, fileInput } from '../ui.js';
import { db, listProjects, listMedia } from '../db.js';
import { fmtTime } from '../engine/timeline.js';
import { saveToPhone, safeName, urlFor } from '../media.js';
import { loadSettings } from '../settings.js';
import { FORMATS } from '../engine/extract.js';
import { ago, mb, LAYOUT_NAMES, importFiles } from './common.js';

export async function projectsScreen() {
  const projects = await listProjects();
  const list = h('div', { class: 'list' });
  if (!projects.length) list.append(h('div', { class: 'dash' }, 'No projects yet.'));
  for (const p of projects) {
    list.append(h('div', { class: 'item' },
      h('a', { class: 'grow', href: `#/editor/${p.id}`, style: { color: 'inherit', textDecoration: 'none' } },
        h('b', {}, p.name), h('small', {}, `${LAYOUT_NAMES[p.layout]} · ${p.aspect} · ${ago(p.updated)}`)),
      h('button', { class: 'iconbtn', type: 'button', 'aria-label': `Delete ${p.name}`, onclick: () => confirmBox(`Delete ${p.name}?`, 'The project goes away. Your videos stay in your library.', 'Delete project', async () => { await db.del('projects', p.id); location.reload(); }) }, icon('trash', 20))));
  }
  return { el: h('div', { class: 'screen' }, header('Projects'),
    h('div', { class: 'scroll pad col' }, btn('New project', () => go('#/new'), { icon: 'plus' }), list), footer('Projects')) };
}

function mediaRow(m, extra) {
  return h('div', { class: 'item' }, thumbEl(m, 56),
    h('span', { class: 'grow' }, h('b', {}, m.name), h('small', {}, `${fmtTime(m.duration)} · ${mb(m.size)} · ${ago(m.created)}`)), extra);
}

function itemSheet(m) {
  const ext = (m.type.split('/')[1] || 'bin').split(';')[0].replace('quicktime', 'mov').replace('mpeg', 'mp3');
  const player = m.kind === 'audio' ? h('audio', { controls: true, src: urlFor(m), style: { width: '100%' } })
    : m.kind === 'video' ? h('video', { controls: true, playsinline: true, src: urlFor(m), style: { width: '100%', maxHeight: '45dvh', borderRadius: '10px', background: '#000' } }) : null;
  const s = sheet(m.name, [player,
    btn('Save to phone', () => saveToPhone(m.blob, `${safeName(m.name)}.${ext}`, loadSettings().saveTo), { icon: 'export' }),
    m.kind === 'video' ? btn('Extract audio', () => { s.close(); go(`#/extract?m=${m.id}`); }, { icon: 'music' }) : null,
    btn2('Delete from library', () => confirmBox(`Delete ${m.name}?`, 'Projects that use it will show an empty spot.', 'Delete', async () => { await db.del('media', m.id); s.close(); location.reload(); }), { cls: 'center' })]);
}

export async function videosScreen() {
  const items = [...await listMedia('video'), ...await listMedia('image')].sort((a, b) => b.created - a.created);
  const list = h('div', { class: 'list' });
  if (!items.length) list.append(h('div', { class: 'dash' }, 'Videos and photos you add show here.'));
  for (const m of items) list.append(mediaRow(m, h('button', { class: 'iconbtn', type: 'button', 'aria-label': `Open ${m.name}`, onclick: () => itemSheet(m) }, icon('chev', 20))));
  return { el: h('div', { class: 'screen' }, header('Videos'),
    h('div', { class: 'scroll pad col' }, btn('Upload', () => go('#/upload'), { icon: 'upload' }), list), footer('Videos')) };
}

export async function audioScreen() {
  const items = await listMedia('audio');
  const extracted = items.filter((a) => a.sourceId), other = items.filter((a) => !a.sourceId);
  const section = (title, arr, empty) => [h('h2', { class: 'sect' }, title),
    arr.length ? h('div', { class: 'list' }, arr.map((m) => mediaRow(m, h('button', { class: 'iconbtn', type: 'button', 'aria-label': `Open ${m.name}`, onclick: () => itemSheet(m) }, icon('chev', 20)))))
      : h('p', { class: 'sub' }, empty)];
  return { el: h('div', { class: 'screen' }, header('Audio'),
    h('div', { class: 'scroll pad col' },
      h('div', { class: 'btns' }, btn('Extract audio', () => go('#/extract'), { icon: 'music' }),
        btn('Add music', () => fileInput({ accept: 'audio/*' }, (f) => importFiles(f, ['audio']).then(() => location.reload())), { icon: 'plus' })),
      section('Extracted', extracted, 'Sound you pull out of videos shows here.'),
      section('Music and voice', other, 'Songs and voice files you add show here.')),
    footer('Audio')) };
}

export async function toolsScreen() {
  const row = (ic, title, sub, href, soon) => h(soon ? 'button' : 'a', { class: 'item', href: soon ? null : href, type: soon ? 'button' : null, onclick: soon ? () => toast(`${title} is coming in phase two`) : null },
    h('span', { class: 'thumb', style: { width: '48px', height: '48px', background: 'var(--card2)', color: 'var(--teal)' } }, icon(ic, 24)),
    h('span', { class: 'grow' }, h('b', {}, title), h('small', {}, soon ? 'Coming in phase two' : sub)), icon('chev', 20));
  return { el: h('div', { class: 'screen' }, header('Tools'),
    h('div', { class: 'scroll pad list' },
      row('plus', 'New project', 'Pick a layout and add your clips', '#/new'),
      row('upload', 'Upload', 'Add videos, photos and music from your phone', '#/upload'),
      row('music', 'Extract audio', `Pull the sound out of a video as ${FORMATS[loadSettings().extractFormat].label}`, '#/extract'),
      row('gear', 'Settings', 'Dark mode, text size, export defaults', '#/settings'),
      row('mic', 'AI assistant', '', '', true),
      row('cc', 'Auto captions', '', '', true),
      row('layer', 'Background cutout', '', '', true)),
    footer('Tools')) };
}

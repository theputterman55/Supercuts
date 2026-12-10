// Upload: add videos, photos and music from the phone into the library.
import { h, icon, header, fileInput, thumbEl, btn, go } from '../ui.js';
import { fmtTime } from '../engine/timeline.js';
import { importFiles, mb } from './common.js';

export async function uploadScreen() {
  const list = h('div', { class: 'list' });
  const add = (opts, kinds) => fileInput(opts, async (files) => {
    const added = await importFiles(files, kinds);
    for (const m of added) list.prepend(h('div', { class: 'item' }, thumbEl(m, 56),
      h('span', { class: 'grow' }, h('b', {}, m.name), h('small', {}, `${m.kind} · ${fmtTime(m.duration)} · ${mb(m.size)}`)), icon('check', 22)));
    if (added.length) done.hidden = false;
  });
  const done = btn('Start a project', () => go('#/new'), { icon: 'plus' }); done.hidden = true;
  return { el: h('div', { class: 'screen' }, header('Upload'),
    h('div', { class: 'scroll pad col' },
      h('p', { class: 'sub big' }, 'Pick what to add. Files stay on this phone.'),
      h('div', { class: 'tiles3' },
        h('button', { type: 'button', onclick: () => add({ accept: 'video/*,image/*' }, ['video', 'image']) }, icon('gallery', 30), 'Gallery'),
        h('button', { type: 'button', onclick: () => add({ accept: 'video/*,image/*,audio/*' }, null) }, icon('folder', 30), 'Files'),
        h('button', { type: 'button', onclick: () => add({ accept: 'video/*', capture: 'user', multiple: false }, ['video']) }, icon('camera', 30), 'Camera')),
      h('div', { class: 'tiles3' },
        h('button', { type: 'button', onclick: () => add({ accept: 'audio/*' }, ['audio']) }, icon('music', 30), 'Music')),
      h('h2', { class: 'sect' }, 'Added just now'), list, done)) };
}

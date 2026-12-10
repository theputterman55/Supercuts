// Home: the 2x2 dashboard (Projects, Videos, Audio, Tools) and the app footer.
import { h, icon, footer, toast } from '../ui.js';
import { listProjects, listMedia } from '../db.js';
import { thumbEl } from '../ui.js';
import { ago, LAYOUT_NAMES } from './common.js';
import { aiStatus } from '../settings.js';

function tile(title, ic, href, count, body) {
  return h('a', { class: 'tile', href },
    h('div', { class: 'tile-hd' }, icon(ic, 22), h('b', {}, title), h('span', { class: 'chev' }, icon('chev', 18))),
    count != null ? h('div', { class: 'count' }, count) : null, body);
}

export async function homeScreen() {
  const [projects, videos, audio] = await Promise.all([listProjects(), listMedia('video'), listMedia('audio')]);
  const extracted = audio.filter((a) => a.sourceId);
  const projBody = projects.length
    ? h('div', { class: 'col' }, projects.slice(0, 3).map((p) => h('div', { class: 'tline' }, h('span', {}, h('b', {}, p.name), h('small', {}, `${LAYOUT_NAMES[p.layout]} · ${ago(p.updated)}`)))))
    : h('div', { class: 'empty' }, 'No projects yet. Start one from Tools.');
  const vidBody = videos.length ? h('div', { class: 'tgrid' }, videos.slice(0, 4).map((m) => thumbEl(m, 62))) : h('div', { class: 'empty' }, 'Videos you add show here.');
  const audBody = audio.length
    ? h('div', { class: 'col' }, audio.slice(0, 3).map((a) => h('div', { class: 'tline' }, icon('music', 18), h('span', {}, h('b', {}, a.name), h('small', {}, a.sourceId ? 'Extracted' : 'Added')))))
    : h('div', { class: 'empty' }, 'Sound you pull out of videos shows here.');
  const tools = h('div', { class: 'col', style: { gap: '8px' } },
    h('a', { class: 'tbtn', href: '#/new' }, icon('plus', 18), 'New project'),
    h('a', { class: 'tbtn', href: '#/upload' }, icon('upload', 18), 'Upload'),
    h('a', { class: 'tbtn', href: '#/extract' }, icon('music', 18), 'Extract audio'),
    h('a', { class: 'tbtn', href: '#/settings' }, icon('gear', 18), 'Settings'));
  const ai = aiStatus();
  const aiLabel = h('div', { class: 'ai-tag' + (ai.on ? ' on' : ''), role: 'status' },
    h('span', { class: 'ai-tag-top' }, h('i', { class: 'dot' }), ai.title),
    ai.note ? h('span', { class: 'ai-tag-note' }, ai.note) : null);
  const el = h('div', { class: 'screen' },
    h('header', { class: 'home-hdr' }, h('h1', {}, 'Supercuts'), aiLabel,
      h('button', { class: 'mic', type: 'button', 'aria-label': 'Ask Supercuts', onclick: () => toast('The voice assistant is coming in phase two') }, icon('mic', 22))),
    h('div', { class: 'scroll' }, h('div', { class: 'grid2' },
      tile('Projects', 'layer', '#/projects', `${projects.length} ${projects.length === 1 ? 'project' : 'projects'}`, projBody),
      tile('Videos', 'video', '#/videos', `${videos.length} ${videos.length === 1 ? 'clip' : 'clips'}`, vidBody),
      tile('Audio', 'music', '#/audio', `${extracted.length} extracted ${extracted.length === 1 ? 'file' : 'files'}`, audBody),
      tile('Tools', 'tool', '#/tools', null, tools))),
    footer('Home'));
  return { el };
}

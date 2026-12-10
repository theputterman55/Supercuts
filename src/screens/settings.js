// Settings, with the Save button: white, red when changed, then a green check for two seconds.
import { h, icon, header, seg, toggle, toast, confirmBox, footer } from '../ui.js';
import { loadSettings, saveSettings, DEFAULTS } from '../settings.js';
import { db, listMedia, listProjects } from '../db.js';
import { mb } from './common.js';

export async function settingsScreen() {
  const saved = loadSettings();
  const s = { ...saved };
  const save = h('button', { class: 'btn save', type: 'button' }, 'Save');
  const mark = () => { const changed = JSON.stringify(s) !== JSON.stringify(loadSettings()); save.classList.toggle('changed', changed); save.classList.remove('done'); save.replaceChildren('Save'); };
  save.onclick = () => {
    saveSettings(s); save.classList.remove('changed'); save.classList.add('done'); save.replaceChildren(icon('check', 20), 'Saved');
    setTimeout(() => { save.classList.remove('done'); save.replaceChildren('Save'); }, 2000);
  };
  const set = (k) => (v) => { s[k] = v; mark(); };
  const sect = (t) => h('h2', { class: 'sect' }, t);

  const [media, projects] = await Promise.all([listMedia(), listProjects()]);
  const used = media.reduce((a, m) => a + (m.size || 0), 0);
  let quota = '';
  try { const e = await navigator.storage?.estimate?.(); if (e?.quota) quota = ` of about ${mb(e.quota)} this browser allows`; } catch {}

  const el = h('div', { class: 'screen' }, header('Settings'),
    h('div', { class: 'scroll pad col' },
      sect('Appearance'),
      seg('Theme', [{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'system', label: 'Match phone' }], s.theme, set('theme')),
      seg('Text size', [{ value: 'normal', label: 'Normal' }, { value: 'large', label: 'Large' }, { value: 'xl', label: 'Extra large' }], s.textSize, set('textSize')),
      sect('AI assistant'),
      toggle('Voice assistant', 'Coming in phase two', false, () => {}, { disabled: true }),
      toggle('Auto captions', 'Coming in phase two', false, () => {}, { disabled: true }),
      sect('Editing defaults'),
      seg('Starting layout', [{ value: 'side', label: 'Side by side' }, { value: 'stack', label: 'Top and bottom' }, { value: 'pip', label: 'Reaction box' }], s.layout, set('layout')),
      sect('Export'),
      seg('Size', [{ value: '9:16', label: '9:16', sub: 'Reels' }, { value: '4:5', label: '4:5', sub: 'Feed' }, { value: '1:1', label: '1:1', sub: 'Square' }, { value: '16:9', label: '16:9', sub: 'Wide' }], s.aspect, set('aspect')),
      seg('Quality', [{ value: 720, label: '720p' }, { value: 1080, label: '1080p' }], s.resolution, set('resolution')),
      seg('Smoothness', [{ value: 30, label: '30 fps' }, { value: 60, label: '60 fps' }], s.fps, set('fps')),
      seg('Save files by', [{ value: 'download', label: 'Download', sub: 'To Downloads' }, { value: 'share', label: 'Share sheet', sub: 'Pick an app' }], s.saveTo, set('saveTo')),
      sect('Audio'),
      seg('Extract as', [{ value: 'm4a', label: 'M4A' }, { value: 'mp3', label: 'MP3' }, { value: 'wav', label: 'WAV' }], s.extractFormat, set('extractFormat')),
      sect('Storage'),
      h('p', { class: 'sub big' }, `${media.length} files and ${projects.length} projects use ${mb(used)}${quota}. Everything stays on this phone.`),
      h('button', { class: 'btn2 center', type: 'button', onclick: () => confirmBox('Delete everything?', 'This removes every project and file in Supercuts on this phone. It can\'t be undone.', 'Delete everything', async () => {
        for (const m of media) await db.del('media', m.id); for (const p of projects) await db.del('projects', p.id); toast('Everything deleted'); location.reload();
      }) }, icon('trash', 20), 'Delete everything'),
      h('button', { class: 'btn2 center', type: 'button', onclick: () => confirmBox('Reset settings?', 'Every setting goes back to how it started.', 'Reset settings', () => { saveSettings({ ...DEFAULTS }); location.reload(); }) }, 'Reset to defaults'),
      sect('About'),
      h('p', { class: 'sub big' }, 'Supercuts 0.1.0, phase one. Works offline once installed.'),
      h('div', { class: 'savebar' }, save)), footer('Tools'));
  return { el };
}

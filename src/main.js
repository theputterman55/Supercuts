// Supercuts: start-up, the page router and the offline service worker.
import './style.css';
import { applySettings } from './settings.js';
import { h } from './ui.js';
import { homeScreen } from './screens/home.js';
import { projectsScreen, videosScreen, audioScreen, toolsScreen } from './screens/lists.js';
import { newProjectScreen } from './screens/newproject.js';
import { editorScreen } from './screens/editor.js';
import { recordScreen } from './screens/record.js';
import { uploadScreen } from './screens/upload.js';
import { timelineScreen } from './screens/timeline.js';
import { exportScreen } from './screens/exportscreen.js';
import { extractScreen } from './screens/extract.js';
import { settingsScreen } from './screens/settings.js';

applySettings();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => applySettings());

const routes = {
  home: homeScreen, projects: projectsScreen, videos: videosScreen, audio: audioScreen, tools: toolsScreen,
  new: newProjectScreen, upload: uploadScreen, extract: extractScreen, settings: settingsScreen,
  editor: editorScreen, timeline: timelineScreen, record: recordScreen, export: exportScreen,
};

const app = document.getElementById('app');
let current = null, depth = 0, seq = 0;

// Each new page gets a depth, so back goes one page back and the first page goes home.
if (!history.state) history.replaceState({ depth: 0 }, '');
depth = history.state.depth;

async function render() {
  if (!history.state) history.replaceState({ depth: depth + 1 }, '');
  depth = history.state.depth;
  const [path, query = ''] = (location.hash.slice(2) || 'home').split('?');
  const [name, id] = path.split('/');
  const make = routes[name] || routes.home;
  const my = ++seq;
  document.querySelectorAll('.sheet-wrap').forEach((s) => s.remove());
  try {
    const next = await (id ? make(id, query) : make(query));
    if (my !== seq) { next.destroy?.(); return; }
    current?.destroy?.();
    current = next;
    app.replaceChildren(next.el);
    window.scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    app.replaceChildren(h('div', { class: 'boot' }, `Something went wrong: ${e.message}`));
  }
}
addEventListener('hashchange', render);
render();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

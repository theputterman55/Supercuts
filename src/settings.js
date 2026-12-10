// App settings, kept in this browser's local storage.
const KEY = 'supercuts.settings';
export const DEFAULTS = {
  theme: 'dark',          // dark | light | system
  textSize: 'large',      // normal | large | xl
  layout: 'side',         // starting layout for new projects
  aspect: '9:16',         // default export size
  resolution: 1080,       // 720 | 1080
  fps: 30,                // 30 | 60
  saveTo: 'download',     // download | share
  extractFormat: 'm4a',   // m4a | mp3 | wav
  aiKey: '',              // API key for the phase two assistant; the Home label reads AI on once it's set
};
// What the Home label next to the mic says.
export function aiStatus(s = loadSettings()) {
  const on = typeof s.aiKey === 'string' && s.aiKey.trim().length > 0;
  return on ? { on, title: 'AI on', note: '' } : { on, title: 'AI off', note: 'Needs API key' };
}
export function loadSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return { ...DEFAULTS, ...(memSettings || {}) }; }
}
let memSettings = null;
export function saveSettings(s) { memSettings = { ...s }; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} applySettings(s); }
export function applySettings(s = loadSettings()) {
  const root = document.documentElement;
  const dark = s.theme === 'dark' || (s.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.theme = dark ? 'dark' : 'light';
  root.style.fontSize = { normal: '16px', large: '17.5px', xl: '19px' }[s.textSize] || '17.5px';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#0d0f12' : '#f4f6f8';
}

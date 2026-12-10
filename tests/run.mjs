import assert from 'node:assert/strict';
import { outputSize, layoutRects, coverCrop } from '../src/engine/layout.js';
import { aiStatus } from '../src/settings.js';
import { projectDuration, sourceTime, normalizeClip, fmtTime } from '../src/engine/timeline.js';

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok', name); };

t('AI label off until a key is saved', () => {
  assert.deepEqual(aiStatus({ aiKey: '' }), { on: false, title: 'AI off', note: 'Needs API key' });
  assert.equal(aiStatus({ aiKey: '   ' }).on, false);
  assert.equal(aiStatus({}).on, false);
  assert.deepEqual(aiStatus({ aiKey: 'sk-123' }), { on: true, title: 'AI on', note: '' });
});
t('output sizes', () => {
  assert.deepEqual(outputSize('9:16', 1080), { width: 1080, height: 1920 });
  assert.deepEqual(outputSize('9:16', 720), { width: 720, height: 1280 });
  assert.deepEqual(outputSize('4:5', 1080), { width: 1080, height: 1350 });
  assert.deepEqual(outputSize('1:1', 1080), { width: 1080, height: 1080 });
  assert.deepEqual(outputSize('16:9', 1080), { width: 1920, height: 1080 });
});
t('side split 60/40', () => {
  const r = layoutRects('side', 1080, 1920, 0.6);
  assert.deepEqual(r.main, { x: 0, y: 0, w: 648, h: 1920 });
  assert.deepEqual(r.overlay, { x: 648, y: 0, w: 432, h: 1920 });
  assert.equal(r.divider.x, 648);
});
t('stack split clamps', () => {
  const r = layoutRects('stack', 1080, 1920, 0.95);
  assert.equal(r.main.h, Math.round(1920 * 0.8));
});
t('swap sides', () => {
  const r = layoutRects('side', 1000, 1000, 0.5, undefined, true);
  assert.equal(r.main.x, 500);
  assert.equal(r.overlay.x, 0);
});
t('pip box inside frame', () => {
  const r = layoutRects('pip', 1080, 1920, 0.5, { x: 1, y: 1, w: 0.34 });
  assert.ok(r.overlay.x + r.overlay.w <= 1080 && r.overlay.y + r.overlay.h <= 1920);
  assert.deepEqual(r.main, { x: 0, y: 0, w: 1080, h: 1920 });
});
t('cover crop', () => {
  const c = coverCrop(1920, 1080, 1080, 1920);
  assert.ok(Math.abs(c.sw / c.sh - 1080 / 1920) < 1e-6);
  assert.equal(c.sy, 0);
});
t('project duration and source time', () => {
  const p = { tracks: { main: { mediaId: 'a', in: 2, out: 12, start: 0 }, overlay: { mediaId: 'b', in: 0, out: 30, start: 1 } } };
  assert.equal(projectDuration(p), 10);
  assert.equal(sourceTime(p.tracks.main, 3), 5);
  assert.equal(sourceTime(p.tracks.overlay, 0.5), null);
  assert.equal(sourceTime(p.tracks.overlay, 2), 1);
  assert.equal(sourceTime(p.tracks.main, 10), null);
});
t('normalize clip', () => {
  const c = normalizeClip({ in: 9, out: 3, start: -2 }, 10);
  assert.ok(c.in < c.out && c.out <= 10 && c.start === 0);
});
t('time format', () => { assert.equal(fmtTime(65.4), '1:05'); assert.equal(fmtTime(0), '0:00'); });
console.log(`${n} checks passed`);

// Record reaction: the main video plays in its spot while the front camera records you in the other spot.
import { h, icon, header, btn, toast, go } from '../ui.js';
import { saveProject } from '../db.js';
import { Player } from '../engine/player.js';
import { drawFrame } from '../engine/compose.js';
import { addMedia } from '../media.js';
import { normalizeClip } from '../engine/timeline.js';
import { loadProject } from './common.js';
import { makeStage } from './editor.js';

export async function recordScreen(id) {
  const loaded = await loadProject(id);
  if (!loaded) { go('#/projects'); return { el: h('div') }; }
  const { p, media } = loaded;
  const { stage, canvas } = makeStage(p, '62dvh');
  const ctx = canvas.getContext('2d');
  const player = new Player(canvas, p, media);
  const cam = h('video', { playsinline: true, muted: true, autoplay: true });
  cam.muted = true;
  let stream = null, facing = 'user', rec = null, chunks = [], startT = 0, raf = 0, recStart = 0;
  const count = h('div', { class: 'countdown', 'aria-live': 'polite' });
  const timer = h('span', { class: 'chip', style: { top: '10px', left: '10px' } }, 'Ready');
  stage.append(count, timer);
  const status = h('p', { class: 'hint' }, 'Headphones keep the video sound out of your recording.');

  const loop = () => {
    const frames = player.frames();
    if (cam.readyState >= 2) frames.overlay = { src: cam, w: cam.videoWidth, h: cam.videoHeight, mirror: facing === 'user' };
    drawFrame(ctx, canvas.width, canvas.height, { ...p, tracks: { ...p.tracks, overlay: { mediaId: 'cam', in: 0, out: 1e9, start: 0 } } }, frames);
    if (rec) timer.textContent = `● ${Math.floor((performance.now() - recStart) / 1000)}s`;
    raf = requestAnimationFrame(loop);
  };
  async function startCam() {
    stream?.getTracks().forEach((t) => t.stop());
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: { echoCancellation: true, noiseSuppression: true } });
      cam.srcObject = stream; await cam.play().catch(() => {});
    } catch (e) { status.textContent = 'Supercuts needs the camera and microphone to record. Allow them in your browser, then come back.'; }
  }
  const recBtn = h('button', { class: 'recbtn', type: 'button', 'aria-label': 'Start recording' }, h('span'));
  const flipBtn = h('button', { class: 'round', type: 'button', 'aria-label': 'Flip camera', onclick: () => { if (!rec) { facing = facing === 'user' ? 'environment' : 'user'; startCam(); } } }, icon('flip', 22));
  const doneRow = h('div', { class: 'btns', style: { padding: '0 1rem' } });

  async function start() {
    if (!stream) return toast('The camera is not on yet');
    for (const n of [3, 2, 1]) { count.textContent = n; await new Promise((r) => setTimeout(r, 800)); }
    count.textContent = '';
    const types = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
    const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t)) || '';
    rec = new MediaRecorder(stream, { mimeType }); chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    startT = player.t; recStart = performance.now();
    rec.start(1000); player.play();
    recBtn.classList.add('on'); recBtn.setAttribute('aria-label', 'Stop recording');
    player.onEnd = () => stop();
  }
  async function stop() {
    if (!rec) return;
    const r = rec; rec = null; player.pause();
    const done = new Promise((res) => (r.onstop = res)); r.stop(); await done;
    recBtn.classList.remove('on'); recBtn.setAttribute('aria-label', 'Start recording'); timer.textContent = 'Saving…';
    const blob = new Blob(chunks, { type: (r.mimeType || 'video/webm').split(';')[0] });
    const m = await addMedia(blob, { kind: 'video', name: `${p.name} reaction` });
    p.tracks.overlay = normalizeClip({ mediaId: m.id, in: 0, out: m.duration || (performance.now() - recStart) / 1000, start: startT, vol: 1 }, m.duration);
    await saveProject(p);
    timer.textContent = 'Saved';
    doneRow.replaceChildren(btn('Use this take', () => history.back(), { icon: 'check' }), btn('Record again', () => { doneRow.replaceChildren(); player.seek(startT); timer.textContent = 'Ready'; }, { icon: 'camera' }));
  }
  recBtn.onclick = () => (rec ? stop() : start());

  const el = h('div', { class: 'screen' }, header('Record reaction'),
    h('div', { class: 'scroll', style: { paddingTop: '.5rem' } }, stage, status,
      h('div', { class: 'row', style: { justifyContent: 'center', gap: '32px', padding: '1rem' } }, h('span', { style: { width: '44px' } }), recBtn, flipBtn), doneRow));
  await player.load();
  if (!p.tracks.main) status.textContent = 'Tip: add a main video first so it plays while you record.';
  startCam(); loop();
  return { el, destroy: () => { cancelAnimationFrame(raf); if (rec) rec.stop(); stream?.getTracks().forEach((t) => t.stop()); player.destroy(); } };
}

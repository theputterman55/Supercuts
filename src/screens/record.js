// Record reaction: press Go, and after 3, 2, 1 the main video plays in its spot while the camera records you in the other spot.
// One press of Stop ends both, and the take lands on the timeline lined up with the video.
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
  // The player plays the main video and music only; your old take stays quiet while you record a new one.
  const playing = { ...p, tracks: { ...p.tracks, overlay: null } };
  const player = new Player(canvas, playing, media);
  player.draw = () => {}; // the camera loop below draws every frame, so the player only keeps time and sound
  const cam = h('video', { playsinline: true, muted: true, autoplay: true });
  cam.muted = true;
  let stream = null, facing = 'user', rec = null, chunks = [], startT = 0, raf = 0, recStart = 0;
  const count = h('div', { class: 'countdown', 'aria-live': 'polite' });
  const timer = h('span', { class: 'chip', style: { top: '10px', left: '10px' } }, 'Ready');
  stage.append(count, timer);
  const status = h('p', { class: 'hint' }, 'Press Go. After 3, 2, 1 your video plays and your camera records at the same time.');
  const tip = h('p', { class: 'hint' }, 'Wear headphones so your mic doesn\u2019t pick up the video\u2019s sound.');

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
  const goBtn = btn('Go', () => (rec ? stop() : counting ? null : start()), { icon: 'play' });
  const setGo = (mode) => {
    goBtn.classList.toggle('stop', mode === 'stop'); goBtn.disabled = mode === 'wait';
    goBtn.replaceChildren(icon(mode === 'stop' ? 'stop' : 'play', 22), mode === 'stop' ? 'Stop' : mode === 'wait' ? 'Get ready' : 'Go');
    goBtn.setAttribute('aria-label', mode === 'stop' ? 'Stop the video and the recording' : 'Go: play the video and record together');
  };
  setGo('go');
  const flipBtn = h('button', { class: 'round flip', type: 'button', 'aria-label': 'Flip camera', onclick: () => { if (!rec && !counting) { facing = facing === 'user' ? 'environment' : 'user'; startCam(); } } }, icon('flip', 22));
  stage.append(flipBtn);
  const doneRow = h('div', { class: 'btns', style: { padding: '0 1rem' } });
  let counting = false;

  // Phones only let a video play with sound straight from a tap, so wake each video up now, before the countdown.
  const unlock = () => { for (const el of Object.values(player.els)) if (el._kind !== 'image') { el.play()?.catch(() => {}); el.pause(); } };

  async function start() {
    if (!stream) return toast('The camera is not on yet');
    unlock(); counting = true; setGo('wait'); doneRow.replaceChildren();
    if (player.t >= player.duration - 0.05) await player.seek(0);
    for (const n of [3, 2, 1]) { count.textContent = n; await new Promise((r) => setTimeout(r, 800)); }
    count.textContent = ''; counting = false;
    const types = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
    const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t)) || '';
    rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined); chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    // Both start in the same moment: the video, then the recorder.
    const hasVideo = player.duration > 0;
    if (hasVideo) player.play();
    startT = player.t; recStart = performance.now(); rec.start(1000);
    setGo('stop'); status.textContent = hasVideo ? 'Recording. Press Stop when you\u2019re done, or it stops when the video ends.' : 'Recording. Press Stop when you\u2019re done.';
    player.onEnd = hasVideo ? () => stop() : null;
  }
  async function stop() {
    if (!rec) return;
    const r = rec; rec = null; player.pause();
    const done = new Promise((res) => (r.onstop = res)); r.stop(); await done;
    setGo('go'); goBtn.hidden = true; timer.textContent = 'Saving…';
    const blob = new Blob(chunks, { type: (r.mimeType || 'video/webm').split(';')[0] });
    const m = await addMedia(blob, { kind: 'video', name: `${p.name} reaction` });
    p.tracks.overlay = normalizeClip({ mediaId: m.id, in: 0, out: m.duration || (performance.now() - recStart) / 1000, start: startT, vol: 1 }, m.duration);
    await saveProject(p);
    timer.textContent = 'Saved'; status.textContent = 'Your reaction is on the timeline, lined up with the video.';
    doneRow.replaceChildren(btn('Use this take', () => history.back(), { icon: 'check' }),
      btn('Record again', () => { doneRow.replaceChildren(); goBtn.hidden = false; player.seek(startT); timer.textContent = 'Ready'; status.textContent = 'Press Go to record a new take.'; }, { icon: 'camera' }));
  }

  const el = h('div', { class: 'screen' }, header('Record reaction'),
    h('div', { class: 'scroll', style: { paddingTop: '.5rem' } }, stage, status,
      h('div', { style: { padding: '1rem 1rem .5rem' } }, goBtn), doneRow, tip));
  await player.load();
  if (!p.tracks.main) status.textContent = 'Add the video you are reacting to first, so it plays while you record. Or press Go to record just your camera.';
  startCam(); loop();
  return { el, destroy: () => { cancelAnimationFrame(raf); if (rec) rec.stop(); stream?.getTracks().forEach((t) => t.stop()); player.destroy(); } };
}

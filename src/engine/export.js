// Making the final video file.
// Fast path: Mediabunny reads each frame, draws the layout and encodes it (WebCodecs), faster than real time.
// Fallback: plays the project in real time and records it with MediaRecorder.
import {
  Input, BlobSource, ALL_FORMATS, CanvasSink, AudioBufferSink, Output, BufferTarget, Mp4OutputFormat, WebMOutputFormat,
  CanvasSource, AudioBufferSource, QUALITY_HIGH, getFirstEncodableVideoCodec, getFirstEncodableAudioCodec,
} from 'mediabunny';
import { drawFrame } from './compose.js';
import { sourceTime, projectDuration, clipLen } from './timeline.js';
import { Player } from './player.js';

const SR = 48000;

// Mix every layer's sound into one stereo buffer, decoded only between each clip's in and out.
export async function mixAudio(project, media, duration) {
  const len = Math.ceil(duration * SR);
  if (!len) return null;
  const L = new Float32Array(len), R = new Float32Array(len);
  let any = false;
  for (const k of ['main', 'overlay', 'music', 'voice']) {
    const c = project.tracks[k]; const m = c && media[c.mediaId];
    if (!m || m.kind === 'image') continue;
    const vol = c.vol ?? 1;
    if (vol <= 0) continue;
    try {
      const input = new Input({ source: new BlobSource(m.blob), formats: ALL_FORMATS });
      const track = await input.getPrimaryAudioTrack();
      if (!track) continue;
      const sink = new AudioBufferSink(track);
      for await (const wb of sink.buffers(c.in, c.out)) {
        const buf = wb.buffer; const ratio = buf.sampleRate / SR;
        const l = buf.getChannelData(0); const r = buf.numberOfChannels > 1 ? buf.getChannelData(1) : l;
        const offset = Math.round(((c.start || 0) + (wb.timestamp - c.in)) * SR);
        const n = Math.floor(buf.length / ratio);
        for (let i = 0; i < n; i++) {
          const o = offset + i; if (o < 0) continue; if (o >= len) break;
          const s = Math.floor(i * ratio);
          // keep only the part inside the clip
          const tSrc = wb.timestamp + s / buf.sampleRate; if (tSrc < c.in || tSrc >= c.out) continue;
          L[o] += l[s] * vol; R[o] += r[s] * vol;
        }
        any = true;
      }
    } catch (e) { console.warn('audio skipped for', k, e); }
  }
  if (!any) return null;
  for (let i = 0; i < len; i++) { L[i] = Math.max(-1, Math.min(1, L[i])); R[i] = Math.max(-1, Math.min(1, R[i])); }
  const out = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate: SR });
  out.copyToChannel(L, 0); out.copyToChannel(R, 1);
  return out;
}

async function frameSource(c, m, fps, n, maxSide) {
  if (!m || !c) return null;
  if (m.kind === 'image') {
    const bmp = await createImageBitmap(m.blob);
    return { next: async () => ({ src: bmp, w: bmp.width, h: bmp.height }), close() { bmp.close(); } };
  }
  if (m.kind !== 'video') return null;
  const input = new Input({ source: new BlobSource(m.blob), formats: ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (!track) return null;
  const s = Math.min(1, maxSide / Math.max(track.displayWidth, track.displayHeight));
  const width = Math.max(2, Math.round(track.displayWidth * s / 2) * 2), height = Math.max(2, Math.round(track.displayHeight * s / 2) * 2);
  const sink = new CanvasSink(track, { width, height, fit: 'fill', poolSize: 2 });
  function* stamps() { for (let i = 0; i < n; i++) { const st = sourceTime(c, i / fps); yield st == null ? c.in : st; } }
  const it = sink.canvasesAtTimestamps(stamps());
  return { next: async () => { const r = await it.next(); return r.value ? { src: r.value.canvas, w: width, h: height } : null; }, close() { it.return?.(); } };
}

export async function canExportFast(width, height) {
  if (typeof VideoEncoder === 'undefined') return null;
  return getFirstEncodableVideoCodec(['avc', 'vp9', 'av1'], { width, height });
}

export async function exportFast(project, media, { width, height, fps = 30, onProgress, signal }) {
  const vcodec = await canExportFast(width, height);
  if (!vcodec) throw new Error('fast-unavailable');
  const mp4 = vcodec === 'avc';
  const format = mp4 ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat();
  const target = new BufferTarget();
  const output = new Output({ format, target });
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  const video = new CanvasSource(canvas, { codec: vcodec, bitrate: QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: fps });

  const duration = projectDuration(project);
  onProgress?.(0, 'Mixing the sound');
  const mix = await mixAudio(project, media, duration);
  let audio = null;
  if (mix) {
    const acodec = await getFirstEncodableAudioCodec(mp4 ? ['aac', 'opus'] : ['opus'], { numberOfChannels: 2, sampleRate: SR });
    if (acodec) { audio = new AudioBufferSource({ codec: acodec, bitrate: QUALITY_HIGH }); output.addAudioTrack(audio); }
  }
  await output.start();

  const n = Math.max(1, Math.round(duration * fps));
  const maxSide = Math.max(width, height);
  const srcMain = await frameSource(project.tracks.main, media[project.tracks.main?.mediaId], fps, n, maxSide);
  const srcOver = await frameSource(project.tracks.overlay, media[project.tracks.overlay?.mediaId], fps, n, maxSide);
  try {
    for (let i = 0; i < n; i++) {
      if (signal?.aborted) { await output.cancel(); throw new Error('cancelled'); }
      const t = i / fps;
      const fm = srcMain ? await srcMain.next() : null;
      const fo = srcOver ? await srcOver.next() : null;
      drawFrame(ctx, width, height, project, {
        main: sourceTime(project.tracks.main, t) != null ? fm : null,
        overlay: sourceTime(project.tracks.overlay, t) != null ? fo : null,
      });
      await video.add(t, 1 / fps);
      if (i % 5 === 0) onProgress?.(i / n, 'Making your video');
    }
    if (audio) await audio.add(mix);
    video.close(); audio?.close();
    await output.finalize();
  } finally { srcMain?.close(); srcOver?.close(); }
  onProgress?.(1, 'Done');
  return new Blob([target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' });
}

// Real-time fallback with MediaRecorder.
export async function exportRealtime(project, media, { width, height, fps = 30, onProgress, signal }) {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const player = new Player(canvas, project, media);
  await player.load();
  const duration = projectDuration(project);
  const mix = await mixAudio(project, media, duration);
  const stream = canvas.captureStream(fps);
  let actx, src;
  if (mix) {
    actx = new AudioContext({ sampleRate: SR });
    const dest = actx.createMediaStreamDestination();
    src = actx.createBufferSource(); src.buffer = mix; src.connect(dest);
    stream.addTrack(dest.stream.getAudioTracks()[0]);
  }
  for (const el of Object.values(player.els)) if (el._kind !== 'image') el.muted = true;
  const types = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
  const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t)) || '';
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: width * height * 4 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((r) => { rec.onstop = r; });
  await player.seek(0);
  rec.start(1000); src?.start(); player.play();
  player.onTime = (t) => { onProgress?.(t / duration, 'Recording your video in real time'); if (signal?.aborted) player.pause(); };
  await new Promise((r) => { player.onEnd = r; const iv = setInterval(() => { if (signal?.aborted || !player.playing) { clearInterval(iv); r(); } }, 300); });
  rec.stop(); await done; src?.stop(); actx?.close(); player.destroy();
  if (signal?.aborted) throw new Error('cancelled');
  onProgress?.(1, 'Done');
  return new Blob(chunks, { type: (mimeType || 'video/webm').split(';')[0] });
}

export async function exportProject(project, media, opts) {
  try { return await exportFast(project, media, opts); }
  catch (e) {
    if (e.message === 'cancelled') throw e;
    console.warn('fast export failed, using real-time', e);
    return exportRealtime(project, media, opts);
  }
}
export { clipLen };

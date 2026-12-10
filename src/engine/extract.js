// Pulling the sound out of a video and saving it as its own file.
import { Input, BlobSource, ALL_FORMATS, Output, BufferTarget, Mp4OutputFormat, Mp3OutputFormat, WavOutputFormat, Conversion } from 'mediabunny';

let mp3Ready = null;
async function ensureMp3() {
  if (!mp3Ready) mp3Ready = import('@mediabunny/mp3-encoder').then((m) => m.registerMp3Encoder());
  return mp3Ready;
}

export const FORMATS = {
  m4a: { ext: 'm4a', mime: 'audio/mp4', label: 'M4A' },
  mp3: { ext: 'mp3', mime: 'audio/mpeg', label: 'MP3' },
  wav: { ext: 'wav', mime: 'audio/wav', label: 'WAV' },
};

export async function extractAudio(blob, { start, end, format = 'm4a', onProgress }) {
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
  const audioTrack = await input.getPrimaryAudioTrack();
  if (!audioTrack) throw new Error('This video has no sound to pull out.');
  let outFormat, audio;
  if (format === 'mp3') { await ensureMp3(); outFormat = new Mp3OutputFormat(); audio = { codec: 'mp3' }; }
  else if (format === 'wav') { outFormat = new WavOutputFormat(); audio = { codec: 'pcm-s16' }; }
  else { outFormat = new Mp4OutputFormat({ fastStart: 'in-memory' }); audio = { codec: 'aac' }; }
  const target = new BufferTarget();
  const output = new Output({ format: outFormat, target });
  const conversion = await Conversion.init({ input, output, video: { discard: true }, audio, trim: { start, end } });
  if (!conversion.isValid) {
    const why = conversion.discardedTracks.map((d) => d.reason).join(', ');
    throw new Error(`This phone can't save that format (${why}). Try WAV.`);
  }
  conversion.onProgress = (p) => onProgress?.(p);
  await conversion.execute();
  return new Blob([target.buffer], { type: FORMATS[format].mime });
}

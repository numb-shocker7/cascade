// Offline bounce: render the piece with an OfflineAudioContext and encode WAV.
import { buildMix, triggerKick, triggerSnare, triggerHat, triggerTone } from './synth.js';
import { secondsPerStep } from './engine.js';
import { encodeWav, peakNormalize } from './wav.js';

export function schedulePiece(ctx, mix, piece, { startTime = 0, loops = 2 } = {}) {
  const dt = secondsPerStep(piece.bpm, 4);
  for (let loop = 0; loop < loops; loop++) {
    for (const track of piece.tracks) {
      for (let step = 0; step < piece.steps; step++) {
        if (!track.pattern[step]) continue;
        const when = startTime + (loop * piece.steps + step) * dt;
        const note = track.notes[step];
        switch (track.voice) {
          case 'kick': triggerKick(ctx, mix, when, track.gain); break;
          case 'snare': triggerSnare(ctx, mix, when, track.gain); break;
          case 'hat': triggerHat(ctx, mix, when, track.gain, track.decay); break;
          case 'bass':
            if (note != null) triggerTone(ctx, mix, when, note, { type: 'sawtooth', ratio: 1, index: 0.6, decay: track.decay, gain: track.gain, pan: track.pan, wet: 0.08 });
            break;
          case 'pad':
            if (note != null) triggerTone(ctx, mix, when, note, { type: 'sine', ratio: 1.005, index: 0.9, decay: track.decay, gain: track.gain, pan: track.pan, wet: 0.5, attack: 0.12 });
            break;
          case 'lead':
            if (note != null) triggerTone(ctx, mix, when, note, { type: 'square', ratio: 2, index: 1.8, decay: track.decay, gain: track.gain, pan: track.pan, wet: 0.3 });
            break;
          default: break;
        }
      }
    }
  }
}

export async function renderPiece(piece, { loops = 2, sampleRate = 44100, tail = 2.4 } = {}) {
  const dt = secondsPerStep(piece.bpm, 4);
  const duration = piece.steps * loops * dt + tail;
  const OfflineCtx = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (!OfflineCtx) throw new Error('OfflineAudioContext is not available in this browser');
  const ctx = new OfflineCtx(2, Math.ceil(duration * sampleRate), sampleRate);
  const mix = buildMix(ctx, { reverbSeconds: 2.2 });
  schedulePiece(ctx, mix, piece, { startTime: 0.05, loops });
  const buffer = await ctx.startRendering();
  const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
  return encodeWav(peakNormalize(channels), sampleRate);
}

export function downloadWav(buffer, filename) {
  const blob = new Blob([buffer], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

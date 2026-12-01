// Turns a seed into a playable piece: patterns, chords, voices.
import { mulberry32, intBetween, pick } from './rng.js';
import { euclidean } from './euclidean.js';
import { progression, triad, nearestInversion, scalePitches, quantize } from './theory.js';

export const VOICES = ['kick', 'snare', 'hat', 'bass', 'pad', 'lead'];

// A voice is a small synth patch plus how it reads its pattern.
const VOICE_DEFAULTS = {
  kick: { gain: 0.9, pan: 0, decay: 0.42 },
  snare: { gain: 0.45, pan: 0, decay: 0.2 },
  hat: { gain: 0.22, pan: 0.18, decay: 0.05 },
  bass: { gain: 0.5, pan: -0.1, decay: 0.32 },
  pad: { gain: 0.22, pan: 0.12, decay: 1.6 },
  lead: { gain: 0.3, pan: -0.2, decay: 0.24 },
};

export function generatePiece(seed, opts = {}) {
  const rng = mulberry32(seed);
  const steps = opts.steps ?? 16;
  const bpm = opts.bpm ?? 92;
  const rootPc = opts.rootPc ?? 2;                 // D
  const scale = opts.scale ?? 'dorian';
  const bars = opts.bars ?? 2;
  const chordDegrees = progression(scale, bars, rng);

  const pitchPool = scalePitches(rootPc, scale, 40, 84);
  const tracks = [];

  for (const voice of VOICES) {
    const defaults = VOICE_DEFAULTS[voice];
    const pitched = voice === 'bass' || voice === 'pad' || voice === 'lead';
    const range = {
      kick: [2, 4], snare: [2, 4], hat: [3, 7],
      bass: [2, 5], pad: [2, 4], lead: [3, 6],
    }[voice];
    const pulses = intBetween(rng, range[0], Math.min(range[1], steps));
    const rotation = intBetween(rng, 0, steps - 1);
    const pattern = euclidean(pulses, steps, rotation);

    const track = {
      voice,
      pattern,
      gain: defaults.gain,
      pan: defaults.pan,
      decay: defaults.decay,
      notes: [],
    };

    if (pitched) {
      let previous = null;
      for (let step = 0; step < steps; step++) {
        if (!pattern[step]) { track.notes.push(null); continue; }
        const degree = chordDegrees[Math.floor(step / (steps / bars)) % chordDegrees.length];
        const chord = triad(48 + rootPc, scale, degree);
        const voicing = nearestInversion(chord, previous);
        previous = voicing;
        let note;
        if (voice === 'bass') {
          note = voicing[0] - 12;
        } else if (voice === 'pad') {
          note = voicing[1];
        } else {
          const idx = Math.floor(rng() * voicing.length);
          note = voicing[idx] + 12;
        }
        track.notes.push(quantize(note, rootPc, scale));
      }
    }

    tracks.push(track);
  }

  return {
    seed, steps, bpm, rootPc, scale, bars,
    chordDegrees,
    tracks,
    pitchPool,
  };
}

// Rebuild only the note choices of an existing piece (same rhythm, new melody).
export function remelodize(piece, seed) {
  const rng = mulberry32(seed);
  const { steps, bars, rootPc, scale, chordDegrees } = piece;
  const tracks = piece.tracks.map((t) => ({ ...t, notes: t.notes.slice() }));
  for (const track of tracks) {
    if (track.voice === 'kick' || track.voice === 'snare' || track.voice === 'hat') continue;
    let previous = null;
    for (let step = 0; step < steps; step++) {
      if (!track.pattern[step]) { track.notes[step] = null; continue; }
      const degree = chordDegrees[Math.floor(step / (steps / bars)) % chordDegrees.length];
      const voicing = nearestInversion(triad(48 + rootPc, scale, degree), previous);
      previous = voicing;
      const base = track.voice === 'bass' ? voicing[0] - 12
        : track.voice === 'pad' ? voicing[1]
          : pick(rng, voicing) + 12;
      track.notes[step] = quantize(base, rootPc, scale);
    }
  }
  return { ...piece, seed, tracks };
}

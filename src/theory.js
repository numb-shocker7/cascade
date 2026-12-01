// Music theory primitives: pitch, scales, chords, voice leading.

export const A4 = 440;
export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function midiToFreq(midi) {
  return A4 * Math.pow(2, (midi - 69) / 12);
}

export function freqToMidi(freq) {
  return 69 + 12 * Math.log2(freq / A4);
}

export function midiToName(midi) {
  const n = NOTE_NAMES[((midi % 12) + 12) % 12];
  return n + (Math.floor(midi / 12) - 1);
}

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  naturalMinor: [0, 2, 3, 5, 7, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  pentatonicMajor: [0, 2, 4, 7, 9],
  pentatonicMinor: [0, 3, 5, 7, 10],
  wholeTone: [0, 2, 4, 6, 8, 10],
  octatonic: [0, 1, 3, 4, 6, 7, 9, 10],
  hijaz: [0, 1, 4, 5, 7, 8, 10],
};

export function scalePitches(rootPc, scaleName, low = 48, high = 84) {
  const intervals = SCALES[scaleName];
  if (!intervals) throw new Error('unknown scale: ' + scaleName);
  const pcs = intervals.map((i) => (rootPc + i) % 12);
  const out = [];
  for (let m = low; m <= high; m++) {
    if (pcs.includes(((m % 12) + 12) % 12)) out.push(m);
  }
  return out;
}

// Snap a pitch to the nearest scale member; ties resolve downward.
export function quantize(midi, rootPc, scaleName) {
  const pcs = SCALES[scaleName].map((i) => (rootPc + i) % 12);
  let best = midi;
  let bestCost = Infinity;
  for (let d = -6; d <= 6; d++) {
    const cand = midi + d;
    if (pcs.includes(((cand % 12) + 12) % 12)) {
      const cost = Math.abs(d) + (d > 0 ? 0.25 : 0);
      if (cost < bestCost) { bestCost = cost; best = cand; }
    }
  }
  return best;
}

export function triad(rootMidi, scaleName, degree) {
  const iv = SCALES[scaleName];
  const n = iv.length;
  const at = (k) => {
    const idx = degree + k;
    const oct = Math.floor(idx / n);
    return rootMidi + iv[((idx % n) + n) % n] + 12 * oct;
  };
  return [at(0), at(2), at(4)];
}

export function voiceLeadingCost(a, b) {
  const n = Math.min(a.length, b.length);
  let cost = 0;
  for (let i = 0; i < n; i++) cost += Math.abs(a[i] - b[i]);
  return cost + Math.abs(a.length - b.length) * 12;
}

export function nearestInversion(chord, previous) {
  if (!previous || !previous.length) return chord.slice();
  const options = [0, 1, 2].map((inv) => {
    const c = chord.slice();
    for (let i = 0; i < inv; i++) c.push(c.shift() + 12);
    return c;
  });
  return options.sort((x, y) => voiceLeadingCost(x, previous) - voiceLeadingCost(y, previous))[0];
}

// A short functional progression with a little seeded jitter.
export function progression(scaleName, length, rng) {
  const n = SCALES[scaleName].length;
  const template = [0, 5, 3, 4, 1, 2, 6];
  const out = [];
  for (let i = 0; i < length; i++) {
    const base = template[i % template.length];
    const jitter = Math.floor(rng() * 3) - 1;
    out.push((((base + jitter) % n) + n) % n);
  }
  return out;
}

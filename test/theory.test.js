import test from 'node:test';
import assert from 'node:assert/strict';
import { midiToFreq, freqToMidi, midiToName, scalePitches, quantize, triad, nearestInversion, voiceLeadingCost, SCALES } from '../src/theory.js';

test('A4 is 440Hz and C4 is 261.63Hz', () => {
  assert.equal(midiToFreq(69), 440);
  assert.ok(Math.abs(midiToFreq(60) - 261.6256) < 0.001);
  assert.ok(Math.abs(freqToMidi(440) - 69) < 1e-9);
});

test('midi note names', () => {
  assert.equal(midiToName(60), 'C4');
  assert.equal(midiToName(69), 'A4');
  assert.equal(midiToName(61), 'C#4');
});

test('scale pitches stay inside the range and in key', () => {
  const p = scalePitches(0, 'major', 60, 72);
  assert.deepEqual(p, [60, 62, 64, 65, 67, 69, 71, 72]);
  const d = scalePitches(2, 'dorian', 48, 60);
  assert.ok(d.every((m) => SCALES.dorian.map((i) => (2 + i) % 12).includes(m % 12)));
});

test('quantize snaps to the nearest scale tone', () => {
  assert.equal(quantize(61, 0, 'major'), 60);
  assert.equal(quantize(66, 0, 'major'), 65);
  assert.equal(quantize(60, 0, 'major'), 60);
});

test('triads stack scale thirds', () => {
  assert.deepEqual(triad(60, 'major', 0), [60, 64, 67]);
  assert.deepEqual(triad(60, 'major', 1), [62, 65, 69]);
  assert.deepEqual(triad(60, 'naturalMinor', 0), [60, 63, 67]);
});

test('nearest inversion minimises motion', () => {
  const chord = [60, 64, 67];
  const prev = [64, 67, 72];
  const chosen = nearestInversion(chord, prev);
  assert.ok(voiceLeadingCost(chosen, prev) <= voiceLeadingCost([60, 64, 67], prev));
  assert.equal(chosen.length, 3);
});

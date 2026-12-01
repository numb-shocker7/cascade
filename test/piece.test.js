import test from 'node:test';
import assert from 'node:assert/strict';
import { generatePiece, remelodize, VOICES } from '../src/piece.js';
import { SCALES } from '../src/theory.js';

test('same seed gives the same piece', () => {
  const a = generatePiece(42, { steps: 16 });
  const b = generatePiece(42, { steps: 16 });
  assert.deepEqual(a.tracks.map((t) => t.pattern), b.tracks.map((t) => t.pattern));
  assert.deepEqual(a.tracks.map((t) => t.notes), b.tracks.map((t) => t.notes));
});

test('different seeds give different pieces', () => {
  const a = generatePiece(1, { steps: 16 });
  const b = generatePiece(2, { steps: 16 });
  assert.notDeepEqual(a.tracks.map((t) => t.pattern), b.tracks.map((t) => t.pattern));
});

test('every voice gets a pattern of the right length', () => {
  const piece = generatePiece(9, { steps: 32 });
  assert.equal(piece.tracks.length, VOICES.length);
  for (const track of piece.tracks) assert.equal(track.pattern.length, 32);
});

test('pitched tracks only play notes from the chosen scale', () => {
  const piece = generatePiece(3, { steps: 16, rootPc: 2, scale: 'dorian' });
  const pcs = SCALES.dorian.map((i) => (2 + i) % 12);
  for (const track of piece.tracks) {
    if (track.notes.every((n) => n === null)) continue;
    for (let i = 0; i < track.notes.length; i++) {
      const note = track.notes[i];
      if (note == null) continue;
      assert.ok(pcs.includes(((note % 12) + 12) % 12), `${track.voice} played out-of-scale note ${note}`);
      assert.ok(track.pattern[i] === 1);
    }
  }
});

test('remelodize keeps the rhythm and changes the notes', () => {
  const piece = generatePiece(5, { steps: 16 });
  const next = remelodize(piece, 6);
  assert.deepEqual(next.tracks.map((t) => t.pattern), piece.tracks.map((t) => t.pattern));
  const leadBefore = piece.tracks.find((t) => t.voice === 'lead').notes;
  const leadAfter = next.tracks.find((t) => t.voice === 'lead').notes;
  assert.notDeepEqual(leadBefore, leadAfter);
});

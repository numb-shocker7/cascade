import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeWav, peakNormalize } from '../src/wav.js';

const ascii = (view, offset, len) => {
  let s = '';
  for (let i = 0; i < len; i++) s += String.fromCharCode(view.getUint8(offset + i));
  return s;
};

test('wav header describes the payload', () => {
  const left = new Float32Array(100).fill(0.5);
  const right = new Float32Array(100).fill(-0.5);
  const buffer = encodeWav([left, right], 48000);
  const view = new DataView(buffer);
  assert.equal(ascii(view, 0, 4), 'RIFF');
  assert.equal(ascii(view, 8, 4), 'WAVE');
  assert.equal(ascii(view, 12, 4), 'fmt ');
  assert.equal(view.getUint16(20, true), 1);
  assert.equal(view.getUint16(22, true), 2);
  assert.equal(view.getUint32(24, true), 48000);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(ascii(view, 36, 4), 'data');
  assert.equal(buffer.byteLength, 44 + 100 * 2 * 2);
  assert.equal(view.getUint32(4, true), buffer.byteLength - 8);
  assert.equal(view.getInt16(44, true), Math.round(0.5 * 0x7fff));
});

test('samples are clipped, not wrapped', () => {
  const buffer = encodeWav([new Float32Array([2, -2])], 8000);
  const view = new DataView(buffer);
  assert.equal(view.getInt16(44, true), 0x7fff);
  assert.equal(view.getInt16(46, true), -0x8000);
});

test('normalize lifts the peak to the target', () => {
  const out = peakNormalize([new Float32Array([0.1, -0.2, 0.05])], 0.8);
  assert.ok(Math.abs(Math.max(...out[0].map(Math.abs)) - 0.8) < 1e-6);
});

test('mismatched channels are rejected', () => {
  assert.throws(() => encodeWav([new Float32Array(4), new Float32Array(5)], 44100));
});

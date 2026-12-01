import test from 'node:test';
import assert from 'node:assert/strict';
import { euclidean, rotate, density, onsets, invert } from '../src/euclidean.js';

test('E(3,8) is the Cuban tresillo', () => {
  assert.deepEqual(euclidean(3, 8), [1, 0, 0, 1, 0, 0, 1, 0]);
});

test('E(5,8) is the cinquillo', () => {
  assert.deepEqual(euclidean(5, 8), [1, 0, 1, 1, 0, 1, 1, 0]);
});

test('E(4,16) is four on the floor', () => {
  assert.deepEqual(euclidean(4, 16), [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
});

test('E(k,n) always places exactly k onsets and spaces them evenly', () => {
  for (let n = 2; n <= 32; n++) {
    for (let k = 0; k <= n; k++) {
      const p = euclidean(k, n);
      assert.equal(p.length, n);
      assert.equal(p.filter(Boolean).length, k);
      const gaps = onsets(p).map((v, i, arr) => (i === 0 ? v + n - arr[arr.length - 1] : v - arr[i - 1]));
      if (gaps.length > 1) {
        assert.ok(Math.max(...gaps) - Math.min(...gaps) <= 1, `uneven spacing for E(${k},${n})`);
      }
    }
  }
});

test('rotation wraps and preserves density', () => {
  const p = euclidean(3, 8);
  assert.deepEqual(rotate(p, 1), [0, 1, 0, 0, 1, 0, 0, 1]);
  assert.deepEqual(rotate(p, -1), [0, 0, 1, 0, 0, 1, 0, 1]);
  assert.equal(density(rotate(p, 5)), density(p));
  assert.deepEqual(rotate(p, 8), p);
});

test('invert swaps hits and rests', () => {
  assert.deepEqual(invert([1, 0, 1, 0]), [0, 1, 0, 1]);
});

test('rejects impossible inputs', () => {
  assert.throws(() => euclidean(5, 4), RangeError);
  assert.throws(() => euclidean(0, 0), RangeError);
  assert.throws(() => euclidean(1.5, 8), RangeError);
});

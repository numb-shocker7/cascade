import test from 'node:test';
import assert from 'node:assert/strict';
import { secondsPerStep, createTransport, pullSteps, loopDuration } from '../src/engine.js';

test('step length follows bpm and subdivision', () => {
  assert.equal(secondsPerStep(120, 4), 0.125);
  assert.equal(secondsPerStep(60, 4), 0.25);
  assert.throws(() => secondsPerStep(0, 4), RangeError);
});

test('pullSteps yields only steps inside the window', () => {
  const t = createTransport({ bpm: 120, steps: 4, startTime: 0 });
  const due = pullSteps(t, 0.3);
  assert.deepEqual(due.map((d) => d.step), [0, 1, 2]);
  assert.deepEqual(due.map((d) => d.time), [0, 0.125, 0.25]);
  assert.equal(t.stepIndex, 3);
});

test('transport wraps and counts loops', () => {
  const t = createTransport({ bpm: 120, steps: 4, startTime: 0 });
  const due = pullSteps(t, 1.01);
  assert.equal(due.length, 9);
  assert.equal(t.loop, 2);
  assert.equal(t.stepIndex, 1);
});

test('loop duration', () => {
  assert.equal(loopDuration(120, 16, 4, 2), 4);
});

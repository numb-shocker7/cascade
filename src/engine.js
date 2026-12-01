// Transport math, kept pure so it can be tested without an audio clock.
//
// The scheduler wakes every `tickMs`, looks `lookahead` seconds ahead and
// hands every step whose time falls inside that window to the synth graph.
// Web Audio needs its nodes scheduled ahead of time; this is the standard
// "lookahead scheduler" pattern (G. Koehler) with the window math extracted.

export function secondsPerStep(bpm, stepsPerBeat = 4) {
  if (bpm <= 0) throw new RangeError('bpm must be positive');
  return 60 / bpm / stepsPerBeat;
}

export function createTransport({ bpm = 96, steps = 16, stepsPerBeat = 4, startTime = 0 }) {
  return {
    bpm,
    steps,
    stepsPerBeat,
    stepIndex: 0,
    nextStepTime: startTime,
    loop: 0,
  };
}

// Advance the transport, returning the steps due before `untilTime`.
export function pullSteps(transport, untilTime) {
  const dt = secondsPerStep(transport.bpm, transport.stepsPerBeat);
  const due = [];
  let guard = 0;
  while (transport.nextStepTime < untilTime) {
    due.push({ step: transport.stepIndex, time: transport.nextStepTime, loop: transport.loop });
    transport.nextStepTime += dt;
    transport.stepIndex += 1;
    if (transport.stepIndex >= transport.steps) {
      transport.stepIndex = 0;
      transport.loop += 1;
    }
    if (++guard > 100000) throw new Error('transport runaway');
  }
  return due;
}

// Total seconds for `loops` passes of the pattern.
export function loopDuration(bpm, steps, stepsPerBeat = 4, loops = 1) {
  return secondsPerStep(bpm, stepsPerBeat) * steps * loops;
}

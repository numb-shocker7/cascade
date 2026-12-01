// Voice construction for Web Audio. Every builder returns { output, stop }.
// Noise and impulse responses are generated procedurally, so the app ships
// with no samples at all.

export function makeNoiseBuffer(ctx, seconds = 2) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = 0.98 * last + 0.02 * white;   // a touch of pink tilt
    data[i] = white * 0.6 + last * 6;
  }
  return buffer;
}

// Exponentially decaying stereo noise = a small plate-ish room.
export function makeImpulse(ctx, seconds = 2.6, decay = 3.2) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
    }
  }
  return buffer;
}

export function buildMix(ctx, { reverbSeconds = 2.4 } = {}) {
  const master = ctx.createGain();
  master.gain.value = 0.8;

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 12;
  comp.ratio.value = 3;
  comp.attack.value = 0.004;
  comp.release.value = 0.18;

  const convolver = ctx.createConvolver();
  convolver.buffer = makeImpulse(ctx, reverbSeconds);
  const wet = ctx.createGain();
  wet.gain.value = 0.22;

  master.connect(comp);
  comp.connect(ctx.destination);
  comp.connect(convolver);
  convolver.connect(wet);
  wet.connect(ctx.destination);

  const noise = makeNoiseBuffer(ctx);
  return { master, wet, noise };
}

function envelope(ctx, when, peak, attack, decay, hold = 0) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + attack);
  if (hold > 0) g.gain.setValueAtTime(Math.max(0.0002, peak), when + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, when + attack + hold + decay);
  return g;
}

export function triggerKick(ctx, mix, when, velocity = 1) {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(140, when);
  osc.frequency.exponentialRampToValueAtTime(44, when + 0.09);
  const g = envelope(ctx, when, 0.95 * velocity, 0.004, 0.38);
  osc.connect(g); g.connect(mix.master);
  osc.start(when); osc.stop(when + 0.5);

  const click = ctx.createBufferSource();
  click.buffer = mix.noise;
  const cg = envelope(ctx, when, 0.12 * velocity, 0.001, 0.02);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 1800;
  click.connect(hp); hp.connect(cg); cg.connect(mix.master);
  click.start(when); click.stop(when + 0.06);
}

export function triggerSnare(ctx, mix, when, velocity = 1) {
  const noise = ctx.createBufferSource();
  noise.buffer = mix.noise;
  noise.playbackRate.value = 1.4;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.9;
  const g = envelope(ctx, when, 0.5 * velocity, 0.002, 0.16);
  noise.connect(bp); bp.connect(g); g.connect(mix.master);
  g.connect(mix.wet);
  noise.start(when); noise.stop(when + 0.25);

  const body = ctx.createOscillator();
  body.type = 'triangle';
  body.frequency.setValueAtTime(210, when);
  body.frequency.exponentialRampToValueAtTime(150, when + 0.1);
  const bg = envelope(ctx, when, 0.18 * velocity, 0.002, 0.1);
  body.connect(bg); bg.connect(mix.master);
  body.start(when); body.stop(when + 0.16);
}

export function triggerHat(ctx, mix, when, velocity = 1, decay = 0.045) {
  const noise = ctx.createBufferSource();
  noise.buffer = mix.noise;
  noise.playbackRate.value = 2.6;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 7200;
  const g = envelope(ctx, when, 0.3 * velocity, 0.001, decay);
  noise.connect(hp); hp.connect(g); g.connect(mix.master);
  noise.start(when); noise.stop(when + decay + 0.05);
}

// Two-operator FM with a soft lowpass: one voice covers bass, pad and lead.
export function triggerTone(ctx, mix, when, midi, { type = 'sine', ratio = 2, index = 1.4, decay = 0.3, gain = 0.3, pan = 0, wet = 0.2, attack = 0.006 } = {}) {
  const freq = 440 * Math.pow(2, (midi - 69) / 12);
  const carrier = ctx.createOscillator();
  carrier.type = type;
  carrier.frequency.value = freq;

  const modulator = ctx.createOscillator();
  modulator.type = 'sine';
  modulator.frequency.value = freq * ratio;
  const modGain = ctx.createGain();
  modGain.gain.setValueAtTime(freq * index, when);
  modGain.gain.exponentialRampToValueAtTime(freq * index * 0.05, when + decay * 0.8);
  modulator.connect(modGain); modGain.connect(carrier.frequency);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(12000, freq * 12), when);
  filter.frequency.exponentialRampToValueAtTime(Math.max(300, freq * 3), when + decay);
  filter.Q.value = 0.6;

  const g = envelope(ctx, when, gain, attack, decay, attack > 0.05 ? decay : 0);
  const panner = ctx.createStereoPanner();
  panner.pan.value = pan;

  carrier.connect(filter); filter.connect(g); g.connect(panner);
  panner.connect(mix.master);
  if (wet > 0) {
    const send = ctx.createGain();
    send.gain.value = wet;
    panner.connect(send); send.connect(mix.wet);
  }

  carrier.start(when); modulator.start(when);
  carrier.stop(when + decay + 0.4); modulator.stop(when + decay + 0.4);
}

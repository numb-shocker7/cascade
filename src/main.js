import { generatePiece, remelodize, VOICES } from './piece.js';
import { buildMix, triggerKick, triggerSnare, triggerHat, triggerTone } from './synth.js';
import { createTransport, pullSteps, secondsPerStep } from './engine.js';
import { renderPiece, downloadWav } from './render.js';
import { SCALES, NOTE_NAMES } from './theory.js';

const state = {
  piece: generatePiece(7, { steps: 16, bpm: 92, rootPc: 2, scale: 'dorian' }),
  playing: false,
  ctx: null,
  mix: null,
  transport: null,
  timer: null,
  activeStep: -1,
};

const $ = (sel) => document.querySelector(sel);
const grid = $('#grid');
const canvas = $('#scope');
const g2d = canvas.getContext('2d');

function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = canvas.clientWidth * dpr;
  canvas.height = canvas.clientHeight * dpr;
  g2d.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);

function drawScope(level = 0) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  g2d.clearRect(0, 0, w, h);
  g2d.strokeStyle = 'rgba(120, 230, 200, 0.14)';
  g2d.lineWidth = 1;
  for (let x = 0; x <= w; x += 24) {
    g2d.beginPath(); g2d.moveTo(x, 0); g2d.lineTo(x, h); g2d.stroke();
  }
  g2d.beginPath();
  g2d.strokeStyle = '#6ff0c8';
  g2d.lineWidth = 2;
  const t = performance.now() / 420;
  for (let x = 0; x < w; x++) {
    const amp = (0.18 + level * 0.8) * Math.sin((x / w) * Math.PI * 6 + t) * Math.sin(x / 37 + t * 1.7);
    const y = h / 2 + amp * (h / 2.4);
    if (x === 0) g2d.moveTo(x, y); else g2d.lineTo(x, y);
  }
  g2d.stroke();
}

function renderGrid() {
  const { piece } = state;
  grid.style.setProperty('--steps', piece.steps);
  grid.innerHTML = '';
  piece.tracks.forEach((track, ti) => {
    const label = document.createElement('div');
    label.className = 'label';
    label.innerHTML = `<span>${track.voice}</span><small>${track.pattern.filter(Boolean).length}/${piece.steps}</small>`;
    grid.appendChild(label);

    for (let step = 0; step < piece.steps; step++) {
      const cell = document.createElement('button');
      cell.className = 'cell' + (track.pattern[step] ? ' on' : '') + (step === state.activeStep ? ' now' : '');
      cell.type = 'button';
      cell.title = `${track.voice} step ${step + 1}`;
      cell.addEventListener('click', () => {
        track.pattern[step] = track.pattern[step] ? 0 : 1;
        renderGrid();
      });
      grid.appendChild(cell);
    }
    void ti;
  });
}

function markStep(step) {
  state.activeStep = step;
  const cells = grid.querySelectorAll('.cell');
  const perRow = state.piece.steps;
  cells.forEach((c, i) => {
    const s = i % perRow;
    c.classList.toggle('now', s === step);
  });
}

function trigger(track, note, when) {
  const { ctx, mix } = state;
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

function tick() {
  const { ctx, transport, piece } = state;
  const now = ctx.currentTime;
  const due = pullSteps(transport, now + 0.12);
  for (const ev of due) {
    for (const track of piece.tracks) {
      if (track.pattern[ev.step]) trigger(track, track.notes[ev.step], ev.time);
    }
    const delay = Math.max(0, (ev.time - now) * 1000);
    setTimeout(() => { if (state.playing) markStep(ev.step); }, delay);
  }
}

async function play() {
  if (state.playing) return stop();
  const Ctx = window.AudioContext || window.webkitAudioContext;
  state.ctx = state.ctx || new Ctx();
  if (state.ctx.state === 'suspended') await state.ctx.resume();
  state.mix = state.mix || buildMix(state.ctx);
  state.transport = createTransport({ bpm: state.piece.bpm, steps: state.piece.steps, startTime: state.ctx.currentTime + 0.08 });
  state.playing = true;
  $('#play').textContent = 'Stop';
  $('#play').classList.add('playing');
  state.timer = setInterval(tick, 25);
  tick();
}

function stop() {
  state.playing = false;
  clearInterval(state.timer);
  state.timer = null;
  state.activeStep = -1;
  $('#play').textContent = 'Play';
  $('#play').classList.remove('playing');
  renderGrid();
}

function setPiece(piece) {
  state.piece = piece;
  $('#bpm').value = String(piece.bpm);
  $('#bpmOut').textContent = piece.bpm;
  $('#root').value = String(piece.rootPc);
  $('#scale').value = piece.scale;
  $('#seed').value = String(piece.seed);
  $('#summary').textContent = `${NOTE_NAMES[piece.rootPc]} ${prettyScale(piece.scale)} · ${piece.bpm} BPM · ${piece.steps} steps`;
  renderGrid();
}

function prettyScale(name) {
  return name.replace(/([A-Z])/g, ' $1').toLowerCase();
}

function rebuild(patch) {
  const seed = patch.seed ?? (Number($('#seed').value) || 1);
  const piece = generatePiece(seed, {
    steps: state.piece.steps,
    bars: state.piece.bars,
    bpm: patch.bpm ?? Number($('#bpm').value),
    rootPc: patch.rootPc ?? Number($('#root').value),
    scale: patch.scale ?? $('#scale').value,
  });
  setPiece(piece);
  if (state.playing) { stop(); play(); }
}

function init() {
  const rootSel = $('#root');
  NOTE_NAMES.forEach((n, i) => {
    const o = document.createElement('option');
    o.value = String(i); o.textContent = n;
    rootSel.appendChild(o);
  });
  const scaleSel = $('#scale');
  Object.keys(SCALES).forEach((k) => {
    const o = document.createElement('option');
    o.value = k; o.textContent = prettyScale(k);
    scaleSel.appendChild(o);
  });

  $('#play').addEventListener('click', play);
  $('#reroll').addEventListener('click', () => rebuild({ seed: Math.floor(Math.random() * 1e6) }));
  $('#remix').addEventListener('click', () => {
    setPiece(remelodize(state.piece, Math.floor(Math.random() * 1e6)));
    if (state.playing) { stop(); play(); }
  });
  $('#bpm').addEventListener('input', (e) => {
    $('#bpmOut').textContent = e.target.value;
    state.piece.bpm = Number(e.target.value);
    if (state.transport) state.transport.bpm = Number(e.target.value);
    $('#summary').textContent = `${NOTE_NAMES[state.piece.rootPc]} ${prettyScale(state.piece.scale)} · ${state.piece.bpm} BPM · ${state.piece.steps} steps`;
  });
  rootSel.addEventListener('change', () => rebuild({ rootPc: Number(rootSel.value) }));
  scaleSel.addEventListener('change', () => rebuild({ scale: scaleSel.value }));
  $('#seed').addEventListener('change', () => rebuild({ seed: Number($('#seed').value) || 1 }));
  $('#export').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true; btn.textContent = 'Rendering…';
    try {
      const wav = await renderPiece(state.piece, { loops: 2 });
      downloadWav(wav, `cascade-${state.piece.seed}.wav`);
    } finally {
      btn.disabled = false; btn.textContent = 'Export WAV';
    }
  });
  $('#steps').addEventListener('change', (e) => {
    state.piece.steps = Number(e.target.value);
    rebuild({});
  });

  setPiece(state.piece);
  resizeCanvas();
  const loop = (level) => { drawScope(level); requestAnimationFrame(() => loop(level)); };
  loop(0.1);
  void VOICES;
}

document.addEventListener('DOMContentLoaded', init);

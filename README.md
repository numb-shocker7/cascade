# cascade

A generative rhythm studio that runs in the browser on nothing but the Web Audio API.
No samples, no libraries, no build step: press play and it composes a piece, or edit any
step by hand.

![cascade](docs/screenshot.png)

## What it does

- **Six voices, one piece.** Kick, snare, hat, bass, pad and lead are all synthesised:
  a pitch-swept sine for the kick, filtered noise for the snare and hat, and two-operator
  FM for the pitched voices.
- **Euclidean rhythms.** Each voice's pattern comes from Bjorklund's algorithm, so hits
  are spread as evenly as the step count allows. `E(3,8)` is the tresillo, `E(5,8)` the
  cinquillo.
- **Harmony that holds up.** Patterns are quantised to the selected scale, and each
  chord tone is voiced as the inversion closest to the previous one, so a random
  pattern still moves like a progression instead of jumping.
- **Deterministic.** A piece is a function of its seed. The same seed always rebuilds
  the same music, and `Remix melody` keeps the rhythm while re-choosing the notes.
- **Bounce to WAV.** Export renders the piece offline through an `OfflineAudioContext`
  and encodes 16-bit PCM WAV in the browser, including a procedurally generated
  convolution reverb tail.

## Run it

```bash
git clone <this repo>
cd cascade
python3 -m http.server 8080     # any static server; ES modules need http(s)
# open http://localhost:8080
```

```bash
npm test        # 26 unit tests, no dependencies
```

## Architecture

```
src/euclidean.js   Bjorklund's algorithm, rotations, density
src/theory.js      pitch, scales, triads, voice leading, progressions
src/piece.js       seed -> patterns + notes (the composition model)
src/engine.js      transport math: step timing and the lookahead window
src/synth.js       Web Audio voices, noise and impulse generation, mix bus
src/render.js      offline render to WAV
src/wav.js         16-bit PCM encoder and peak normaliser
src/main.js        UI, scheduling loop, canvas scope
```

The scheduler is the standard lookahead design: a 25 ms timer pulls every step that
falls inside the next 120 ms and schedules it on the audio clock, so playback does not
drift when the main thread is busy. All of the musical logic is pure and testable
without an audio device, which is why `npm test` runs in plain Node.

## Licence

MIT

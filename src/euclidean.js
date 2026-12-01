// Euclidean rhythm: spread `pulses` onsets as evenly as possible across `steps`.
//
// This is Bjorklund's algorithm in its iterative form (Toussaint, 2005): start
// with `pulses` groups of one hit and `steps - pulses` groups of one rest, then
// repeatedly distribute the shorter list of groups across the longer one until
// a single group is left. The result is the canonical rotation that begins with
// a hit; `rotation` shifts it afterwards.

export function euclidean(pulses, steps, rotation = 0) {
  if (!Number.isInteger(steps) || steps <= 0) throw new RangeError('steps must be a positive integer');
  if (!Number.isInteger(pulses) || pulses < 0 || pulses > steps) {
    throw new RangeError('pulses must be an integer in 0..steps');
  }
  if (pulses === 0) return rotate(new Array(steps).fill(0), rotation);
  if (pulses === steps) return rotate(new Array(steps).fill(1), rotation);

  let a = Array.from({ length: pulses }, () => [1]);
  let b = Array.from({ length: steps - pulses }, () => [0]);

  while (b.length > 1) {
    const pairs = Math.min(a.length, b.length);
    const next = [];
    for (let i = 0; i < pairs; i++) next.push(a[i].concat(b[i]));
    if (a.length > pairs) {
      b = a.slice(pairs);
      a = next;
    } else {
      b = b.slice(pairs);
      a = next;
    }
  }

  return rotate(a.concat(b).flat(), rotation);
}

export function rotate(pattern, rotation) {
  const n = pattern.length;
  if (!n) return pattern.slice();
  const r = ((rotation % n) + n) % n;
  return pattern.slice(n - r).concat(pattern.slice(0, n - r));
}

export function density(pattern) {
  if (!pattern.length) return 0;
  return pattern.reduce((a, b) => a + b, 0) / pattern.length;
}

export function onsets(pattern) {
  const out = [];
  for (let i = 0; i < pattern.length; i++) if (pattern[i]) out.push(i);
  return out;
}

export function shift(pattern, n) {
  return rotate(pattern, n);
}

export function invert(pattern) {
  return pattern.map((v) => (v ? 0 : 1));
}

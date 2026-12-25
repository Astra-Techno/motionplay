// Wall Volley's ball, smash, wall and target sounds (original, synthesized).
// Run from the repo root: node scripts/wall_volley_sounds.mjs
// Mono PCM to work without a system encoder.
import { writeFileSync } from 'node:fs';
const rate = 22050;
function track(name, duration, compose) {
  const samples = new Float32Array(Math.round(rate * duration));
  const note = (start, hz, len, gain = 0.17, kind = 'bell', slide = 0) => {
    let angle = 0;
    for (let i = 0; i < len * rate; i++) {
      const t = i / rate,
        a = t / len;
      angle += (Math.PI * 2 * (hz + slide * a)) / rate;
      let y = Math.sin(angle);
      if (kind === 'bell') y += 0.26 * Math.sin(angle * 2.01) + 0.19 * Math.sin(angle * 3.92);
      if (kind === 'brass') y += 0.35 * Math.sin(angle * 2) + 0.14 * Math.sin(angle * 3);
      if (kind === 'air') y = Math.sin(angle + 8 * Math.sin(angle * 1.34)) * 0.56;
      const env = Math.min(1, t * 160) * (1 - a) ** (kind === 'brass' ? 1 : 2);
      samples[(i + Math.round(start * rate)) % samples.length] += gain * y * env;
    }
  };
  // Band-limited noise: a crowd's roar or a swish, from two one-pole filters.
  let seed = 7;
  const noise = (start, len, gain, low, high, shape = 'swell') => {
    let a = 0,
      b = 0;
    const kLow = 1 - Math.exp((-2 * Math.PI * low) / rate);
    const kHigh = 1 - Math.exp((-2 * Math.PI * high) / rate);
    for (let i = 0; i < len * rate; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      a += kHigh * (white - a);
      b += kLow * (a - b);
      const t = i / (len * rate);
      const env =
        shape === 'swell'
          ? Math.sin(Math.PI * Math.min(1, t * 1.6)) ** 0.7 * (1 - t) ** 0.6
          : (1 - t) ** 3 * Math.min(1, t * 40);
      samples[(i + Math.round(start * rate)) % samples.length] += gain * (a - b) * env;
    }
  };
  compose(note, noise);
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write('RIFF');
  data.writeUInt32LE(data.length - 8, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => data.writeInt16LE(Math.round(Math.tanh(v) * 31500), 44 + 2 * i));
  writeFileSync('apps/web/src/games/wall-volley/art/' + name + '.wav', data);
}
const freq = (n) => 261.6256 * 2 ** (n / 12);
track('pok', 0.16, (p) => {
  p(0, 420, 0.07, 0.9, 'drum', -260);
  p(0, 1500, 0.025, 0.45, 'air', -900);
  p(0.004, 210, 0.12, 0.5, 'brass', -90);
});
track('smack', 0.34, (p) => {
  p(0, 300, 0.09, 1, 'brass', -220);
  p(0, 2200, 0.05, 0.8, 'air', -1600);
  p(0.01, 130, 0.25, 0.7, 'drum', -70);
  p(0.02, 900, 0.18, 0.25, 'air', -700);
});
track('thunk', 0.28, (p) => {
  p(0, 150, 0.2, 0.9, 'drum', -80);
  p(0, 700, 0.04, 0.4, 'air', -500);
  p(0.006, 95, 0.24, 0.45, 'brass', -40);
});
track('chime', 0.9, (p) => {
  [12, 16, 19, 24].forEach((n, i) => p(i * 0.06, freq(n + 12), 0.7, 0.2));
  p(0.24, freq(36), 0.6, 0.12);
});
track('cheer', 1.6, (p, n) => {
  n(0, 1.6, 2.4, 300, 2600);
  // A few voices rising inside the roar.
  for (let i = 0; i < 6; i++) p(0.1 + i * 0.07, 260 + i * 47, 0.9, 0.025, 'air', 90);
});
// The weight of a power smash, at the hands and again at the wall.
track('boom', 0.62, (p, n) => {
  p(0, 128, 0.6, 1.25, 'drum', -92);
  p(0, 64, 0.5, 0.5, 'brass', -26);
  n(0, 0.16, 2.2, 120, 1800, 'hit');
});
track('whoosh', 0.36, (p, n) => n(0, 0.36, 2.6, 500, 5200, 'hit'));
// Party balls: a shell that cracks, a balloon that bursts, a rocket with a crackling end.
track('crack', 0.32, (p, n) => {
  n(0, 0.05, 3.4, 700, 5200, 'hit');
  p(0, 620, 0.06, 0.9, 'drum', -300);
  p(0.035, 410, 0.12, 0.6, 'brass', -190);
  n(0.045, 0.14, 1.8, 400, 3000, 'hit');
});
track('pop', 0.2, (p, n) => {
  n(0, 0.07, 4.2, 300, 6500, 'hit');
  p(0, 760, 0.05, 0.8, 'drum', -560);
  p(0.02, 1900, 0.12, 0.12, 'air', -1500);
});
track('rocket', 1.5, (p, n) => {
  p(0, 150, 0.5, 1, 'drum', -100);
  n(0, 0.3, 2.8, 100, 2600, 'hit');
  for (let i = 0; i < 16; i++)
    n(0.2 + i * 0.055 + (i % 3) * 0.013, 0.05, 1.7 - i * 0.08, 1500, 7000, 'hit');
  p(0.1, 1500, 0.8, 0.05, 'air', -900);
});

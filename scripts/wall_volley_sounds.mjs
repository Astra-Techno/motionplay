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
  compose(note);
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

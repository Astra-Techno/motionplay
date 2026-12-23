// Skybound's pickup, fanfare, wind, landing, crash and footstep sounds (original, synthesized).
// Run from the repo root: node scripts/skybound_sounds.mjs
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
  writeFileSync('apps/web/src/games/skybound/art/' + name + '.wav', data);
}
const freq = (n) => 261.6256 * 2 ** (n / 12);
track('coin', 0.22, (p) => {
  p(0, 987, 0.105, 0.31);
  p(0.075, 1318, 0.144, 0.33);
});
track('fanfare', 3, (p) =>
  [7, 12, 16, 19, 24, 28].forEach((n, i) => p(i * 0.083, freq(n), 1.31, 0.21)),
);
track('wind', 0.32, (p) => p(0, 180, 0.32, 0.38, 'air', 320));
track('thud', 0.25, (p) => {
  p(0, 172, 0.14, 0.84, 'drum', -143);
  p(0, 860, 0.045, 0.69, 'air', -560);
  p(0.014, 93, 0.231, 0.53, 'brass', -57);
});
track('crash', 0.5, (p) => {
  p(0, 210, 0.22, 0.89, 'brass', -188);
  p(0, 650, 0.115, 0.8, 'air', -590);
  p(0.046, 92, 0.39, 0.63, 'drum', -61);
  for (let i = 0; i < 5; i++) p(0.08 + i * 0.043, 490 - i * 61, 0.068, 0.31, 'air', -150);
});
track('foot', 0.096, (p) => {
  p(0, 191, 0.093, 0.58, 'drum', -140);
  p(0, 940, 0.04, 0.34, 'air', -710);
});

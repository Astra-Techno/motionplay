// Original looping mallet, bass, drum and shaker parts. Render deterministic mono PCM.
import { writeFileSync } from 'node:fs';
const rate = 24000,
  beat = 60 / 144,
  bars = 16,
  count = bars * 4 * beat * rate;
const samples = new Float32Array(count);
let seed = 41;
function note(at, kind, hz, duration, volume) {
  const start = Math.round(at * rate * beat);
  let ring = 0,
    last = 0;
  for (let j = 0; j < duration * rate; j++) {
    const s = j / rate,
      t = s / duration;
    seed = (seed * 16807) % 2147483647;
    const n = seed / 1073741824 - 1;
    const p = 2 * Math.PI * hz * s;
    let v;
    if (kind === 'drum')
      v =
        Math.sin(p + 9 * (1 - Math.exp(-55 * s))) +
        0.18 * Math.sin(p * 1.62) +
        n * 0.31 * Math.exp(-s * 88);
    if (kind === 'hat') v = (n - last) * 0.53;
    if (kind === 'wood')
      v = Math.sin(p) + 0.43 * Math.sin(2.98 * p) * Math.exp(-25 * s) + 0.23 * Math.sin(4.01 * p);
    if (kind === 'string') v = Math.sin(p) + 0.22 * Math.sin(2 * p) + 0.3 * Math.sin(p * 1.009);
    last = n;
    const env =
      Math.min(1, s * (kind === 'string' ? 21 : 600)) * (1 - t) ** (kind === 'string' ? 1 : 3);
    ring += (v - ring) * 0.74;
    samples[(start + j) % count] += ring * env * volume;
  }
}
const freq = (m) => 440 * 2 ** ((m - 69) / 12);
for (let bar = 0; bar < bars; bar++) {
  const b = 4 * bar,
    root = [38, 38, 34, 36, 38, 41, 36, 33][bar % 8];
  for (const at of [0, 1.5, 2, 3.25])
    note(b + at, 'drum', at === 0 ? 59 : 78, 0.32, at === 0 ? 0.74 : 0.43);
  for (const at of [1, 2.75, 3, 3.76]) note(b + at, 'drum', at === 3 ? 174 : 226, 0.16, 0.31);
  for (let j = 0; j < 16; j++) note(b + j / 4, 'hat', 0, 0.074, j % 2 ? 0.075 : 0.134);
  for (const at of [0, 0.75, 1.5, 2.5, 3])
    note(b + at, 'string', freq(root + (at === 2.5 ? 7 : 0)), 0.43, 0.28);
  const riff = bar % 2 ? [0, 7, 12, 15, 7, 12] : [0, 12, 7, 0, 3, 7];
  riff.forEach((m, i) =>
    note(b + [0, 0.5, 0.76, 1.5, 2.25, 3.5][i], 'wood', freq(root + 12 + m), 0.44, 0.21),
  );
  if (bar >= 4)
    for (const [i, pitch] of [74, 77, 81, 79, 74, 72, 69, 72].entries()) {
      if (i % 2 === bar % 2)
        note(b + i * 0.5, 'wood', freq(pitch - (bar > 11 ? 12 : 0)), 0.74, 0.145);
    }
}
const wav = Buffer.alloc(44 + 2 * count);
wav.write('RIFF');
wav.writeUInt32LE(wav.length - 8, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(rate, 24);
wav.writeUInt32LE(rate * 2, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(count * 2, 40);
samples.forEach((v, i) => wav.writeInt16LE(Math.round(31500 * Math.tanh(v)), 44 + 2 * i));
writeFileSync('apps/web/src/games/skybound/art/pursuit.wav', wav);

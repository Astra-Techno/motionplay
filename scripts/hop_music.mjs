// Original Hop Kingdom motifs. Mono PCM to work without a system encoder.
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
  writeFileSync('apps/web/src/games/hop-kingdom/art/' + name + '.wav', data);
}
const freq = (n) => 261.6256 * 2 ** (n / 12);
for (const [name, bpm] of [
  ['meadow', 110],
  ['run', 124],
  ['surge', 136],
]) {
  const beat = 60 / bpm;
  track(name, 16 * beat, (play) => {
    const lead = [
      4, 7, 12, 14, 12, 7, 4, 2, 5, 9, 12, 16, 14, 12, 9, 5, 7, 11, 14, 19, 17, 14, 11, 7, 9, 12,
      16, 14, 12, 7, 2, 4,
    ];
    lead.forEach((n, i) => {
      const t = (beat * i) / 2,
        bass = [0, 5, 7, -3][Math.floor(i / 8)];
      if (!(i % 2)) play(t, freq(bass - 12 + (i % 4 ? 7 : 0)), beat * 0.94, 0.19, 'brass');
      if (i % 4 !== 3 || name === 'surge')
        play(
          t,
          freq(n + (name === 'surge' ? 12 : 0)),
          beat * 0.81,
          0.17,
          name === 'run' ? 'brass' : 'bell',
        );
      if (name !== 'meadow')
        play(t, i % 2 ? 990 : 92, 0.094, i % 2 ? 0.09 : 0.18, i % 2 ? 'air' : 'drum', -55);
    });
  });
}
track('hop', 0.18, (p) => p(0, 305, 0.18, 0.37, 'bell', 840));
track('smash', 0.34, (p) => {
  p(0, 119, 0.2, 0.44, 'air', -45);
  p(0.07, 1270, 0.26, 0.26);
});
track('coin', 0.22, (p) => {
  p(0, 987, 0.105, 0.31);
  p(0.075, 1318, 0.144, 0.33);
});
track('fanfare', 3, (p) =>
  [7, 12, 16, 19, 24, 28].forEach((n, i) => p(i * 0.083, freq(n), 1.31, 0.21)),
);
track('stomp', 0.28, (p) => p(0, 390, 0.28, 0.47, 'brass', -340));
track('wind', 0.32, (p) => p(0, 180, 0.32, 0.38, 'air', 320));
track('kick', 0.41, (p) => {
  p(0, 149, 0.14, 0.51, 'brass', -80);
  for (let i = 0; i < 4; i++) p(0.12 + i * 0.053, 700 + i * 217, 0.13, 0.19);
});
track('bell', 2.4, (p) =>
  [1, 2.005, 2.81, 4.4].forEach((n, i) => p(0, 392 * n, 2.4, 0.38 / (1 + i))),
);
track('victory', 6.5, (p) =>
  [0, 4, 7, 12, 7, 9, 11, 12].forEach((n, i) => {
    p(i * 0.24, freq(n), i === 7 ? 4 : 0.6, 0.26, 'brass');
    p(i * 0.24, freq(n + 12), 1.17, 0.14);
  }),
);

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

// The cricket game's stadium sounds (original, synthesized): the murmur of a full stadium that
// loops, the roar for a four or a six, claps for the run-up, a groan for a miss, and the bat.
// Run from the repo root: node scripts/cricket_sounds.mjs
// Mono PCM to work without a system encoder.
import { writeFileSync } from 'node:fs';

const folder = 'apps/web/src/games/cricket/sounds/';
let seed = 11;
const random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

function track(name, rate, seconds, compose) {
  const samples = new Float32Array(Math.round(rate * seconds));
  const put = (i, v) => {
    // What runs over the end comes in again at the start, so a loop has no seam.
    samples[((i % samples.length) + samples.length) % samples.length] += v;
  };
  /** Noise between two pitches, shaped by `env(t)` with t in seconds. */
  const noise = (start, length, low, high, env) => {
    let [a, b, c] = [0, 0, 0];
    const kHigh = 1 - Math.exp((-2 * Math.PI * high) / rate);
    const kLow = 1 - Math.exp((-2 * Math.PI * low) / rate);
    for (let i = 0; i < length * rate; i++) {
      a += kHigh * (random() * 2 - 1 - a);
      b += kHigh * (a - b);
      c += kLow * (b - c);
      put(i + Math.round(start * rate), (b - c) * env(i / rate));
    }
  };
  /** One voice singing "aah" or "ooh": a buzz through two throat pitches. */
  const voice = (start, length, from, to, [f1, f2], gain) => {
    let angle = random() * 6;
    const wobble = 4 + 3 * random();
    let [y1, y2, z1, z2] = [0, 0, 0, 0];
    const ring = (f, r) => [2 * r * Math.cos((2 * Math.PI * f) / rate), -r * r];
    const [a1, b1] = ring(f1, 0.985),
      [a2, b2] = ring(f2, 0.98);
    for (let i = 0; i < length * rate; i++) {
      const t = i / rate,
        u = t / length;
      const hz = (from + (to - from) * u) * (1 + 0.012 * Math.sin(2 * Math.PI * wobble * t));
      angle += hz / rate;
      const buzz = (angle % 1) * 2 - 1;
      const v = buzz + a1 * y1 + b1 * y2;
      y2 = y1;
      y1 = v;
      const w = buzz + a2 * z1 + b2 * z2;
      z2 = z1;
      z1 = w;
      const env = Math.min(1, u * 7) * (1 - u) ** 0.8;
      put(i + Math.round(start * rate), gain * env * (v * 0.035 + w * 0.022));
    }
  };
  const tone = (start, length, hz, gain, fade = 5, slide = 0) => {
    let angle = 0;
    for (let i = 0; i < length * rate; i++) {
      const t = i / rate;
      angle += (2 * Math.PI * (hz + slide * t)) / rate;
      put(
        i + Math.round(start * rate),
        Math.sin(angle) * gain * Math.exp(-t * fade) * Math.min(1, t * 900),
      );
    }
  };
  compose({ noise, voice, tone });
  const peak = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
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
  samples.forEach((v, i) => data.writeInt16LE(Math.round((v / peak) * 30000), 44 + 2 * i));
  writeFileSync(folder + name + '.wav', data);
  const loud = Math.sqrt(samples.reduce((s, v) => s + (v / peak) ** 2, 0) / samples.length);
  console.log(name, seconds + ' s', data.length + ' bytes', 'rms ' + loud.toFixed(3));
}

const aah = [730, 1150],
  ooh = [420, 850];

// Twelve seconds of a full stadium: a low rumble, talk, far voices, a few claps and a horn.
track('crowd', 16000, 12, ({ noise, voice, tone }) => {
  const loop = (n, phase) => (t) => 0.75 + 0.25 * Math.sin((2 * Math.PI * n * t) / 12 + phase);
  noise(0, 12, 90, 420, (t) => 1.5 * loop(2, 0)(t));
  noise(0, 12, 380, 1500, (t) => 1.1 * loop(3, 1.4)(t) * loop(1, 0.3)(t));
  noise(0, 12, 1200, 3200, (t) => 0.35 * loop(5, 2)(t));
  for (let i = 0; i < 90; i++) {
    const hz = 130 + 210 * random();
    voice(
      random() * 12,
      0.5 + 1.1 * random(),
      hz,
      hz * (0.85 + 0.4 * random()),
      random() < 0.5 ? aah : ooh,
      0.1 + 0.14 * random(),
    );
  }
  for (let i = 0; i < 70; i++)
    noise(random() * 12, 0.05, 900, 3500, (t) => 0.7 * Math.exp(-t * 90));
  for (const at of [2.1, 2.5, 8.4]) tone(at, 0.32, 466, 0.02, 1);
});

// Everybody at once: it bursts, holds, and falls back into the murmur.
track('roar', 22050, 3.4, ({ noise, voice }) => {
  const swell = (t) => Math.min(1, t * 9) * (t < 1.1 ? 1 : Math.exp(-(t - 1.1) * 1.25));
  noise(0, 3.4, 220, 1500, (t) => 2.6 * swell(t));
  noise(0, 3.4, 1000, 4200, (t) => 1.7 * swell(t) * (0.85 + 0.15 * Math.sin(t * 19)));
  for (let i = 0; i < 70; i++) {
    const hz = 170 + 260 * random();
    voice(
      0.02 + 0.5 * random() ** 2,
      1.2 + 1.6 * random(),
      hz,
      hz * (1.05 + 0.3 * random()),
      aah,
      0.3,
    );
  }
  for (let i = 0; i < 90; i++)
    noise(0.3 + 2.8 * random(), 0.04, 1100, 4200, (t) => 1.1 * Math.exp(-t * 110));
});

// Thousands of hands, not quite together.
track('clap', 22050, 0.36, ({ noise }) => {
  for (let i = 0; i < 60; i++) {
    const at = 0.02 + 0.075 * (random() + random()) * 0.5;
    const low = 700 + 700 * random();
    noise(at, 0.05, low, low * 3, (t) => Math.exp(-t * (90 + 60 * random())));
  }
  noise(0, 0.36, 400, 2400, (t) => 0.5 * Math.exp(-t * 14) * Math.min(1, t * 60));
});

track('groan', 22050, 1.5, ({ noise, voice }) => {
  const env = (t) => Math.min(1, t * 6) * Math.max(0, 1 - t / 1.5) ** 1.3;
  noise(0, 1.5, 180, 800, (t) => 1.5 * env(t));
  for (let i = 0; i < 46; i++) {
    const hz = 170 + 150 * random();
    voice(0.12 * random(), 0.9 + 0.5 * random(), hz * 1.12, hz * 0.7, ooh, 0.3);
  }
});

// Leather on willow: a sharp click, then the blade rings for a moment.
track('willow', 22050, 0.34, ({ noise, tone }) => {
  noise(0, 0.03, 900, 6500, (t) => 3.2 * Math.exp(-t * 260));
  tone(0, 0.2, 1240, 0.5, 60, -900);
  tone(0.001, 0.26, 540, 0.75, 34, -260);
  tone(0.002, 0.32, 232, 0.6, 24, -90);
  noise(0.004, 0.2, 200, 1500, (t) => 0.8 * Math.exp(-t * 34));
});

// Wall Volley's instruments: single notes that the game's band plays (songs.ts). Original,
// synthesized here; no samples or recordings of anyone.
// Run from the repo root: node scripts/wall_volley_music.mjs
import { writeFileSync } from 'node:fs';

const rate = 22050;
const tau = Math.PI * 2;
let seed = 11;
const white = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
};
/** A one-pole filter: keeps what is below `hz`. */
const lowpass = (hz) => {
  const k = 1 - Math.exp((-tau * hz) / rate);
  let y = 0;
  return (x) => (y += k * (x - y));
};

function instrument(name, seconds, peak, voice) {
  const n = Math.round(rate * seconds);
  const samples = new Float32Array(n);
  for (let i = 0; i < n; i++) samples[i] = voice(i / rate, i);
  // No click at either end, and every instrument as loud as it was meant.
  let top = 0;
  for (let i = 0; i < n; i++) {
    samples[i] *= Math.min(1, i / 24, (n - 1 - i) / 220);
    top = Math.max(top, Math.abs(samples[i]));
  }
  const data = Buffer.alloc(44 + n * 2);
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
  data.writeUInt32LE(n * 2, 40);
  samples.forEach((v, i) => data.writeInt16LE(Math.round((v / top) * peak * 32000), 44 + 2 * i));
  writeFileSync(`apps/web/src/games/wall-volley/art/band/${name}.wav`, data);
}

/** A drum skin: the tone falls as it dies away. */
function skin(from, to, fall, die) {
  let angle = 0;
  return (t) => {
    const hz = to + (from - to) * Math.exp(-t / fall);
    angle += (tau * hz) / rate;
    return Math.sin(angle) * Math.exp(-t / die);
  };
}

// The low side of a barrel drum, and its bright side played with a stick.
{
  const body = skin(168, 74, 0.028, 0.13),
    second = skin(262, 128, 0.02, 0.05),
    soft = lowpass(900);
  instrument(
    'dum',
    0.42,
    0.95,
    (t) => body(t) + 0.35 * second(t) + soft(white()) * Math.exp(-t / 0.008) * 0.8,
  );
}
{
  const ring = skin(620, 415, 0.012, 0.045),
    over = skin(1180, 905, 0.01, 0.024),
    bright = lowpass(5200);
  instrument(
    'tak',
    0.2,
    0.85,
    (t) => ring(t) + 0.55 * over(t) + bright(white()) * Math.exp(-t / 0.012) * 0.9,
  );
}
{
  const wood = skin(1900, 1640, 0.006, 0.016);
  instrument('tik', 0.07, 0.6, (t) => wood(t) + white() * Math.exp(-t / 0.003) * 0.5);
}
// Small bells and a shaker: noise without its low part.
{
  const low = lowpass(4200);
  instrument('cha', 0.12, 0.55, (t) => {
    const x = white();
    return (x - low(x)) * Math.min(1, t / 0.012) * Math.exp(-t / 0.028);
  });
}
// Many hands: a few claps close together.
{
  const low = lowpass(750),
    high = lowpass(3600);
  instrument('clap', 0.26, 0.8, (t) => {
    const x = high(white());
    const hands = [0, 0.011, 0.023].reduce(
      (s, d) => s + (t >= d ? Math.exp(-(t - d) / 0.006) : 0),
      0,
    );
    return (
      (x - low(x)) * (hands + 0.7 * Math.exp(-Math.max(0, t - 0.03) / 0.05) * (t > 0.03 ? 1 : 0))
    );
  });
}
// Bass and melody notes are recorded on C (65.4 Hz and 523.3 Hz) and played faster or slower.
{
  const round = lowpass(520);
  instrument('bass', 0.5, 0.9, (t) => {
    const a = tau * 65.406 * t;
    const x = Math.sin(a) + 0.5 * Math.sin(2 * a) + 0.28 * Math.sin(3 * a) + 0.12 * Math.sin(5 * a);
    return round(x) * Math.exp(-t / 0.2);
  });
}
{
  // A bright reed: many overtones, a scoop into the note and a little vibrato.
  let angle = 0;
  const body = lowpass(4200);
  instrument('reed', 0.42, 0.7, (t) => {
    const hz =
      523.25 *
      (1 - 0.045 * Math.exp(-t / 0.02)) *
      (1 + 0.006 * Math.sin(tau * 6 * t) * Math.min(1, t / 0.12));
    angle += (tau * hz) / rate;
    let x = 0;
    for (const [k, g] of [
      [1, 0.6],
      [2, 0.85],
      [3, 1],
      [4, 0.6],
      [5, 0.42],
      [6, 0.22],
      [7, 0.15],
    ])
      x += g * Math.sin(k * angle);
    return body(x) * Math.min(1, t / 0.018) * Math.exp(-t / 0.24) * (1 - (t / 0.42) ** 4);
  });
}
{
  // A plucked string for the chords.
  const n = Math.round(rate / 261.63);
  const string = Float32Array.from({ length: n }, white);
  let k = 0;
  instrument('pluck', 0.6, 0.6, (t) => {
    const next = (k + 1) % n;
    const y = string[k];
    string[k] = 0.4975 * (string[k] + string[next]);
    k = next;
    return y * Math.exp(-t / 0.3);
  });
}

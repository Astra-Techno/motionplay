// Dance Twin's instruments: single notes that the game's band plays (songs.ts). Original,
// synthesized here; no samples or recordings of anyone.
// Run from the repo root: node scripts/dance_twin_music.mjs
import { writeFileSync } from 'node:fs';

const rate = 22050;
const tau = Math.PI * 2;
let seed = 23;
const white = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
};
/** A one-pole filter: keeps what is below `hz`. */
const lowpass = () => {
  let y = 0;
  return (x, hz) => (y += (1 - Math.exp((-tau * hz) / rate)) * (x - y));
};

function instrument(name, seconds, peak, voice) {
  const n = Math.round(rate * seconds);
  const samples = new Float32Array(n);
  for (let i = 0; i < n; i++) samples[i] = voice(i / rate);
  // No click at either end, and every instrument as loud as it was meant.
  let top = 0;
  for (let i = 0; i < n; i++) {
    samples[i] *= Math.min(1, i / 16, (n - 1 - i) / 300);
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
  writeFileSync(`apps/web/src/games/dance-twin/art/band/${name}.wav`, data);
}

// A round, warm kick: a tone that falls into the bass.
{
  let angle = 0;
  const click = lowpass();
  instrument('kick', 0.34, 0.95, (t) => {
    angle += (tau * (49 + 130 * Math.exp(-t / 0.022))) / rate;
    return (
      Math.tanh(1.6 * Math.sin(angle) * Math.exp(-t / 0.12)) +
      0.25 * click(white(), 2600) * Math.exp(-t / 0.004)
    );
  });
}
// A snare with a few hands clapping in it.
{
  const [low, high] = [lowpass(), lowpass()];
  let angle = 0;
  instrument('snare', 0.26, 0.8, (t) => {
    const x = high(white(), 6500);
    angle += (tau * (178 + 60 * Math.exp(-t / 0.01))) / rate;
    const hands = [0, 0.009, 0.019].reduce(
      (s, d) => s + (t >= d ? Math.exp(-(t - d) / 0.007) : 0),
      0,
    );
    return (
      0.55 * Math.sin(angle) * Math.exp(-t / 0.05) +
      (x - low(x, 900)) * (0.55 * hands + 0.8 * Math.exp(-t / 0.055))
    );
  });
}
// Closed and open cymbals: noise without its low part.
for (const [name, seconds, die] of [
  ['hat', 0.07, 0.016],
  ['ride', 0.24, 0.07],
]) {
  const [one, two] = [lowpass(), lowpass()];
  instrument(name, seconds, 0.5, (t) => {
    const x = white(),
      y = x - one(x, 6200);
    return (y - two(y, 6200)) * Math.exp(-t / die);
  });
}
// Bass, chords and tune are recorded on C (65.4, 261.6 and 523.3 Hz) and played faster or slower.
{
  // A rubbery bass whose brightness closes quickly.
  const [one, two] = [lowpass(), lowpass()];
  instrument('bass', 0.42, 0.9, (t) => {
    const phase = (65.406 * t) % 1;
    const saw = 2 * phase - 1,
      square = phase < 0.5 ? 1 : -1;
    const open = 190 + 1500 * Math.exp(-t / 0.06);
    const x = two(one(0.6 * saw + 0.4 * square, open), open);
    return Math.tanh(1.8 * (x + 0.5 * Math.sin(tau * 65.406 * t))) * Math.exp(-t / 0.26);
  });
}
{
  // An electric piano: a struck fork, bright at first.
  instrument('keys', 0.62, 0.6, (t) => {
    const a = tau * 261.63 * t;
    const strike = 1.5 * Math.exp(-t / 0.09) + 0.25;
    return (
      (Math.sin(a + strike * Math.sin(a)) + 0.18 * Math.sin(7 * a) * Math.exp(-t / 0.03)) *
      Math.exp(-t / 0.28)
    );
  });
}
{
  // The tune: a marimba with a little whistle in it.
  instrument('bell', 0.5, 0.6, (t) => {
    const a = tau * 523.25 * t;
    return (
      Math.sin(a) * Math.exp(-t / 0.21) +
      0.32 * Math.sin(3.93 * a) * Math.exp(-t / 0.035) +
      0.22 * Math.sin(2 * a) * Math.exp(-t / 0.1)
    );
  });
}
{
  // A rising whoosh into a new part, and the happy crowd for a lit arch.
  const [low, high] = [lowpass(), lowpass()];
  instrument('rise', 0.9, 0.5, (t) => {
    const x = high(white(), 700 + 6000 * (t / 0.9) ** 2);
    return (x - low(x, 300 + 2000 * (t / 0.9) ** 2)) * (t / 0.9) ** 2;
  });
}

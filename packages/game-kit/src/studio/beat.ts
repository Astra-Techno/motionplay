/** Finds the beat of a song, so that the twin can dance to somebody's own music. Pure. */
export interface Beat {
  readonly bpm: number;
  /** Seconds into the song of one beat. */
  readonly offset: number;
  /** 0..1: how clear the beat is. */
  readonly sure: number;
}
const [slowest, fastest] = [75, 165];
/** Readings of the loudness a second. */
const rate = 100;
/** This much of the song is listened to (s). */
const listen = 45;

/** How much louder it gets from one moment to the next. */
export function onsets(samples: Float32Array, sampleRate: number): Float32Array {
  const step = sampleRate / rate;
  const count = Math.floor(Math.min(samples.length, sampleRate * listen) / step);
  const out = new Float32Array(count);
  let before = 0;
  let low = 0;
  // Drums and bass carry the beat: a plain low-pass is enough to hear them.
  const mix = Math.min(1, (2 * Math.PI * 180) / sampleRate);
  for (let i = 0; i < count; i++) {
    let sum = 0;
    const [from, to] = [Math.floor(i * step), Math.floor((i + 1) * step)];
    for (let j = from; j < to; j++) {
      low += (samples[j]! - low) * mix;
      sum += low * low;
    }
    const loud = Math.sqrt(sum / Math.max(1, to - from));
    out[i] = Math.max(0, loud - before);
    before = loud;
  }
  return out;
}

export function findBeat(samples: Float32Array, sampleRate: number): Beat | null {
  const o = onsets(samples, sampleRate);
  if (o.length < rate * 4) return null;
  const mean = o.reduce((a, b) => a + b, 0) / o.length;
  if (!(mean > 1e-6)) return null;
  for (let i = 0; i < o.length; i++) o[i] = o[i]! - mean;
  const alike = (lag: number): number => {
    let sum = 0;
    for (let i = 0; i + lag < o.length; i++) sum += o[i]! * o[i + lag]!;
    return sum / (o.length - lag);
  };
  const self = alike(0);
  let best = { lag: 0, score: -Infinity, plain: 0 };
  const [from, to] = [Math.floor((60 / fastest) * rate), Math.ceil((60 / slowest) * rate)];
  for (let lag = from; lag <= to; lag++) {
    // Two and four beats on it must sound alike too, and a middling speed is the likelier one.
    const plain = alike(lag);
    const bpm = (60 * rate) / lag;
    const usual = Math.exp(-0.5 * (Math.log2(bpm / 112) / 0.7) ** 2);
    const score = (plain + 0.5 * alike(2 * lag) + 0.25 * alike(4 * lag)) * usual;
    if (score > best.score) best = { lag, score, plain };
  }
  // Finer than one reading: where four beats fit best.
  let fine = best.lag * 4;
  for (let lag = best.lag * 4 - 3; lag <= best.lag * 4 + 3; lag++)
    if (alike(lag) > alike(fine)) fine = lag;
  const period = fine / 4;
  let offset = 0;
  let most = -Infinity;
  for (let shift = 0; shift < period; shift++) {
    let sum = 0;
    for (let at = shift; at < o.length; at += period) sum += o[Math.floor(at)]!;
    if (sum > most) [most, offset] = [sum, shift];
  }
  return {
    bpm: (60 * rate) / period,
    offset: offset / rate,
    sure: Math.max(0, Math.min(1, best.plain / Math.max(1e-12, self))),
  };
}

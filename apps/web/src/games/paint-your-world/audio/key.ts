/** Finds the key of somebody's own song, so that the hands play along with it and not against it. */

const LOW = 48;
const NOTES = 36;

/** How strong each of the twelve tones is, C first. */
export function tones(samples: Float32Array, rate: number, windows = 28): Float64Array {
  const out = new Float64Array(12);
  // Fewer samples are enough for these notes.
  const skip = Math.max(1, Math.floor(rate / 5500));
  const slow = rate / skip;
  const size = Math.min(2048, Math.floor(samples.length / skip));
  const span = Math.min(samples.length, rate * 90);
  const room = Math.max(0, span - size * skip);
  const part = new Float32Array(size);
  for (let w = 0; w < windows; w++) {
    const from = Math.floor((room * (w + 0.5)) / windows);
    let power = 1e-9;
    for (let i = 0; i < size; i++) {
      let sum = 0;
      for (let j = 0; j < skip; j++) sum += samples[from + i * skip + j] ?? 0;
      part[i] = (sum / skip) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
      power += part[i]! ** 2;
    }
    for (let n = 0; n < NOTES; n++) {
      const hz = 440 * 2 ** ((LOW + n - 69) / 12);
      const k = 2 * Math.cos((2 * Math.PI * hz) / slow);
      let [a, b] = [0, 0];
      for (let i = 0; i < size; i++) {
        const c = part[i]! + k * a - b;
        b = a;
        a = c;
      }
      const strength = Math.max(0, a * a + b * b - k * a * b) / (power * size);
      out[(LOW + n) % 12]! += Math.sqrt(strength);
    }
  }
  return out;
}

const mohanam = [0, 2, 4, 7, 9];
/**
 * Semitones (-6..5) from D to the tonic of the five-tone major scale that fits the song best. A
 * minor song fits the scale of its major neighbour, which has the same tones.
 */
export function shiftFor(samples: Float32Array, rate: number): number {
  const heard = tones(samples, rate);
  let best = { root: 2, score: -Infinity };
  for (let root = 0; root < 12; root++) {
    let score = 0.25 * (heard[root]! + heard[(root + 7) % 12]!);
    for (const s of mohanam) score += heard[(root + s) % 12]!;
    // The fourth and the major seventh belong to the key as well, the others don't.
    score += 0.4 * (heard[(root + 5) % 12]! + heard[(root + 11) % 12]!);
    if (score > best.score) best = { root, score };
  }
  const up = (best.root - 2 + 12) % 12;
  return up > 5 ? up - 12 : up;
}

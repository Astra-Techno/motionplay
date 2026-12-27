/**
 * The twin's face plays by itself: the camera follows neither smiles nor blinks. It blinks now and
 * then, smiles, and beams with happy shut eyes when the dance gets lively. Pure.
 */
export type Eyes = 'open' | 'half' | 'happy' | 'shut';
export type Mouth = 'smile' | 'grin' | 'laugh' | 'oh';
/** Column and row of each picture on the sheet (art/face.png). */
export const eyes: Readonly<Record<Eyes, readonly [number, number]>> = {
  open: [0, 0],
  half: [1, 0],
  happy: [2, 0],
  shut: [3, 0],
};
export const mouths: Readonly<Record<Mouth, readonly [number, number]>> = {
  smile: [0, 1],
  laugh: [1, 1],
  grin: [2, 1],
  oh: [3, 1],
};
export interface FaceNow {
  readonly eyes: Eyes;
  readonly mouth: Mouth;
  /** How far the eyebrows go up, 0 to 1. */
  readonly brows: number;
}

/** Seconds from one blink to the next; not always the same, and never two at once. */
const blinks = [2.7, 3.9, 1.8, 4.4, 3.1, 0.35, 4.8];
/** A blink closes and opens again in this time. */
const blinkTime = 0.17;
/** Seconds of happy shut eyes, and the least time between two of them. */
const [happyTime, happyGap] = [0.9, 3.5];

export class Expression {
  private wait = blinks[0]!;
  private count = 0;
  private happy = 0;
  private sinceHappy = 0;
  private brows = 0;
  private mouth: Mouth = 'smile';
  private held = 0;
  private lips: Mouth = 'smile';
  private spoken = 1;

  /** `talk`: how far the mouth is open while the twin speaks, 0 to 1. */
  advance(dt: number, joy: number, talk?: number): FaceNow {
    this.wait -= dt;
    this.sinceHappy += dt;
    this.happy = Math.max(0, this.happy - dt);
    if (this.happy === 0 && joy > 0.6 && this.sinceHappy > happyGap) {
      this.happy = happyTime;
      this.sinceHappy = 0;
    }
    if (this.wait < -blinkTime) this.wait = blinks[++this.count % blinks.length]!;
    const into = -this.wait / blinkTime;
    const eyes: Eyes =
      this.happy > 0 ? 'happy' : into <= 0 ? 'open' : into < 0.28 || into > 0.72 ? 'half' : 'shut';
    // A mouth stays for a moment, or it would chatter.
    this.held += dt;
    const next: Mouth = this.happy > 0 || joy > 0.55 ? 'laugh' : joy > 0.22 ? 'grin' : 'smile';
    if (next !== this.mouth && (this.held > 0.45 || this.happy === happyTime)) {
      this.mouth = next;
      this.held = 0;
    }
    const lively = Math.max(Math.min(1, joy * 1.3), talk === undefined ? 0 : 0.35 + talk * 0.4);
    this.brows += (lively - this.brows) * (1 - Math.exp(-dt * 6));
    return { eyes, mouth: this.talking(dt, talk) ?? this.mouth, brows: this.brows };
  }

  /** Speaking opens and closes the mouth by its loudness, a little slower than the sound. */
  private talking(dt: number, talk: number | undefined): Mouth | null {
    if (talk === undefined) {
      this.spoken = 1;
      return null;
    }
    this.spoken += dt;
    const next: Mouth = talk > 0.62 ? 'laugh' : talk > 0.3 ? 'oh' : talk > 0.12 ? 'grin' : 'smile';
    if (next !== this.lips && this.spoken >= 0.07) {
      this.lips = next;
      this.spoken = 0;
    }
    return this.lips;
  }
}

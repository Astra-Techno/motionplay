/** Paints by itself while nobody does: long, calm figures that show what hands could do. Pure. */
import type { BackgroundId, StrokeStyle } from './types';

type Curve = (u: number) => readonly [x: number, y: number];
interface Piece {
  readonly style: Omit<StrokeStyle, 'seed' | 'hand' | 'effects' | 'erase'>;
  readonly curve: Curve;
  readonly seconds: number;
}
interface Scene {
  readonly background: BackgroundId;
  readonly pieces: readonly Piece[];
}
const T = Math.PI * 2;
/** Everything in shares of the screen, to the right of the title. */
const scenes: readonly Scene[] = [
  {
    background: 'black',
    pieces: [
      {
        style: { brush: 'gold', palette: 'gold', width: 0.62, symmetry: 'mandala' },
        curve: (u) => {
          const a = u * T * 0.125 + 0.05;
          const r = 0.16 + 0.16 * Math.sin(u * T * 1.5);
          return [Math.cos(a) * r, Math.sin(a) * r];
        },
        seconds: 5,
      },
      {
        style: { brush: 'neon', palette: 'festival', width: 0.8, symmetry: 'mandala' },
        curve: (u) => {
          const a = Math.sin(u * T) * 0.36;
          const r = 0.24 + 0.17 * u + 0.05 * Math.sin(u * T * 3);
          return [Math.cos(a) * r, Math.sin(a) * r];
        },
        seconds: 6,
      },
      {
        style: { brush: 'flower', palette: 'pastel', width: 0.62, symmetry: 'eight' },
        curve: (u) => {
          const a = u * T * 0.125;
          return [Math.cos(a) * 0.47, Math.sin(a) * 0.47];
        },
        seconds: 4,
      },
    ],
  },
  {
    background: 'space',
    pieces: [
      {
        style: { brush: 'galaxy', palette: 'galaxy', width: 1.25, symmetry: 'none' },
        curve: (u) => [
          Math.cos(u * T * 1.35) * (0.1 + 0.36 * u) * 1.2,
          Math.sin(u * T * 1.35) * (0.1 + 0.36 * u) * 0.8,
        ],
        seconds: 8,
      },
      {
        style: { brush: 'neon', palette: 'ocean', width: 0.7, symmetry: 'none' },
        curve: (u) => [Math.cos(u * T) * 0.56, Math.sin(u * T) * 0.2 + u * 0.03],
        seconds: 5,
      },
    ],
  },
  {
    background: 'blue',
    pieces: [
      {
        style: { brush: 'rainbow', palette: 'rainbow', width: 1.15, symmetry: 'none' },
        curve: (u) => [-0.6 + 1.2 * u, 0.24 * Math.sin(u * T * 1.25) - 0.02],
        seconds: 6,
      },
      {
        style: { brush: 'flower', palette: 'sunset', width: 1.05, symmetry: 'none' },
        curve: (u) => [-0.55 + 1.1 * u, -0.3 + 0.1 * Math.sin(u * T * 1.6)],
        seconds: 6,
      },
      {
        style: { brush: 'neon', palette: 'sunset', width: 0.9, symmetry: 'none' },
        curve: (u) => [
          0.5 * Math.sin(u * T) * (1 - 0.25 * u),
          0.3 * Math.sin(u * T * 2) * 0.8 + 0.1,
        ],
        seconds: 6,
      },
    ],
  },
];
const PAUSE = 0.8;
const LINGER = 4.5;

export interface DemoStep {
  readonly clear: boolean;
  readonly background: BackgroundId;
  readonly style: StrokeStyle | null;
  readonly point: { readonly x: number; readonly y: number } | null;
}

export class Demo {
  private scene = 0;
  private piece = 0;
  private at = -0.4;
  private begun = false;
  private seed = 1;
  constructor(private readonly random: () => number) {}

  /** Its pattern lies around the middle of the canvas. */
  get round(): boolean {
    return scenes[this.scene]!.pieces[0]!.style.symmetry !== 'none';
  }

  frame(dt: number, extent: { readonly x: number; readonly y: number }): DemoStep {
    const scene = scenes[this.scene]!;
    const nothing = { background: scene.background, style: null, point: null };
    if (!this.begun) {
      this.begun = true;
      this.seed = Math.floor(this.random() * 9000);
      return { ...nothing, clear: true };
    }
    this.at += dt;
    const piece = scene.pieces[this.piece];
    if (!piece) {
      if (this.at < LINGER) return { ...nothing, clear: false };
      this.scene = (this.scene + 1) % scenes.length;
      this.piece = 0;
      this.at = -0.4;
      this.begun = false;
      return { ...nothing, clear: false };
    }
    if (this.at < 0) return { ...nothing, clear: false };
    if (this.at > piece.seconds) {
      this.piece++;
      this.at = this.piece < scene.pieces.length ? -PAUSE : 0;
      return { ...nothing, clear: false };
    }
    const u = this.at / piece.seconds;
    const eased = u * u * (3 - 2 * u) * 0.5 + u * 0.5;
    const [x, y] = piece.curve(eased);
    // Round patterns stay in the middle, the others leave room for the title.
    const wide = extent.x > extent.y;
    const middle = piece.style.symmetry === 'none' && wide ? extent.x * 0.3 : 0;
    const k = Math.min(extent.x, extent.y) * 2;
    return {
      clear: false,
      background: scene.background,
      style: {
        ...piece.style,
        hand: 'pointer',
        effects: true,
        erase: false,
        seed: this.seed + this.piece * 13,
      },
      point: { x: x * k + middle, y: y * k },
    };
  }
}

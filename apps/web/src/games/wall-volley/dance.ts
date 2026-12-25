/**
 * The dance after a round: ten seconds in which the character faces the room and copies the
 * player, who fills a bar by moving. It counts for fun, not for the score. Pure.
 */
import type { BodySkeleton, BodyState } from '@mp/game-kit';

export const danceSeconds = 10;
/** Hands, feet and head: metres a second, together, that fill the bar at full speed. */
const lively = 5.5;
/** The bar is full after this many seconds of lively dancing. */
const fullAfter = 5.5;
/** Faster than this is the camera losing a joint, not a dancer. */
const fastest = 9;
const joints = [
  'leftWrist',
  'rightWrist',
  'leftAnkle',
  'rightAnkle',
  'leftElbow',
  'rightElbow',
] as const;

export type DanceMark = 'nice' | 'wow' | 'star';
const marks: readonly { readonly at: number; readonly mark: DanceMark }[] = [
  { at: 0.34, mark: 'nice' },
  { at: 0.67, mark: 'wow' },
  { at: 1, mark: 'star' },
];

type Spot = { x: number; y: number };

export class Dance {
  private leftMs = danceSeconds * 1000;
  private last: Partial<Record<(typeof joints)[number] | 'hips', Spot>> = {};
  private reached = 0;
  /** How full the bar is, 0 to 1. */
  power = 0;
  /** How much the player moves right now, 0 to 1. */
  energy = 0;

  constructor(private readonly hooks: { mark(mark: DanceMark): void }) {}

  get secondsLeft(): number {
    return Math.max(0, Math.ceil(this.leftMs / 1000));
  }
  get done(): boolean {
    return this.leftMs <= 0;
  }
  skip(): void {
    this.leftMs = 0;
  }

  advance(ms: number, player: BodyState): void {
    if (this.done) return;
    this.leftMs -= ms;
    const seconds = ms / 1000;
    if (seconds <= 0) return;
    const speed = this.speed(player, seconds);
    const now = Math.min(1, speed / lively);
    this.energy += (now - this.energy) * (1 - Math.exp(-seconds * 5));
    this.power = Math.min(1, this.power + (this.energy * seconds) / fullAfter);
    while (this.reached < marks.length && this.power >= marks[this.reached]!.at - 1e-6)
      this.hooks.mark(marks[this.reached++]!.mark);
  }

  /** All the joints' speeds together, metres a second. */
  private speed(player: BodyState, seconds: number): number {
    const spots = spotsOf(player);
    let sum = 0;
    for (const key of [...joints, 'hips'] as const) {
      const at = spots[key],
        before = this.last[key];
      if (at && before) {
        const v = Math.hypot(at.x - before.x, at.y - before.y) / seconds;
        if (v < fastest) sum += v;
      }
    }
    this.last = spots;
    return sum;
  }
}

function spotsOf(p: BodyState): Partial<Record<(typeof joints)[number] | 'hips', Spot>> {
  const out: Partial<Record<(typeof joints)[number] | 'hips', Spot>> = {};
  const from = p.skeleton?.joints;
  // Without 3D points: picture units, about 330 to a metre at the size the kit draws a player.
  const scale = from ? 1 : 1 / 330;
  for (const key of joints) {
    const j = from?.[key] ?? p.joints?.[key];
    if (j?.visible) out[key] = { x: j.x * scale, y: j.y * scale };
  }
  // Going up and down or from side to side moves the whole body.
  out.hips = { x: p.sideways * 0.5, y: (p.rise - p.drop) * 0.5 };
  return out;
}

const other: Readonly<Record<string, string>> = { left: 'right', right: 'left' };
const swapSide = (name: string) => name.replace(/^(left|right)/, (s) => other[s]!);

/**
 * The player as in a mirror: for a character that faces them. Their right hand moves the hand on
 * the same side of the screen.
 */
export function mirrored(p: BodyState): BodyState {
  const s = p.skeleton;
  const skeleton: BodySkeleton | null = s
    ? {
        joints: Object.fromEntries(
          Object.entries(s.joints).map(([name, j]) => [swapSide(name), { ...j, x: -j.x }]),
        ) as unknown as BodySkeleton['joints'],
        face: s.face && { ...s.face, x: -s.face.x },
      }
    : null;
  const flat = p.joints
    ? (Object.fromEntries(
        Object.entries(p.joints).map(([name, j]) => [swapSide(name), { ...j, x: 1280 - j.x }]),
      ) as unknown as NonNullable<BodyState['joints']>)
    : null;
  return { ...p, joints: flat, skeleton };
}

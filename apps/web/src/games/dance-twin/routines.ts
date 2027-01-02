/**
 * Three short dances to join in with: the twin shows every move and counts it, and a move counts as
 * joined when the guest's arms come close to it for a moment. The side does not matter, and the legs
 * never do, so a dance can be joined from a chair. Pure: the beat and the poses come from outside.
 */
import type { BodySkeleton, PlayLevel, PlayStyle } from '@mp/game-kit';
import { mirrored } from './guest';
import { mirror, poseOf, steps, type Step } from './twin/steps';

export const moves = {
  groove: { step: steps.groove, en: 'Roll your arms', ta: 'கையை சுத்துங்க' },
  star: { step: steps.star, en: 'Be a star', ta: 'நட்சத்திரம் மாதிரி நில்லுங்க' },
  sass: { step: steps.sass, en: 'Hands on your hips', ta: 'இடுப்பில் கை வைங்க' },
  disco: { step: steps.disco, en: 'Point up high', ta: 'ஒரு கையை மேலே காட்டுங்க' },
  kick: { step: steps.kick, en: 'Knee up', ta: 'முட்டியை தூக்குங்க' },
} as const satisfies Record<string, { step: Step; en: string; ta: string }>;
export type MoveId = keyof typeof moves;
/** A move, or the same one to the other side. */
type Part = MoveId | `-${MoveId}`;

export const dances = {
  sunshine: {
    en: 'Sunshine Roll',
    ta: 'சன்ஷைன் ரோல்',
    parts: ['groove', '-groove', 'star', 'sass'],
  },
  corner: {
    en: 'Disco Corner',
    ta: 'டிஸ்கோ கார்னர்',
    parts: ['disco', '-disco', 'sass', 'star'],
  },
  knees: {
    en: 'Knee Party',
    ta: 'முட்டி பார்ட்டி',
    parts: ['kick', '-kick', 'groove', 'disco'],
  },
} as const satisfies Record<string, { en: string; ta: string; parts: readonly Part[] }>;
export type DanceId = keyof typeof dances;
/** `free`: the twin copies the guest, as always. */
export type Way = 'free' | DanceId;
export const ways: readonly Way[] = ['free', ...(Object.keys(dances) as DanceId[])];

export interface Slot {
  readonly move: MoveId;
  readonly pose: BodySkeleton;
  /** In beats from the start of the round. */
  readonly from: number;
  readonly beats: number;
}
/** Beats before the first move, and how many are left for the last pose. */
const lead = 8;
const coda = 6;

export type DanceLevel = Exclude<PlayLevel, 'adaptive'>;
/** What the shared level means here. A calmer pace is the easy one. */
export const levelOf = ({ level, slower }: Pick<PlayStyle, 'level' | 'slower'>): DanceLevel =>
  slower || level === 'easy' ? 'easy' : level === 'advanced' ? 'advanced' : 'normal';
/** Beats of a move the first time round, and afterwards. */
const pace = { easy: [8, 8], normal: [8, 4], advanced: [4, 4] } as const;
/** How far the arms may be from the move's, in trunk lengths, and how many moves light the arches. */
const loose = { easy: 0.62, normal: 0.52, advanced: 0.44 } as const;
const share = { easy: [0.25, 0.45, 0.65], normal: [0.3, 0.55, 0.8], advanced: [0.35, 0.65, 0.9] };

/** The moves of a whole round that lasts this many beats. */
export function planOf(dance: DanceId, level: DanceLevel, beats: number): Slot[] {
  const out: Slot[] = [];
  const { parts } = dances[dance];
  let from = lead;
  for (let i = 0; ; i++) {
    const length = pace[level][i < parts.length ? 0 : 1];
    if (from + length > beats - coda) return out;
    const part: Part = parts[i % parts.length]!;
    const move = part.replace('-', '') as MoveId;
    // Every second time round goes to the other side.
    const other = part.startsWith('-') !== (Math.floor(i / parts.length) % 2 === 1);
    const { step } = moves[move];
    out.push({ move, pose: poseOf(other ? mirror(step) : step), from, beats: length });
    from += length;
  }
}

const sides = ['left', 'right'] as const;
/** Elbows and wrists from their shoulders, as the camera's picture shows them, in trunk lengths. */
function arms({ joints: j }: BodySkeleton): [number, number][] | null {
  const mid = (a: 'Shoulder' | 'Hip', axis: 'x' | 'y') =>
    (j[`left${a}`][axis] + j[`right${a}`][axis]) / 2;
  const trunk = Math.hypot(
    mid('Shoulder', 'x') - mid('Hip', 'x'),
    mid('Shoulder', 'y') - mid('Hip', 'y'),
  );
  const out: [number, number][] = [];
  for (const side of sides)
    for (const part of ['Elbow', 'Wrist'] as const) {
      const [from, to] = [j[`${side}Shoulder`], j[`${side}${part}`]];
      if (!from.visible || !to.visible) return null;
      out.push([(to.x - from.x) / (trunk || 1), (to.y - from.y) / (trunk || 1)]);
    }
  return out;
}
/** How far apart two poses' arms are, in trunk lengths; the better one of the two sides. */
export function apart(shown: BodySkeleton, seen: BodySkeleton): number {
  const a = arms(shown);
  const off = (b: [number, number][] | null) =>
    a && b
      ? Math.max(...a.map(([x, y], i) => Math.hypot(x - b[i]![0], y - b[i]![1])))
      : Number.POSITIVE_INFINITY;
  return Math.min(off(arms(seen)), off(arms(mirrored(seen))));
}

const hanging = poseOf(steps.stand);
/** The arms do the move, and do not just hang: hands on the hips are not far from that. */
/** With "bigger targets" or "more time" the arms may be this much farther away. */
const ROOMY = 1.25;
export const joins = (
  shown: BodySkeleton,
  seen: BodySkeleton,
  level: DanceLevel,
  roomy = false,
): boolean => {
  const off = apart(shown, seen);
  return off < loose[level] * (roomy ? ROOMY : 1) && off < 0.7 * apart(hanging, seen);
};

/** Close for this long (s) is joining in; passing through a pose is not. */
const heldFor = 0.25;
/** The camera and the guest are a little late: a move still counts for these beats after its end. */
const late = 1.5;

export interface RoutineNow {
  /** What the twin shows; null before the first move and after the last one. */
  readonly slot: Slot | null;
  /** The next move, while this one lasts. */
  readonly next: Slot | null;
  /** 1, 2, 3, 4 on the beats of the move; before the first one the last four beats count in. */
  readonly count: number;
  /** A move was joined just now. */
  readonly joined: boolean;
  /** An arch was lit just now: 1 to 3. */
  readonly lit: number;
  /** A move went by without the guest. */
  readonly missed: boolean;
}

export class Routine {
  readonly plan: readonly Slot[];
  /** For every move: joined, or how long the guest was close to it. */
  private readonly close: number[];
  private readonly told = new Set<number>();
  /** Beats since the start; goes with the music's own. */
  private at = 0;
  private music: number | null = null;
  private stars = 0;

  constructor(
    dance: DanceId,
    readonly level: DanceLevel,
    beats: number,
    private readonly roomy = false,
  ) {
    this.plan = planOf(dance, level, beats);
    this.close = this.plan.map(() => 0);
  }

  get joined(): number {
    return this.close.filter((s) => s >= heldFor).length;
  }
  /** For the marks on the screen. */
  get marks(): ('joined' | 'missed' | '')[] {
    return this.plan.map((s, i) =>
      this.close[i]! >= heldFor ? 'joined' : this.at > s.from + s.beats + late ? 'missed' : '',
    );
  }

  /** `beat` is the music's; after a pause the dance goes on in step with it. `seen`: as in a mirror. */
  advance(dt: number, beat: number, seen: BodySkeleton | null): RoutineNow {
    const step = this.music === null ? beat - Math.floor(beat) : beat - this.music;
    this.music = beat;
    this.at += step < 0 || step > 1 ? step - Math.floor(step) : step;
    const { at, plan } = this;
    let joined = false;
    let missed = false;
    plan.forEach((s, i) => {
      if (at < s.from + 0.5) return;
      if (at > s.from + s.beats + late) {
        if (this.told.has(i)) return;
        this.told.add(i);
        missed ||= this.close[i]! < heldFor;
        return;
      }
      if (this.close[i]! >= heldFor || !seen || !joins(s.pose, seen, this.level, this.roomy))
        return;
      joined ||= this.hold(i, dt);
    });
    const now = plan.findIndex((s) => at >= s.from && at < s.from + s.beats);
    const first = plan[0];
    return {
      slot: plan[now] ?? null,
      next: now >= 0 ? (plan[now + 1] ?? null) : first && at < first.from ? first : null,
      count: now >= 0 ? (Math.floor(at - plan[now]!.from) % 4) + 1 : this.countIn(),
      joined,
      missed,
      lit: joined ? this.light() : 0,
    };
  }

  /** Playing with the keys: the right step counts at once. */
  press(move: MoveId): { joined: boolean; lit: number } {
    const i = this.plan.findIndex(
      (s, k) =>
        s.move === move &&
        this.close[k]! < heldFor &&
        this.at >= s.from &&
        this.at <= s.from + s.beats + late,
    );
    if (i < 0) return { joined: false, lit: 0 };
    this.hold(i, heldFor);
    return { joined: true, lit: this.light() };
  }

  private countIn(): number {
    const left = (this.plan[0]?.from ?? 0) - this.at;
    return left > 0 && left <= 4 ? 5 - Math.ceil(left) : 0;
  }
  private hold(i: number, seconds: number): boolean {
    this.close[i]! += seconds;
    return this.close[i]! >= heldFor;
  }
  private light(): number {
    const now = share[this.level].filter((s) => this.joined >= s * this.plan.length).length;
    if (now <= this.stars) return 0;
    return (this.stars = now);
  }
}

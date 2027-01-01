/**
 * Small goals for a run, three at a time, and lights for the rush that come with the metres of all
 * runs. Everything that was there without them stays free. Pure: storage comes in from outside.
 */
import type { Run } from './run';

export type MissionStat = 'coins' | 'walls' | 'metres' | 'rushes';
export interface Mission {
  readonly id: string;
  readonly stat: MissionStat;
  /** Reached in one run. */
  readonly goal: number;
}
/** In this order; done ones make room for the next. Never one that asks for a jump or a squat. */
export const missions: readonly Mission[] = [
  { id: 'coins20', stat: 'coins', goal: 20 },
  { id: 'metres200', stat: 'metres', goal: 200 },
  { id: 'walls3', stat: 'walls', goal: 3 },
  { id: 'rush1', stat: 'rushes', goal: 1 },
  { id: 'metres400', stat: 'metres', goal: 400 },
  { id: 'coins60', stat: 'coins', goal: 60 },
  { id: 'walls6', stat: 'walls', goal: 6 },
  { id: 'rush2', stat: 'rushes', goal: 2 },
  { id: 'metres800', stat: 'metres', goal: 800 },
  { id: 'walls10', stat: 'walls', goal: 10 },
  { id: 'coins120', stat: 'coins', goal: 120 },
  { id: 'rush4', stat: 'rushes', goal: 4 },
  { id: 'metres1500', stat: 'metres', goal: 1500 },
  { id: 'coins200', stat: 'coins', goal: 200 },
  { id: 'walls20', stat: 'walls', goal: 20 },
];
export type Done = Readonly<Record<MissionStat, number>>;
export const doneIn = (r: Pick<Run, 'coins' | 'bestWalls' | 'distance' | 'rushes'>): Done => ({
  coins: r.coins,
  walls: r.bestWalls,
  metres: Math.floor(r.distance),
  rushes: r.rushes,
});

export const atOnce = 3;
export const open = (done: readonly string[]): readonly Mission[] =>
  missions.filter((m) => !done.includes(m.id)).slice(0, atOnce);
/** Those of the open ones that this run has reached. */
export const reached = (done: readonly string[], now: Done): readonly Mission[] =>
  open(done).filter((m) => now[m.stat] >= m.goal);

/** The light around the runner during a rush. The first one is the one there always was. */
export const lights = [
  { id: 'sky', from: 0, hex: '#e4fdff' },
  { id: 'rose', from: 2_000, hex: '#ff8fc7' },
  { id: 'leaf', from: 5_000, hex: '#9dff8a' },
  { id: 'flame', from: 10_000, hex: '#ff9a3d' },
  { id: 'violet', from: 20_000, hex: '#b79bff' },
  // Extras of an achievement (goals.ts): metres never bring them.
  { id: 'pearl', from: Infinity, hex: '#ffe9f6', after: 'smooth' },
  { id: 'mango', from: Infinity, hex: '#ffc21f', after: 'collector' },
] as const;
export type LightId = (typeof lights)[number]['id'];
export const lightsFor = (metres: number): readonly (typeof lights)[number][] =>
  lights.filter((l) => metres >= l.from);
/** With the extras that this player has earned. */
export const lightsOpen = (
  metres: number,
  earned: (extra: { readonly after: string }) => boolean,
): readonly (typeof lights)[number][] =>
  lights.filter((l) => metres >= l.from || ('after' in l && earned(l)));

export const progressKey = 'skybound.progress.v1';
export interface Progress {
  /** Metres of all runs on this device. */
  readonly metres: number;
  /** Ids of the missions that are done. */
  readonly done: readonly string[];
  readonly light: LightId;
}
export const noProgress: Progress = Object.freeze({ metres: 0, done: [], light: 'sky' });
type Store = Pick<Storage, 'getItem' | 'setItem'> | null;
export function loadProgress(store: Store): Progress {
  try {
    const raw = JSON.parse(store?.getItem(progressKey) ?? 'null') as Partial<Progress> | null;
    const metres = Number.isFinite(raw?.metres) ? Math.max(0, Math.floor(raw!.metres!)) : 0;
    const done = Array.isArray(raw?.done) ? raw.done : [];
    return {
      metres,
      done: missions.filter((m) => done.includes(m.id)).map((m) => m.id),
      light: lightsOpen(metres, () => true).find((l) => l.id === raw?.light)?.id ?? 'sky',
    };
  } catch {
    return noProgress;
  }
}
export function saveProgress(store: Store, progress: Progress): void {
  try {
    store?.setItem(progressKey, JSON.stringify(progress));
  } catch {
    /* Without storage it lasts for this visit. */
  }
}
/** A finished run: its metres, its missions, and the light that came with them (null: none). */
export function withRun(p: Progress, now: Done) {
  const fresh = reached(p.done, now);
  const metres = p.metres + now.metres;
  const light =
    lightsFor(metres).length > lightsFor(p.metres).length ? lightsFor(metres).at(-1)! : null;
  const progress: Progress = { ...p, metres, done: [...p.done, ...fresh.map((m) => m.id)] };
  return { progress, fresh, light };
}

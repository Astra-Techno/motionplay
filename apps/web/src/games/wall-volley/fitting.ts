/**
 * Learns how far this player's moves go while they play, so nobody has to be measured first. A move
 * that was never done counts early: a small child's arms are short. Doing it once sets the limit to
 * a comfortable part of what was reached, never harder than the usual one. Pure.
 */
import { amount, fitted, least, type CheckStep } from './bodyCheck';
import { usualFit, type Fit, type Measures } from './poses';
import type { Shot } from './rally';

export const easyFit: Fit = Object.freeze({ setAbove: 0.2, bumpApart: 0.7, digDrop: 0.18 });
/** Hands this far apart are just hanging arms. */
const widestBump = 0.75;
/** The pose of the last moments counts. */
const windowMs = 800;

const stepOf: Partial<Record<Shot, CheckStep>> = { set: 'up', bump: 'together', dig: 'squat' };
const limitOf = { set: 'setAbove', bump: 'bumpApart', dig: 'digDrop' } as const;
type Posed = keyof typeof limitOf;
const isPosed = (shot: string): shot is Posed => shot in limitOf;

const noHarder = (f: Fit): Fit => ({
  setAbove: Math.min(usualFit.setAbove, f.setAbove),
  bumpApart: Math.min(widestBump, Math.max(usualFit.bumpApart, f.bumpApart)),
  digDrop: Math.min(usualFit.digDrop, f.digDrop),
});

export class Fitting {
  fit: Fit;
  private readonly open = new Set<Posed>();
  private readonly recent: { readonly t: number; readonly m: Measures }[] = [];
  private t = 0;

  /** `start`: what is known about the player, for the moves they have done. */
  constructor(start: Fit | null, known: Iterable<string>) {
    this.fit = start ?? easyFit;
    const done = new Set(start ? known : []);
    for (const shot of ['set', 'bump', 'dig'] as const) if (!done.has(shot)) this.reopen(shot);
  }

  /** The move does not work (someone else may be playing): it counts early again. */
  reopen(shot: Shot): void {
    if (!isPosed(shot)) return;
    this.open.add(shot);
    this.fit = { ...this.fit, [limitOf[shot]]: easyFit[limitOf[shot]] };
  }

  /** Every frame. */
  read(ms: number, m: Measures): void {
    this.t += ms;
    if (!this.open.size) return;
    this.recent.push({ t: this.t, m });
    while (this.recent[0]!.t < this.t - windowMs) this.recent.shift();
  }

  /** The player played a ball with this shot. */
  played(shot: Shot): void {
    const step = stepOf[shot];
    if (!step || !isPosed(shot) || !this.open.has(shot)) return;
    const held = this.recent
      .map(({ m }) => amount(step, m))
      .filter((v): v is number => v !== null && v >= least[step])
      .sort((a, b) => a - b);
    if (!held.length) return; // counted without being seen well (a quick squat): wait for the next
    this.open.delete(shot);
    this.fit = noHarder(fitted(step, held[Math.floor(held.length / 2)]!, this.fit));
  }
}

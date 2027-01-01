/**
 * Easier or harder questions, always within the chosen age: two right at once in a row ask for
 * harder ones; two that needed help, or one that Moti had to show, for easier ones. Pure.
 */
import type { PlayLevel } from '@mp/game-kit';
import type { Result } from './lesson';

export const fits = ['easy', 'normal', 'hard'] as const;
/** `normal`: any question of the age, as a round always was. */
export type Fit = (typeof fits)[number];

export class Follow {
  fit: Fit = 'normal';
  /** Right at once in a row; below zero, answers in a row that needed help. */
  private streak = 0;

  note({ tries, skipped }: Result): void {
    if (skipped) return; // says nothing about the child
    if (tries === 1) this.streak = Math.max(0, this.streak) + 1;
    else this.streak = Math.min(0, this.streak) - (tries > 2 ? 2 : 1);
    if (Math.abs(this.streak) < 2) return;
    const at = fits.indexOf(this.fit) + Math.sign(this.streak);
    this.fit = fits[Math.max(0, Math.min(fits.length - 1, at))]!;
    this.streak = 0;
  }
  forget(): void {
    this.fit = 'normal';
    this.streak = 0;
  }
}

/** What the shared level means here. Nobody chose: the questions follow the child. */
export const fitOf = (level: PlayLevel | null, follow: Follow): Fit =>
  level === 'easy'
    ? 'easy'
    : level === 'advanced'
      ? 'hard'
      : level === 'normal'
        ? 'normal'
        : follow.fit;

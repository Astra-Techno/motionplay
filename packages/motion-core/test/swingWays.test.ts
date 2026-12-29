/**
 * Swings to every side, as the real pose model sees them (owner report 2026-12-29: only swings to
 * the left worked; the right side and the straight drive did not).
 */
import { describe, expect, it } from 'vitest';
import { SwingReader, type SwingStroke } from '../src';
import { batter, seeded, swings, type Key } from './fixtures/batter';
import { seenSwings, type SeenSwing } from './fixtures/seenSwings';

const strokeTo = { leg: 'pull', straight: 'drive', off: 'cut' } as const;

/** Every `skip`th picture; what the ball gets is the stroke 110 ms after the swing was seen. */
function read(s: SeenSwing, skip = 1, first = 0) {
  const reader = new SwingReader();
  reader.choose(s.side);
  let seenAt: number | null = null;
  let stroke: SwingStroke | null = null;
  s.frames.forEach(({ ms, seen }, i) => {
    if (i % skip !== first) return;
    const swing = reader.update(seen, ms + 5000);
    if (swing) seenAt ??= ms;
    if (seenAt !== null && ms - seenAt <= 110) stroke = reader.getState().swing!.hands;
  });
  return { seenAt, stroke };
}
const all = (to: SeenSwing['to']) => seenSwings.filter((s) => s.to === to);
const name = (s: SeenSwing) => `${s.swing} ${s.side} ${s.camera}`;

describe('swings to every side, as a real camera sees them', () => {
  it('has both hands and every way in the recording', () => {
    for (const to of ['leg', 'straight', 'off'] as const)
      for (const side of ['right', 'left'] as const)
        expect(all(to).filter((s) => s.side === side).length).toBeGreaterThanOrEqual(6);
  });

  for (const to of ['leg', 'straight', 'off'] as const)
    it(`sees the swings ${to === 'straight' ? 'straight' : `to the ${to} side`}`, () => {
      for (const skip of [1, 2]) {
        let seen = 0,
          right = 0;
        const missed: string[] = [];
        const wrong: string[] = [];
        const list = all(to);
        for (const s of list) {
          const { seenAt, stroke } = read(s, skip);
          if (seenAt === null) missed.push(name(s));
          else {
            seen++;
            if (stroke === strokeTo[to]) right++;
            else wrong.push(`${name(s)}: ${stroke}`);
          }
        }
        expect(seen / list.length, `not seen: ${missed.join(', ')}`).toBeGreaterThanOrEqual(0.85);
        expect(right / seen, `wrong way: ${wrong.join(', ')}`).toBeGreaterThanOrEqual(0.7);
      }
    });

  it('sends plain swings left, right and straight the right way, for both hands', () => {
    for (const s of seenSwings.filter((q) =>
      /^(sideLeg|sideCut|faceLeft|faceRight)$/.test(q.swing),
    ))
      expect(read(s).stroke, name(s)).toBeOneOf([strokeTo[s.to as 'leg' | 'off'], null]);
    for (const s of seenSwings.filter((q) => /^(sideStraight|faceStraight)$/.test(q.swing)))
      expect(read(s).stroke, name(s)).toBeOneOf(['drive', null]);
  });

  it('does not take lifting or tapping the bat, or turning side-on, for a swing', () => {
    for (const s of all('none')) expect(read(s).seenAt, name(s)).toBeNull();
  });

  it('does not take the way back to the stance for a second swing', () => {
    for (const [what, keys] of Object.entries(swings))
      for (const back of [350, 600]) {
        const [end, stance] = [keys.at(-1)!, keys[0]!];
        const path: Key[] = [
          ...keys,
          [end[0] + 350, end[1], end[2], end[3]],
          [end[0] + 350 + back, stance[1], stance[2], stance[3]],
        ];
        let count = 0;
        for (let seed = 1; seed <= 10; seed++) {
          const reader = new SwingReader();
          const rnd = seeded(seed * 77);
          for (let ms = -1500; ms < 3000; ms += 47)
            if (
              reader.update(batter(path, Math.max(0, ms), ms + 5000, { noise: 1 }, rnd), ms + 5000)
            )
              count++;
        }
        expect(count, `${what}, back in ${back} ms`).toBeLessThanOrEqual(11);
      }
  });
});

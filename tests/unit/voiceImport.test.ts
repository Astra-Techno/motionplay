/** From one phone recording to one file per line: finding the lines, and changing their words. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CannotReword, reword } from '../../scripts/voice/reword';
import { MOST_IN_A_SET, readList, setsOf } from '../../scripts/voice/sets';
import {
  cutInto,
  gainFor,
  misfit,
  oddOnes,
  speechIn,
  syllablesIn,
} from '../../scripts/voice/split';
import { motiLines as cricket } from '../../apps/web/src/games/cricket/moti';
import { lines as dance } from '../../apps/web/src/games/dance-twin/lines';
import { lines as skybound } from '../../apps/web/src/games/skybound/lines';
import { lines as wallVolley } from '../../apps/web/src/games/wall-volley/lines';

const list = readList(readFileSync('docs/moti-voice-manifest.csv', 'utf8'));
const sets = setsOf(list);

describe('the sets', () => {
  it('have every line once, numbered through, in short sets of one game and language', () => {
    const all = sets.flatMap((s) => s.lines);
    expect(all.map((l) => l.number)).toEqual(all.map((_, i) => i + 1));
    expect(new Set(all.map((l) => l.file)).size).toBe(list.length);
    for (const s of sets) {
      expect(s.lines.length).toBeLessThanOrEqual(MOST_IN_A_SET);
      expect(new Set(s.lines.map((l) => l.game + l.language)).size).toBe(1);
    }
  });
  it('begin with the three short games in Tamil, as a round goes', () => {
    expect(sets.slice(0, 4).map((s) => `${s.game} ${s.language}`)).toEqual([
      'Six Ball Challenge Tamil',
      'Dance Twin Tamil',
      'Skybound Tamil',
      'Six Ball Challenge English',
    ]);
    expect(sets.slice(0, 3).map((s) => s.lines.map((l) => l.key))).toEqual([
      ['start', 'four', 'six', 'miss', 'lastBall', 'done'],
      ['hello', 'dance', 'move', 'nice', 'wow', 'star', 'done'],
      ['run', 'rush', 'far', 'veryFar', 'crash', 'best', 'again'],
    ]);
  });
});

const RATE = 8000;
/** A quiet room in which a voice (a hum) is heard for some seconds, then not, and so on. */
function recording(...parts: readonly (readonly [hum: number, quiet: number])[]): Float32Array {
  const out: number[] = [];
  let seed = 7;
  const room = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.004;
  const add = (seconds: number, level: number) => {
    for (let i = 0; i < seconds * RATE; i++) out.push(level * Math.sin(i * 0.19) + room());
  };
  add(1, 0);
  for (const [hum, quiet] of parts) {
    add(hum, 0.2);
    add(quiet, 0);
  }
  return new Float32Array(out);
}
const cut = (count: number, sound: Float32Array) => cutInto(count, speechIn(sound, RATE));

describe('cutting a recording into its lines', () => {
  it('finds them at the long pauses, not at the short ones inside a line', () => {
    const c = cut(3, recording([0.7, 0.5], [0.9, 2.4], [0.5, 2], [1, 0.4], [0.6, 1.5]));
    expect(c.ok).toBe(true);
    expect(c.pieces.map((p) => [p.from.toFixed(1), p.to.toFixed(1)])).toEqual([
      ['1.0', '3.1'],
      ['5.5', '6.0'],
      ['8.0', '10.0'],
    ]);
  });
  it('leaves out a tap on the phone', () => {
    expect(cut(2, recording([0.05, 1], [0.8, 2], [0.8, 1.2], [0.06, 0.5])).pieces).toHaveLength(2);
  });
  it('says no when a line is missing or one is too many, and when nobody speaks', () => {
    const two = recording([0.8, 2], [0.8, 2]);
    expect(cut(3, two)).toMatchObject({ ok: false, why: expect.stringContaining('2 lines') });
    const three = recording([0.8, 2], [0.8, 2], [0.8, 2]);
    expect(cut(2, three)).toMatchObject({ ok: false, why: expect.stringContaining('3 lines') });
    expect(cut(2, recording([0, 5])).ok).toBe(false);
    expect(cut(2, new Float32Array(0)).ok).toBe(false);
  });
  it('says no when the pauses do not tell the lines apart', () => {
    expect(cut(3, recording([0.8, 1], [0.8, 1.1], [0.8, 1], [0.8, 1])).ok).toBe(false);
    expect(cut(2, recording([0.8, 0.5], [0.8, 1])).ok).toBe(false);
  });
  it('knows about how long words take, and which set they come from', () => {
    expect(syllablesIn('வாங்க ஆடலாம்!')).toBe(5);
    expect(syllablesIn("Let's dance!")).toBe(2);
    const said = (texts: readonly string[]) => {
      let at = 0;
      return texts.map((t) => ({ from: at, to: (at += (syllablesIn(t) + 1.5) * 0.15) }));
    };
    const [one, two, three] = sets.map((s) => s.lines.map((l) => l.text));
    expect(oddOnes(one!, said(one!))).toEqual([]);
    expect(misfit(two!, said(two!))).toBeLessThan(0.01);
    expect(misfit(two!, said(three!))).toBeGreaterThan(0.3);
    expect(oddOnes(two!, said(three!)).length).toBeGreaterThan(0);
  });
  it('makes a quiet and a loud line equally loud', () => {
    const level = (gain: number) => {
      const s = recording([1, 0.5]).map((v) => v * gain);
      return gainFor(s, RATE) * gain;
    };
    expect(level(0.1)).toBeCloseTo(level(2), 1);
    expect(gainFor(new Float32Array(4000), RATE)).toBe(1);
  });
});

describe('words said in another way', () => {
  const source = (path: string) => readFileSync(`apps/web/src/games/${path}`, 'utf8');
  it('go into the one line they belong to', () => {
    const before = source('dance-twin/lines.ts');
    const after = reword(before, 'dance', dance.dance.ta, 'வாங்க, ஆட்டம் போடலாம்!');
    expect(after).toContain("dance: { en: \"Let's dance!\", ta: 'வாங்க, ஆட்டம் போடலாம்!'");
    expect(after.split('\n')).toHaveLength(before.split('\n').length);
    expect(reword(before, 'dance', dance.dance.en, "It's time!")).toContain(`en: "It's time!"`);
  });
  it('are divided for a cricket shout', () => {
    const file = source('cricket/moti.ts');
    const after = reword(file, 'miss', cricket.miss.ta, 'என்ன நண்பா, கொசு அடிக்கிறீங்களா?');
    expect(after).toContain("{ shout: 'என்ன நண்பா,', rest: 'கொசு அடிக்கிறீங்களா?' }");
    expect(() => reword(file, 'miss', cricket.miss.ta, 'கொசு')).toThrow(CannotReword);
  });
  it('can be changed in every line of these games', () => {
    for (const [path, lines] of [
      ['cricket/moti.ts', cricket],
      ['dance-twin/lines.ts', dance],
      ['skybound/lines.ts', skybound],
      ['wall-volley/lines.ts', wallVolley],
    ] as const)
      for (const [key, line] of Object.entries(lines))
        for (const l of ['en', 'ta'] as const) {
          const next = reword(source(path), key, line[l], 'ஆ, ஆ!');
          expect(next, `${path} ${key}`).toContain('ஆ');
        }
  });
  it('never change anything else, and are never code', () => {
    const file = source('skybound/lines.ts');
    expect(() => reword(file, 'run', 'not these words', 'x')).toThrow(CannotReword);
    expect(() => reword(file, 'nobody', skybound.run.ta, 'x')).toThrow(CannotReword);
    expect(() => reword(file, 'run', skybound.run.ta, '{name}')).toThrow(CannotReword);
    expect(reword(file, 'run', skybound.run.ta, "a', x: '$&")).toContain(`"a', x: '$&"`);
  });
});

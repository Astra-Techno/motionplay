// @vitest-environment jsdom
/** Moti around the games: when he speaks, what he never says twice, and when he keeps quiet. */
import { afterEach, describe, expect, it } from 'vitest';
import { companionLines } from '../../packages/game-kit/src/companion/lines';
import {
  MANNERS,
  MomentChooser,
  type CompanionMoment,
} from '../../packages/game-kit/src/companion/moments';
import {
  CHEER_AFTER_MS,
  LOST_AFTER_MS,
  REST_EVERY_MS,
  RoundMoments,
  type RoundRules,
  type Seen,
} from '../../packages/game-kit/src/companion/rounds';
import { createCompanion } from '../../packages/game-kit/src/companion/useCompanion';
import { LineDeck } from '../../packages/game-kit/src/voice/deck';
import {
  asFiller,
  fillsSilence,
  lastWordAt,
  speaks,
  spoken,
} from '../../packages/game-kit/src/voice/hush';
import { voiceSettings } from '../../packages/game-kit/src/voice/settings';
import { moodNow } from '../../apps/web/src/games/paint-your-world/moti/moti';

/** 0..1, the same numbers every time. */
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe('the cards', () => {
  it('say nothing twice until all others were said, and never twice in a row', () => {
    for (let seed = 1; seed < 40; seed++) {
      const deck = new LineDeck(seeded(seed));
      const all = ['a', 'b', 'c', 'd'] as const;
      const said = Array.from({ length: 40 }, () => deck.draw('set', all));
      for (let i = 0; i < 40; i += 4) expect(new Set(said.slice(i, i + 4)).size).toBe(4);
      for (let i = 1; i < 40; i++) expect(said[i]).not.toBe(said[i - 1]);
    }
  });
  it('a set of one line has only that, an empty one none', () => {
    const deck = new LineDeck(() => 0.999);
    expect([deck.draw('x', ['a']), deck.draw('x', ['a'])]).toEqual(['a', 'a']);
    expect(deck.draw('y', [])).toBeNull();
  });
});

describe('the lines', () => {
  it('have both languages, short, and belong to a moment', () => {
    const used = Object.values(MANNERS).flatMap((m) => m.lines);
    expect([...used].sort()).toEqual(Object.keys(companionLines).sort());
    for (const [key, line] of Object.entries(companionLines)) {
      expect(line.ta, key).toMatch(/[஀-௿]/);
      expect(line.en, key).not.toMatch(/[஀-௿]/);
      expect(line.en.length, key).toBeLessThan(90);
    }
  });
  it('a moment that comes often has more than one', () => {
    for (const m of ['welcome', 'cheer', 'done', 'almost', 'lost'] as const)
      expect(MANNERS[m].lines.length, m).toBeGreaterThanOrEqual(3);
  });
});

const at = (more: Partial<Seen> = {}): Seen => ({
  phase: 'ready',
  here: true,
  cameraLost: false,
  goodbye: false,
  ...more,
});
const rules: RoundRules = { quietRounds: false, firstTime: false, birthday: false };
/** Looks twice a second from `from` for `ms`, and tells which moments were there. */
function look(r: RoundMoments, seen: Seen, from: number, ms: number): (CompanionMoment | null)[] {
  const out: (CompanionMoment | null)[] = [];
  for (let t = from; t < from + ms; t += 500) out.push(r.see(seen, t)?.moment ?? null);
  return out;
}

describe('the moments of a round', () => {
  it('a player who is missed is called after a while, and greeted when they are back', () => {
    const r = new RoundMoments(rules);
    look(r, at({ phase: 'playing' }), 0, 1000);
    const away = look(r, at({ phase: 'paused', here: false }), 1000, LOST_AFTER_MS + 1000);
    expect(away.slice(0, 7).every((m) => m === null)).toBe(true);
    expect(away.at(-1)).toBe('lost');
    r.said('lost');
    expect(r.see(at({ phase: 'paused' }), 9000)?.moment).toBe('found');
  });
  it('who was only hidden for a moment hears nothing', () => {
    const r = new RoundMoments(rules);
    look(r, at({ phase: 'paused', here: false }), 0, 2000);
    expect(look(r, at({ phase: 'playing' }), 2000, 3000).every((m) => m === null)).toBe(true);
  });
  it('a lost camera comes before a lost player', () => {
    const r = new RoundMoments(rules);
    const gone = at({ phase: 'paused', here: false, cameraLost: true });
    expect(look(r, gone, 0, 9000).every((m) => m === 'camera')).toBe(true);
    r.said('camera');
    expect(r.see(at({ phase: 'paused' }), 9500)?.moment).toBe('cameraBack');
  });
  it('the end of a round: what was reached, kind words after a loss, nothing after leaving', () => {
    const end = (how: Parameters<RoundMoments['ended']>[0], kind?: string) => {
      const r = new RoundMoments(rules);
      r.ended(how, kind ? ({ kind } as never) : null, 1000);
      return r.see(at({ phase: 'finished' }), 1400)?.moment ?? null;
    };
    expect(end('done')).toBe('done');
    expect(end('failed')).toBe('almost');
    expect(end('practice')).toBe('practised');
    expect(end('left')).toBeNull();
    expect(end('failed', 'best')).toBe('best');
    expect(end('done', 'achievement')).toBe('reached');
    expect(end('done', 'challenge')).toBe('challenge');
  });
  it('an old word is not said into the next round', () => {
    const r = new RoundMoments(rules);
    look(r, at({ phase: 'playing' }), 0, 1000);
    r.ended('done', null, 1000);
    r.see(at({ phase: 'finished' }), 1100);
    expect(r.see(at({ phase: 'countdown' }), 1500)).toBeNull();
    r.ended('done', null, 5000);
    expect(r.see(at({ phase: 'finished' }), 5100)?.moment).toBe('done');
    expect(r.see(at({ phase: 'finished' }), 20_000)).toBeNull();
  });
  it('cheers only in a long round, and never where a question is asked', () => {
    const long = CHEER_AFTER_MS + 2000;
    expect(look(new RoundMoments(rules), at({ phase: 'playing' }), 0, long).at(-1)).toBe('cheer');
    const calm = new RoundMoments({ ...rules, quietRounds: true });
    expect(look(calm, at({ phase: 'playing' }), 0, long)).not.toContain('cheer');
  });
  it('thinks of water after a good while, at the end of a round', () => {
    const r = new RoundMoments({ ...rules, quietRounds: true });
    look(r, at({ phase: 'playing' }), 0, REST_EVERY_MS + 1000);
    const now = REST_EVERY_MS + 1000;
    r.ended('done', null, now);
    expect(r.see(at({ phase: 'finished' }), now)?.moment).toBe('rest');
  });
  it('a first time, a birthday and a goodbye are told once', () => {
    const r = new RoundMoments({ ...rules, firstTime: true });
    expect(r.see(at({ here: false }), 0)).toBeNull();
    expect(r.see(at(), 500)?.moment).toBe('first');
    r.said('first');
    expect(r.see(at(), 1000)).toBeNull();
    const party = new RoundMoments({ ...rules, birthday: true });
    expect(party.see(at(), 0)?.moment).toBe('birthday');
    party.said('birthday');
    expect(party.see(at({ phase: 'finished', goodbye: true }), 500)?.moment).toBe('goodbye');
  });
});

describe('who speaks first', () => {
  const chooser = () => new MomentChooser(seeded(7));
  it("the game's own words win: then the companion has nothing to add", () => {
    const c = chooser();
    expect(c.judge('done', 10_000, 12_500, 10_050)).toBe('drop');
    expect(c.judge('done', 10_000, 11_000, 9_500)).toBe('wait');
    expect(c.judge('done', 10_000, 12_500, 9_500)).toBe('say');
    // An achievement is news that no game can tell: it waits for its turn.
    expect(c.judge('reached', 10_000, 11_000, 10_500)).toBe('wait');
    expect(c.judge('reached', 10_000, 12_000, 10_500)).toBe('say');
  });
  it('keeps the gap of its kind', () => {
    const c = chooser();
    c.take('cheer', 100_000);
    expect(c.judge('cheer', 130_000, 130_000, 100_000)).toBe('drop');
    expect(c.judge('cheer', 151_000, 151_000, 100_000)).toBe('say');
    c.clear();
    expect(c.judge('cheer', 130_000, 130_000, 100_000)).toBe('say');
  });
  it('a filler ends as soon as a game begins to speak, and never ends itself', () => {
    let ended = 0;
    const off = fillsSilence(() => void ended++);
    const filler = () => undefined;
    asFiller(() => speaks(filler));
    expect(ended).toBe(0);
    const game = () => undefined;
    const before = performance.now();
    speaks(game);
    expect(ended).toBe(1);
    expect(lastWordAt()).toBeGreaterThanOrEqual(before);
    spoken(game);
    spoken(filler);
    off();
    speaks(game);
    expect(ended).toBe(1);
    spoken(game);
  });
});

describe('"Moti talks" counts here, too', () => {
  afterEach(() => void (voiceSettings.talk = 'normal'));
  const says = (talk: typeof voiceSettings.talk, moment: CompanionMoment): boolean => {
    voiceSettings.talk = talk;
    const c = createCompanion(() => true);
    const { lines, level } = MANNERS[moment];
    const heard = c.say(lines[0]!, level);
    c.dispose();
    return heard;
  };
  it('little: only what helps; off: only the thank-you', () => {
    expect(says('normal', 'cheer')).toBe(true);
    expect(says('little', 'cheer')).toBe(false);
    expect(says('little', 'lost')).toBe(true);
    expect(says('off', 'lost')).toBe(false);
    expect(says('off', 'goodbye')).toBe(true);
  });
  it('the painting studio can only be quieter than the setting for all games', () => {
    expect(moodNow('funny', 'normal')).toBe('funny');
    expect(moodNow('funny', 'little')).toBe('calm');
    expect(moodNow('silent', 'little')).toBe('silent');
    expect(moodNow('funny', 'off')).toBe('silent');
  });
});

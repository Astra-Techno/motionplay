import { describe, expect, it } from 'vitest';
import {
  after,
  finishTurn,
  join,
  loadTurns,
  maxPlayers,
  nightGapMs,
  noTurns,
  ranked,
  rename,
  saveTurns,
  turnsKey,
} from '../../apps/web/src/games/wall-volley/turns';
import { loadSettings, settingsKey } from '../../apps/web/src/games/wall-volley/settings';

const memory = (start: Record<string, string> = {}) => {
  const map = new Map(Object.entries(start));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
};
const family = () => rename(join(join(join(noTurns, 'Anu'), 'Ravi'), ''), 'Player 3', 'Amma');

describe('Wall Volley turns', () => {
  it('passes the turn along the line and back to the first player', () => {
    let t = { ...family(), current: 'Anu' };
    const order: string[] = [];
    for (let i = 0; i < 4; i++) {
      order.push(t.current);
      t = finishTurn(t, { rally: i, score: 0, at: 1000 + i }).turns;
    }
    expect(order).toEqual(['Anu', 'Ravi', 'Amma', 'Anu']);
  });
  it('ranks by the best rally of the night, then the score', () => {
    let t = { ...family(), current: 'Anu' };
    const anu = finishTurn(t, { rally: 8, score: 500, at: 1 });
    expect(anu).toMatchObject({ name: 'Anu', rank: 1, leads: false });
    const ravi = finishTurn(anu.turns, { rally: 8, score: 900, at: 2 });
    expect(ravi).toMatchObject({ name: 'Ravi', rank: 1, leads: true });
    const amma = finishTurn(ravi.turns, { rally: 3, score: 9000, at: 3 });
    expect(amma.rank).toBe(3);
    // A worse second round keeps the best one.
    t = finishTurn({ ...amma.turns, current: 'Ravi' }, { rally: 1, score: 1, at: 4 }).turns;
    expect(ranked(t.players).map((p) => [p.name, p.rally])).toEqual([
      ['Ravi', 8],
      ['Anu', 8],
      ['Amma', 3],
    ]);
  });
  it('treats a known name as that player and drops the unused placeholder', () => {
    const t = rename(join(join(noTurns, 'Anu'), ''), 'Player 2', ' anu ');
    expect(t.players.map((p) => p.name)).toEqual(['Anu']);
    expect(t.current).toBe('Anu');
    expect(rename(t, 'Anu', '  ')).toBe(t);
  });
  it('makes room for a new player by dropping the one who played longest ago', () => {
    let t = noTurns;
    for (let i = 0; i < maxPlayers; i++) {
      t = join(t, 'P' + i);
      t = finishTurn(t, { rally: 1, score: 1, at: i === 3 ? 5 : 100 + i }).turns;
    }
    t = join(t, 'New');
    expect(t.players).toHaveLength(maxPlayers);
    expect(t.players.some((p) => p.name === 'P3')).toBe(false);
    expect(after(t, 'New')).toBe('P0');
  });
  it('keeps the names for the night and starts empty the next one', () => {
    const store = memory();
    const t = finishTurn({ ...family(), current: 'Ravi' }, { rally: 4, score: 9, at: 1000 }).turns;
    saveTurns(store, t);
    expect(loadTurns(store, 2000)).toEqual(t);
    expect(loadTurns(store, 1001 + nightGapMs)).toEqual(noTurns);
    expect(
      loadTurns(memory({ [turnsKey]: '{"players":[{"name":5},null,{"name":"Anu"}]}' }), 0),
    ).toEqual({
      players: [
        { name: 'Anu', rally: 0, score: 0, rounds: 0, at: 0, wear: { shirt: 0, number: 7 } },
      ],
      current: 'Anu',
    });
    expect(loadTurns(memory({ [turnsKey]: 'oops' }), 0)).toEqual(noTurns);
  });
  // "practice" is left over from apps before the practice became a button.
  it('remembers the choices and ignores broken ones', () => {
    expect(loadSettings(memory())).toEqual({
      voice: 'en',
      turns: false,
      teams: false,
      music: true,
      dance: true,
    });
    expect(
      loadSettings(
        memory({ [settingsKey]: '{"voice":"ta","practice":false,"turns":true,"dance":false}' }),
      ),
    ).toEqual({
      voice: 'ta',
      turns: true,
      teams: false,
      music: true,
      dance: false,
    });
    // Never both ways of taking turns.
    expect(
      loadSettings(memory({ [settingsKey]: '{"teams":true,"turns":true,"music":false}' })),
    ).toMatchObject({ teams: true, turns: false, music: false });
    expect(loadSettings(memory({ [settingsKey]: '{"voice":"fr"}' })).voice).toBe('en');
  });
});

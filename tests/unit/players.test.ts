// @vitest-environment jsdom
/** "Forget all players": nothing about a person stays, in the storage or in the games' memory. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetPlayers, tidyPlayers } from '../../packages/game-kit/src/store/players';
import { noteRound, TALLY_KEY } from '../../packages/game-kit/src/exhibition/tally';
import brain from '../../apps/web/src/games/brain-jump/info';
import cricket from '../../apps/web/src/games/cricket/info';
import dance from '../../apps/web/src/games/dance-twin/info';
import skybound from '../../apps/web/src/games/skybound/info';
import volley from '../../apps/web/src/games/wall-volley/info';
import * as party from '../../apps/web/src/games/skybound/partyStore';
import * as turns from '../../apps/web/src/games/wall-volley/turnStore';

const games = Object.entries({ brain, cricket, dance, skybound, volley }).map(([id, g]) => ({
  ...g,
  id,
}));
const everything = (): string =>
  Object.keys(localStorage)
    .map((k) => `${k}=${localStorage.getItem(k)}`)
    .join('\n');
const PHOTO = 'data:image/jpeg;base64,AAAA';
const HOUR = 3600_000;

beforeEach(() => {
  localStorage.clear();
  turns.forgetPlayers();
  party.clearNight();
});

function playTonight(): void {
  noteRound('cricket', 31, 60, Date.now());
  turns.choose('Meena');
  turns.keepProfile('Meena', { pace: 6 });
  turns.keepProfile('', { pace: 6 });
  turns.recordTurn(9, 90);
  party.setPhotosOn(true); // off until a grown-up at the stall wants them
  party.setPlayer('Karthik');
  party.setPhoto(PHOTO);
  party.recordRound({ score: 70, metres: 400, coins: 3, stumbles: 0 });
  localStorage.setItem('cricket.board.v1', JSON.stringify({ next: 9, best: [], at: Date.now() }));
  localStorage.setItem('skybound.distance.v1', '812');
  localStorage.setItem('wallvolley.rally.v1', '44');
}

describe('Forget all players', () => {
  it('clears names, limits, photos and every board', async () => {
    playTonight();
    party.setFeedbackUrl('https://example.com/form');
    for (const there of ['Meena', 'Karthik', PHOTO]) expect(everything()).toContain(there);
    await forgetPlayers(games);
    for (const gone of [/meena/i, /karthik/i, /base64/, /"pace"/, /812/, /\b44\b/])
      expect(everything()).not.toMatch(gone);
    expect(localStorage.getItem('cricket.board.v1')).toBeNull();
    expect(JSON.parse(localStorage.getItem(TALLY_KEY)!)).toEqual([]);
    // Nothing comes back from memory with the next round.
    turns.addPlayer();
    party.setPhotosOn(true);
    expect(everything()).not.toMatch(/meena|karthik|base64/i);
    // The organiser's own setting is not about a player.
    expect(party.partyState.data.feedbackUrl).toBe('https://example.com/form');
  });

  it("still clears the storage when a game's code does not come", async () => {
    playTonight();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const broken = games.map((g) =>
      g.players ? { ...g, players: { ...g.players, load: () => Promise.reject(new Error()) } } : g,
    );
    await forgetPlayers(broken);
    expect(everything()).not.toMatch(/meena|karthik|base64/i);
  });

  it('"Clear all" in Wall Volley takes the limits under each name with it', () => {
    playTonight();
    turns.clearPlayers();
    expect(everything()).not.toMatch(/meena/i);
  });
});

describe('the clean-up while the app stays open', () => {
  it('keeps tonight, and throws away the photos and names of another evening', async () => {
    playTonight();
    await tidyPlayers(games, Date.now() + 2 * HOUR);
    for (const there of ['Meena', 'Karthik', PHOTO]) expect(everything()).toContain(there);
    await tidyPlayers(games, Date.now() + 13 * HOUR);
    expect(everything()).not.toMatch(/base64|Karthik|Meena/);
    await tidyPlayers(games, Date.now() + 31 * 24 * HOUR);
    expect(everything()).not.toMatch(/meena/i); // nor the limits measured under the name
  });

  it('loads no game that has nothing stored', async () => {
    localStorage.clear();
    const load = vi.fn();
    await tidyPlayers([{ id: 'x', players: { keys: ['nothing'], load } }], Date.now());
    expect(load).not.toHaveBeenCalled();
  });
});

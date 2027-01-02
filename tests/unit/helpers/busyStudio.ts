import type { DeskBackend } from '../../../packages/game-kit/src/venue/backend';
import { createDesk, type DeskController } from '../../../packages/game-kit/src/venue/controller';
import { studioSchema } from '../../../packages/game-kit/src/venue/settings';
import type { DeskCommand } from '../../../packages/game-kit/src/venue/types';

/** Numbers that are the same each time, so a month is the same month in every run. */
export function dice(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Ids as the real ones look: as many different characters, so that their size is true. */
export function ids(seed: number): () => string {
  const roll = dice(seed);
  return () => {
    const hex = Array.from({ length: 32 }, () => Math.floor(roll() * 16).toString(16)).join('');
    return [8, 12, 16, 20]
      .reduceRight((t, at) => `${t.slice(0, at)}-${t.slice(at)}`, hex)
      .slice(0, 36);
  };
}

const GAMES = ['cricket', 'skybound', 'wall-volley', 'dance-twin', 'ring-rivals', 'brain-jump'];
const WHO = { role: 'owner', name: 'Test' } as const;

export interface BusyStudio {
  readonly desk: DeskController;
  /** The time in the studio. */
  readonly clock: { now: number };
  /** One more day of so many sessions; then it is the next morning. */
  day(sessions: number): Promise<void>;
  /** Another window of the same device, or the same one after a restart. */
  again(): DeskController;
}

/**
 * A studio with made-up visitors through the real desk: paid sessions of ten and twenty minutes
 * with rounds, lost players, pauses, some more time, now and then a refund, a demonstration or a
 * place in the queue. `first`: the morning of the first day, epoch ms.
 */
export function busyStudio(
  backend: DeskBackend,
  { first = new Date(2026, 0, 1, 10).getTime(), seed = 7, app = '1.0' } = {},
): BusyStudio {
  const clock = { now: first };
  const roll = dice(seed);
  const pack = (id: string, minutes: number, pricePaise: number) => ({
    ...{ id, name: `${minutes} minutes`, minutes, pricePaise, demo: false, active: true },
  });
  const settings = studioSchema.parse({
    ...{ on: true, studioName: 'Busy Studio', stationId: 'busy-1', stationCode: 'S1' },
    packages: [
      pack('m10', 10, 25000),
      pack('m20', 20, 45000),
      { ...pack('demo', 2, 0), demo: true, name: 'Demonstration' },
    ],
  });
  const kept = new Map([['motionplay.studio.v1', JSON.stringify(settings)]]);
  const open = (more: number): DeskController =>
    createDesk({
      app,
      tidyMs: 0,
      backend: async () => backend,
      store: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v) },
      now: () => clock.now,
      id: ids(seed + Math.round(first / 1000) + more),
      games: () => GAMES.map((id) => ({ id, name: id })),
      diagnostics: () =>
        ({
          game: 'cricket',
          session: {
            renderFps: { avg: 52.4 },
            readingsPerSecond: { avg: 23.1 },
            latencyEstimateMs: { avg: 141 },
          },
        }) as never,
    });
  const desk = open(0);
  let opened = 0;
  const wait = (ms: number): void => void (clock.now += ms);
  async function run(command: DeskCommand): Promise<void> {
    const answer = await desk.run(command, WHO);
    if (!answer.ok) throw new Error(`${command.do}: ${answer.why}`);
  }
  async function visit(i: number): Promise<void> {
    const demo = roll() < 0.06;
    const minutes = demo ? 2 : roll() < 0.5 ? 10 : 20;
    if (roll() < 0.3) {
      await run({ do: 'queue_add', alias: `Guest ${i}`, packageId: 'm10' } as DeskCommand);
      const entry = desk.state.value.queue.at(-1)!;
      wait(60_000);
      await run({ do: 'queue_remove', entryId: entry.id, reason: 'Plays now' });
    }
    await run({
      ...{ do: 'start', packageId: demo ? 'demo' : `m${minutes}`, alias: `Guest ${i}` },
      greeting: '',
      pay: demo
        ? { how: 'free', reason: 'To show' }
        : { how: 'paid', method: roll() < 0.6 ? 'upi' : 'cash', reference: '' },
    } as DeskCommand);
    const session = desk.session()!;
    const { id } = session;
    let played = 0;
    while (played < minutes * 60_000) {
      const seconds = 90 + Math.round(roll() * 90);
      const game = GAMES[Math.floor(roll() * GAMES.length)]!;
      if (roll() < 0.3) {
        desk.note({ kind: 'session_paused', sessionId: id, why: 'player_lost' });
        wait(8000);
        desk.note({ kind: 'interruption', sessionId: id, what: 'player_lost', ms: 8000 });
        desk.note({ kind: 'session_resumed', sessionId: id, why: 'player_lost' });
      }
      wait(seconds * 1000 + 15_000);
      played += seconds * 1000;
      desk.note({
        ...{ kind: 'round_played', sessionId: id, game, mode: '', level: 'normal' },
        ...{ score: Math.round(roll() * 900), seconds, ended: roll() < 0.9 ? 'done' : 'left' },
        alias: `Guest ${i}`,
      } as never);
    }
    desk.note({ kind: 'session_ended', sessionId: id, why: 'time_up', playedMs: played });
    await desk.settled();
    if (!demo && roll() < 0.02) {
      const charge = [...desk.state.value.charges.values()].at(-1)!;
      await run({
        ...{ do: 'refund', chargeId: charge.id, paise: 5000, method: 'cash' },
        reason: 'The camera failed',
      } as DeskCommand);
    }
    wait(30_000);
  }
  return {
    desk,
    clock,
    again: () => open(++opened * 1000),
    async day(sessions) {
      await desk.ready;
      const morning = clock.now;
      for (let i = 0; i < sessions; i++) {
        // More than one station could do: their days lie on top of each other.
        clock.now = morning + Math.round((i * 12 * 3600_000) / sessions);
        await visit(i);
      }
      await desk.settled();
      const d = new Date(morning);
      clock.now = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 10).getTime();
    },
  };
}

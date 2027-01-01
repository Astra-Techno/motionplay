/** Brings players' progress from the server and sends what is new. Nothing here waits for a game. */
import { fieldsOf, listOf, textOf } from '../keys';
import { answered, errorOf, type ApiTransport } from '../transport';
import { clean, type Doc } from './document';
import type { Locker, Mark } from './locker';

/** What one message may hold (the server takes 24,000 bytes for each game). */
const BYTES = 60_000;
const MOST = 8;

export interface ProgressSync {
  /** False when the server could not be reached, or does not know the player. */
  pull(player: string): Promise<boolean>;
  push(player: string): Promise<boolean>;
}

const marksIn = (body: unknown, knows: (game: string) => boolean): readonly Mark[] =>
  listOf(fieldsOf(body)['achievements'])
    .map((a) => {
      const { game, code, at } = fieldsOf(a);
      return { game: textOf(game, 40), code: textOf(code, 40), at: textOf(at, 40) };
    })
    .filter((m) => knows(m.game) && m.code !== '');

export function createProgressSync(
  transport: ApiTransport,
  locker: Locker,
  knows: (game: string) => boolean,
): ProgressSync {
  return {
    async pull(player) {
      const a = await transport.request('GET', `/progress?profile=${encodeURIComponent(player)}`);
      if (errorOf(a) || !answered(a)) return false;
      for (const item of listOf(a.body['items'])) {
        const { game, data } = fieldsOf(item);
        // A game that only a newer app has stays in the cloud.
        if (typeof game === 'string' && knows(game)) locker.take(player, game, clean(data));
      }
      locker.takeMarks(player, marksIn(a.body, knows));
      locker.bring();
      return true;
    },
    async push(player) {
      let rest = [...locker.due(player)];
      while (rest.length) {
        const items: { readonly game: string; readonly data: Doc }[] = [];
        let size = 0;
        for (const item of rest) {
          size += new TextEncoder().encode(JSON.stringify(item)).length;
          if (items.length && (size > BYTES || items.length === MOST)) break;
          items.push(item);
        }
        rest = rest.slice(items.length);
        const a = await transport.request('POST', '/progress/sync', {
          profile: player,
          items,
          achievements: locker.marks(player).filter((m) => items.some((i) => i.game === m.game)),
        });
        if (!answered(a) || !a.ok) return false; // later again; it stays due
        // One that the server does not want is not offered again until something in it changes.
        const refused = listOf(a.body['refused']).map((r) => textOf(fieldsOf(r)['game']));
        const back = new Map(
          listOf(a.body['items']).map((i) => {
            const { game, data } = fieldsOf(i);
            return [textOf(game), clean(data)] as const;
          }),
        );
        for (const { game, data } of items) {
          const joined = back.get(game);
          if (joined || refused.includes(game)) locker.sent(player, game, data, joined ?? {});
          back.delete(game);
        }
        for (const [game, data] of back) if (knows(game)) locker.take(player, game, data);
        locker.takeMarks(player, marksIn(a.body, knows));
      }
      locker.bring();
      return true;
    },
  };
}

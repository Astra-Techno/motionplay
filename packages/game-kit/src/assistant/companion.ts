/**
 * The phone that is the camera may be spoken to (`PhoneTalk.vue`). Here arrives which command it
 * understood; what one may do is decided here, as for every other command.
 */
import { isCommand } from '../commands/ids';
import type { CommandMessage } from '../../../shared/src/index';
import type { ActiveConnection } from '../transport/activeConnection';
import type { Language } from '../voice/lines';
import type { Assistant } from './assistant';

const LEVELS = ['easy', 'normal', 'advanced', 'adaptive'] as const;

/** What a phone sent, if it is something this app knows. */
export function readCommand(
  m: Pick<CommandMessage, 'command' | 'game' | 'level'>,
  games: readonly string[],
): Parameters<Assistant['fromPhone']>[0] | boolean | null {
  if (m.command === 'YES') return true;
  if (m.command === 'NO') return false;
  if (!isCommand(m.command)) return null;
  const level = LEVELS.find((l) => l === m.level);
  if (m.command === 'OPEN_GAME' && !games.includes(m.game ?? '')) return null;
  if (m.command === 'SET_DIFFICULTY' && !level) return null;
  return {
    command: m.command,
    context: {
      ...(m.command === 'OPEN_GAME' ? { game: m.game! } : {}),
      ...(m.command === 'SET_DIFFICULTY' ? { level: level! } : {}),
    },
  };
}

/** Listens to the phone of this page, whichever it is, until the returned function is called. */
export function hearPhone(o: {
  readonly follow: (listener: (c: ActiveConnection | null) => void) => () => void;
  readonly now: () => ActiveConnection | null;
  readonly games: readonly string[];
  readonly assistant: Pick<Assistant, 'fromPhone' | 'press'>;
}) {
  let lang: Language = 'en';
  let link: ActiveConnection | null = null;
  let off: (() => void) | null = null;
  const use = (c: ActiveConnection | null): void => {
    if (c === link) return;
    off?.();
    link = c;
    off =
      c?.pairing.subscribeCommands((m) => {
        const what = readCommand(m, o.games);
        if (typeof what === 'boolean') o.assistant.press(what);
        else if (what) void o.assistant.fromPhone(what);
      }) ?? null;
    c?.pairing.offerVoice({ on: true, lang });
  };
  const unfollow = o.follow(use);
  use(o.now());
  return {
    speaks(next: Language): void {
      lang = next;
      link?.pairing.offerVoice({ on: true, lang });
    },
    stop(): void {
      unfollow();
      off?.();
      link?.pairing.offerVoice({ on: false, lang });
      link = null;
    },
  };
}

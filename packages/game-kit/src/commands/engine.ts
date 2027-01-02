/**
 * Hands each command to whoever can do it now. A page registers what it can do while it is open;
 * the newest page comes first and the app's own answers last. Pure: the clock comes in.
 */
import {
  COMMANDS,
  HEARD,
  type CommandContext,
  type CommandId,
  type CommandRule,
  type CommandSource,
} from './ids';

/** Something to tell the player about it, such as their score. */
export interface Words {
  readonly en: string;
  readonly ta: string;
}
/** False: it is known here, but not possible at this moment. */
export type Handled = boolean | void | Words;
export type Handler = (context: CommandContext, source: CommandSource) => Handled;
export type Handlers = Partial<Record<CommandId, Handler>>;

export type Outcome =
  | { readonly status: 'done'; readonly words?: Words }
  /** Ask the player, then send it again with `sure`. */
  | { readonly status: 'confirm' }
  | { readonly status: 'not_now' }
  /** Nobody here knows it. */
  | { readonly status: 'not_here' }
  /** The same once more, a moment later: done already. */
  | { readonly status: 'repeated' }
  | { readonly status: 'failed' };

export interface Commands {
  dispatch(command: CommandId, context: CommandContext, source: CommandSource): Outcome;
  /** Returns a function that takes it back. `inRound`: a round runs that could be lost. */
  register(handlers: Handlers, inRound?: () => boolean): () => void;
  /** Does anybody here know it? */
  has(command: CommandId): boolean;
  /** Hears of each one, for diagnostics. Returns a function that stops it. */
  listen(
    cb: (command: CommandId, source: CommandSource, status: Outcome['status']) => void,
  ): () => void;
}

/** A word and its echo, or a phone that sends twice. */
const ONCE_MS = 1200;

export function createCommands(now: () => number): Commands {
  const pages: { handlers: Handlers; inRound: () => boolean }[] = [];
  const listeners = new Set<Parameters<Commands['listen']>[0]>();
  let last = { key: '', at: -Infinity };
  const find = (command: CommandId): Handler | undefined =>
    [...pages].reverse().find((p) => p.handlers[command])?.handlers[command];

  function run(command: CommandId, context: CommandContext, source: CommandSource): Outcome {
    const handler = find(command);
    if (!handler) return { status: 'not_here' };
    const rule: CommandRule = COMMANDS[command];
    const heard = HEARD.includes(source);
    if (heard) {
      const key = `${command} ${context.game ?? ''} ${context.level ?? ''} ${context.sure ?? ''}`;
      const once = rule.onceMs ?? ONCE_MS;
      const again = key === last.key && now() - last.at < once;
      last = { key, at: now() };
      if (again) return { status: 'repeated' };
      if (rule.ends && !context.sure && pages.some((p) => p.inRound()))
        return { status: 'confirm' };
    }
    try {
      const said = handler(context, source);
      if (said === false) return { status: 'not_now' };
      return typeof said === 'object' ? { status: 'done', words: said } : { status: 'done' };
    } catch (error) {
      console.error('[command]', command, error);
      return { status: 'failed' };
    }
  }

  return {
    dispatch(command, context, source) {
      const outcome = run(command, context, source);
      for (const cb of [...listeners]) cb(command, source, outcome.status);
      return outcome;
    },
    register(handlers, inRound = () => false) {
      const page = { handlers, inRound };
      pages.push(page);
      return () => {
        const at = pages.indexOf(page);
        if (at >= 0) pages.splice(at, 1);
      };
    },
    has: (command) => find(command) !== undefined,
    listen(cb) {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
  };
}

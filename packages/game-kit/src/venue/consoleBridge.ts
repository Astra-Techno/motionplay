/**
 * The operator's phone, as this page sees it. The app talks to the phones and has proved who they
 * are (ConsoleServer.java, ConsolePhones.java); it brings each question here, where the desk is,
 * and takes the answer back:
 *
 *   {"a":"state"}                -> {"a":"state","view","who"}   asked every second
 *   {"a":"pin","pin"}            -> {"a":"pin","who","waitMs"}    who: null for a wrong one
 *   {"a":"out"}                  -> {"a":"pin","who":null,...}    signed out on that phone
 *   {"a":"do","id","cmd"}        -> {"a":"done","ok","why"?}      cmd: a DeskCommand
 *
 * A paired phone may look, and may stop everything. All else needs somebody's PIN, which is checked
 * here; the phone keeps none, and is signed out after half an hour without a command. Money that
 * was taken, refunds and licences have no place on a phone: those need the desk.
 */
import '../zodConfig';
import { reactive, readonly } from 'vue';
import { z } from 'zod';
import type { NativeConsoleState, NativeLink } from '../input/nativeApp';
import type { CommandAnswer, CommandProblem, DeskCommand, Role, StationView } from './types';

export interface ConsoleWho {
  readonly role: Role;
  readonly name: string;
}
export type PinAnswer =
  { readonly ok: true; readonly who: ConsoleWho } | { readonly ok: false; readonly waitMs: number };

/** What the phone is shown: no licence, no charges, no numbers of the day. */
export type ConsoleView = Omit<StationView, 'licence'> & {
  /** False when a new paid session would be refused. */
  readonly mayStart: boolean;
};
export type ConsoleAnswer =
  | { readonly a: 'state'; readonly view: ConsoleView; readonly who: ConsoleWho | null }
  | { readonly a: 'pin'; readonly who: ConsoleWho | null; readonly waitMs: number }
  | { readonly a: 'done'; readonly ok: true }
  | { readonly a: 'done'; readonly ok: false; readonly why: CommandProblem };

export interface ConsoleDeps {
  readonly link: NativeLink;
  readonly view: () => StationView;
  readonly run: (
    command: DeskCommand,
    who: ConsoleWho | null,
    commandId: string,
  ) => Promise<CommandAnswer>;
  /** Looks at a PIN without signing anybody in at the TV. */
  readonly checkPin: (pin: string) => Promise<PinAnswer>;
  /** Whether the studio's licence has the console in it, for switching it on. */
  readonly allowed: () => boolean;
  /** Epoch ms. */
  readonly now?: () => number;
}

export interface ConsoleStatus {
  /** `off` also in an app that has no console, where `known` is false. */
  readonly state: 'off' | 'on' | 'no_network';
  readonly known: boolean;
  /** For the QR code: good for one phone, and ten minutes. */
  readonly url: string | null;
  readonly phones: readonly {
    readonly id: string;
    readonly name: string;
    readonly since: number;
  }[];
}
export interface ConsoleBridge {
  /** Reactive. */
  readonly status: ConsoleStatus;
  /** Who is signed in on that phone now. */
  who(phone: string): ConsoleWho | null;
  /** False: the licence has no console in it. */
  on(): boolean;
  off(): void;
  /** Ends the pairing of one phone. */
  end(phone: string): void;
  stop(): void;
}

export const SIGNED_IN_MS = 30 * 60_000;

const line = (most: number) => z.string().max(most);
const money = z.number().int().min(0).max(10_000_000);
const method = z.enum(['cash', 'upi', 'card', 'other']);
const paid = z.object({ how: z.literal('paid'), method, reference: line(40) });
const later = z.object({ how: z.literal('later'), method: method.optional() });
/** What a phone may ask for. A refund, a payment put right or a reset is not in it. */
const command = z.discriminatedUnion('do', [
  z.object({
    do: z.literal('start'),
    packageId: line(40),
    alias: line(60),
    greeting: line(80).optional(),
    queueId: line(60).optional(),
    pay: z.discriminatedUnion('how', [
      paid,
      later,
      z.object({ how: z.literal('free'), reason: line(80) }),
    ]),
    discountPaise: money.optional(),
    discountReason: line(80).optional(),
  }),
  z.object({ do: z.literal('pause') }),
  z.object({ do: z.literal('resume') }),
  z.object({ do: z.literal('emergency') }),
  z.object({
    do: z.literal('extend'),
    minutes: z.number().min(0).max(240),
    reason: line(80),
    packageId: line(40).optional(),
    pay: z.discriminatedUnion('how', [paid, later]).optional(),
  }),
  z.object({ do: z.literal('end'), reason: line(80) }),
  z.object({ do: z.literal('change_game'), game: line(40) }),
  z.object({ do: z.literal('change_player') }),
  z.object({
    do: z.literal('queue_add'),
    alias: line(60),
    packageId: line(40).nullable(),
    greeting: line(80).optional(),
  }),
  z.object({ do: z.literal('queue_remove'), entryId: line(60), reason: line(80) }),
  z.object({ do: z.literal('queue_move'), entryId: line(60), before: line(60).nullable() }),
]);
const question = z.discriminatedUnion('a', [
  z.object({ a: z.literal('state') }),
  z.object({ a: z.literal('pin'), pin: z.string().regex(/^\d{1,12}$/) }),
  z.object({ a: z.literal('out') }),
  z.object({ a: z.literal('do'), id: z.string().min(8).max(60), cmd: z.unknown() }),
]);

/** zod gives `undefined` for what was left out; the desk's types want it left out. */
const tidy = (c: z.infer<typeof command>): DeskCommand =>
  JSON.parse(JSON.stringify(c)) as DeskCommand;

export function consoleView(view: StationView): ConsoleView {
  const { licence, ...rest } = view;
  return { ...rest, mayStart: licence.state !== 'ended' };
}

export function createConsoleBridge(deps: ConsoleDeps): ConsoleBridge {
  const now = deps.now ?? (() => Date.now());
  const status = reactive({ state: 'off', known: false, url: null, phones: [] }) as {
    -readonly [K in keyof ConsoleStatus]: ConsoleStatus[K];
  };
  const signedIn = new Map<string, { who: ConsoleWho; until: number }>();
  const { link } = deps;

  function who(phone: string): ConsoleWho | null {
    const s = signedIn.get(phone);
    if (s && now() < s.until) return s.who;
    signedIn.delete(phone);
    return null;
  }

  async function answer(phone: string, ask: string): Promise<ConsoleAnswer> {
    let q: z.infer<typeof question>;
    try {
      q = question.parse(JSON.parse(ask));
    } catch {
      return { a: 'done', ok: false, why: 'unknown' };
    }
    if (q.a === 'state') return { a: 'state', view: consoleView(deps.view()), who: who(phone) };
    if (q.a === 'out') {
      signedIn.delete(phone);
      return { a: 'pin', who: null, waitMs: 0 };
    }
    if (q.a === 'pin') {
      const got = await deps.checkPin(q.pin);
      if (!got.ok) return { a: 'pin', who: null, waitMs: got.waitMs };
      const me = { role: got.who.role, name: got.who.name };
      signedIn.set(phone, { who: me, until: now() + SIGNED_IN_MS });
      return { a: 'pin', who: me, waitMs: 0 };
    }
    const cmd = command.safeParse(q.cmd);
    if (!cmd.success) return { a: 'done', ok: false, why: 'unknown' };
    const me = who(phone);
    if (me) signedIn.set(phone, { who: me, until: now() + SIGNED_IN_MS });
    return { a: 'done', ...(await deps.run(tidy(cmd.data), me, q.id)) };
  }

  function onState(m: NativeConsoleState): void {
    Object.assign(status, { known: true, state: m.state, url: m.url ?? null, phones: m.phones });
    const here = new Set(m.phones.map((p) => p.id));
    for (const phone of signedIn.keys()) if (!here.has(phone)) signedIn.delete(phone);
  }

  const unsubscribe = link.subscribe((m) => {
    if (m.t === 'consoleState') onState(m);
    if (m.t !== 'console') return;
    const reply = (a: ConsoleAnswer): void =>
      link.send({ t: 'console', id: m.id, answer: JSON.stringify(a) });
    answer(m.phone, m.ask).then(reply, () => reply({ a: 'done', ok: false, why: 'not_saved' }));
  });
  link.send({ t: 'console', do: 'look' });

  return {
    status: readonly(status) as ConsoleStatus,
    who,
    on() {
      if (!deps.allowed()) return false;
      link.send({ t: 'console', do: 'on' });
      return true;
    },
    off() {
      signedIn.clear();
      link.send({ t: 'console', do: 'off' });
    },
    end: (phone) => link.send({ t: 'console', do: 'end', phone }),
    stop: unsubscribe,
  };
}

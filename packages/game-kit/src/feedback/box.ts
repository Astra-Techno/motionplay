/**
 * Messages to us: each goes out at once, or waits on the device until there is internet again.
 * Every one has its own number, so sending it twice keeps it once. Somebody else who signs in
 * meanwhile never gets the message of the one before. Pure: storage, clock and sender come in.
 */
import contract from '../../../../website/contracts/feedback.json';
import { newId, type Fields, type Store } from '../account/keys';
import { createQueue, type Queued } from '../account/queue';
import { answered, errorOf, type Answer, type ApiTransport } from '../account/transport';

export const KINDS = ['problem', 'idea', 'game_idea', 'help'] as const;
export type Kind = (typeof KINDS)[number] | 'rating';
export const CATEGORIES = [
  'general',
  'camera',
  'tracking',
  'difficulty',
  'performance',
  'instructions',
  'voice',
  'gestures',
  'stability',
  'hardware',
  'account',
] as const;
export type Category = (typeof CATEGORIES)[number];
export const LIMITS = contract.limits;

export interface Message {
  readonly kind: Kind;
  readonly category?: Category;
  readonly game?: string;
  /** 1 to 5 */
  readonly rating?: number;
  readonly words?: string;
  /** They want to hear from us; only with an account. */
  readonly answer?: boolean;
  readonly child?: boolean;
  /** Numbers about the device, after they saw them and said yes. */
  readonly details?: Fields;
}
/** `kept`: it goes out later by itself. */
export type Sent = 'sent' | 'kept' | 'refused';

export interface BoxOptions {
  readonly store: Store;
  readonly key: string;
  readonly transport: ApiTransport;
  readonly now: () => number;
  readonly random: () => number;
  /** Who is signed in; null: nobody. */
  readonly who: () => string | null;
}

/** As the server wants it: no empty fields, and of a child only the stars. */
export function messageFields(m: Message): Fields {
  const { words, answer, details, child, category, game, ...rest } = m;
  const text = words?.trim().slice(0, LIMITS.words);
  return {
    ...rest,
    ...(game ? { game } : {}),
    ...(category && category !== 'general' ? { category } : {}),
    ...(child
      ? { child: true }
      : {
          ...(text ? { words: text } : {}),
          ...(answer ? { answer: true } : {}),
          ...(details && Object.keys(details).length ? { details } : {}),
        }),
  };
}

export function createBox(o: BoxOptions) {
  let last: 'sent' | 'refused' | null = null;
  async function post(item: Queued): Promise<Answer> {
    const { at, who, ...fields } = item;
    void at;
    const mine = typeof who === 'string' && who === o.who();
    const { answer, ...plain } = fields;
    let a = await o.transport.request('POST', '/feedback', answer && mine ? fields : plain);
    // Signed out on the way: what they wrote still counts, only the answer has nowhere to go.
    if (answered(a) && a.status === 401 && answer && mine)
      a = await o.transport.request('POST', '/feedback', plain);
    if (answered(a)) last = a.ok ? 'sent' : 'refused';
    return a;
  }
  const queue = createQueue({
    store: o.store,
    key: o.key,
    when: 'at',
    send: (items) => post(items[0]!),
    now: o.now,
    random: o.random,
    batch: 1,
    bytes: LIMITS.bytes,
    most: LIMITS.queue,
    oldestMs: LIMITS.oldestDays * 86_400_000,
  });
  return {
    async send(m: Message): Promise<Sent> {
      const who = m.answer ? o.who() : null;
      const before = queue.size();
      last = null;
      queue.add({
        id: newId(),
        at: new Date(o.now()).toISOString(),
        ...messageFields(m),
        ...(who ? { who } : {}),
      });
      await queue.flush(() => true);
      return queue.size() > before ? 'kept' : last === 'refused' ? 'refused' : 'sent';
    },
    /** What is still waiting. */
    flush: () => queue.flush(() => true),
    waiting: queue.size,
  };
}
export type Box = ReturnType<typeof createBox>;

// ---- What somebody signed in asked, and what we answered.

export type MessageState = 'sent' | 'working' | 'solved' | 'closed';
export interface MyMessage {
  readonly id: string;
  readonly kind: string;
  readonly game: string | null;
  readonly rating: number | null;
  readonly words: string;
  readonly state: MessageState;
  readonly unread: boolean;
  readonly at: string;
  readonly answers?: readonly {
    readonly by: 'team' | 'customer';
    readonly words: string;
    readonly at: string;
  }[];
}
const list = (v: unknown): MyMessage[] => (Array.isArray(v) ? (v as MyMessage[]) : []);

export const inbox = (transport: ApiTransport) => ({
  async all(): Promise<{ items: MyMessage[]; unread: number } | string> {
    const a = await transport.request('GET', '/account/feedback');
    return answered(a) && a.ok
      ? { items: list(a.body['items']), unread: Number(a.body['unread']) || 0 }
      : errorOf(a);
  },
  /** Reading it takes the mark away. */
  async one(id: string): Promise<MyMessage | string> {
    const a = await transport.request('GET', `/account/feedback/${id}`);
    return answered(a) && a.ok ? (a.body['item'] as MyMessage) : errorOf(a);
  },
  async reply(id: string, words: string): Promise<MyMessage | string> {
    const a = await transport.request('POST', `/account/feedback/${id}/reply`, { words });
    return answered(a) && a.ok ? (a.body['item'] as MyMessage) : errorOf(a);
  },
  async close(id: string): Promise<MyMessage | string> {
    const a = await transport.request('POST', `/account/feedback/${id}/close`, {});
    return answered(a) && a.ok ? (a.body['item'] as MyMessage) : errorOf(a);
  },
});

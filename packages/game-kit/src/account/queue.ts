/**
 * Small things that can wait: rounds of an account, usage figures. Kept on the device until the
 * server has them, sent in batches, and only when the caller says it is a good moment. Each has its
 * own number, so sending one twice counts once. Pure: storage, clock, chance and sender come in.
 */
import { isFields, listOf, readJson, timeOf, type Fields, type Store } from './keys';
import { answered, type Answer } from './transport';

export interface Queued extends Fields {
  readonly id: string;
}
export interface QueueOptions {
  readonly store: Store;
  readonly key: string;
  /** The field that says when it happened. */
  readonly when: string;
  readonly send: (items: readonly Queued[]) => Promise<Answer>;
  readonly now: () => number;
  /** 0..1 */
  readonly random: () => number;
  /** In one message. */
  readonly batch: number;
  readonly bytes: number;
  /** In the queue; the oldest go first. */
  readonly most: number;
  readonly oldestMs: number;
}
export interface Queue {
  add(item: Queued): void;
  size(): number;
  clear(): void;
  /** Sends what there is, until it is empty or the server asks for a rest. */
  flush(goOn: () => boolean): Promise<void>;
  /** When the next try makes sense, ms of the clock; 0: now. */
  nextTry(): number;
}

const FIRST_MS = 20_000;
const LONGEST_MS = 60 * 60_000;
/** Of a queue in the storage; above it the oldest half goes. */
const KEEP_BYTES = 120_000;

/** Longer and longer, and never all devices at the same moment. */
export const restMs = (failed: number, random: number): number =>
  Math.round(Math.min(LONGEST_MS, FIRST_MS * 2 ** Math.min(20, failed - 1)) * (0.5 + random / 2));

export function createQueue(o: QueueOptions): Queue {
  let failed = 0;
  let next = 0;
  let batch = o.batch;
  let sending: Promise<void> | null = null;

  /** Read anew each time: another tab adds to the same queue. */
  const load = (): Queued[] => {
    const oldest = o.now() - o.oldestMs;
    return listOf(readJson(o.store, o.key)).filter((i): i is Queued => {
      if (!isFields(i) || typeof i['id'] !== 'string') return false;
      const t = timeOf(i[o.when]);
      return t !== null && t >= oldest;
    });
  };
  function save(items: readonly Queued[]): void {
    let keep = items.slice(-o.most);
    let text = JSON.stringify(keep);
    while (text.length > KEEP_BYTES && keep.length > 1) {
      keep = keep.slice(Math.ceil(keep.length / 2));
      text = JSON.stringify(keep);
    }
    if (keep.length) o.store.setItem(o.key, text);
    else if (o.store.getItem(o.key) !== null) o.store.removeItem(o.key);
  }
  function drop(sent: readonly Queued[]): void {
    const ids = new Set(sent.map((i) => i.id));
    save(load().filter((i) => !ids.has(i.id)));
  }
  function rest(ms?: number): void {
    failed++;
    next = o.now() + (ms ?? restMs(failed, o.random()));
  }
  function take(): Queued[] {
    const out: Queued[] = [];
    let size = 20; // {"items":[]}
    for (const i of load()) {
      size += new TextEncoder().encode(JSON.stringify(i)).length + 1;
      if (out.length && (out.length >= batch || size > o.bytes)) break;
      out.push(i);
    }
    return out;
  }

  async function run(goOn: () => boolean): Promise<void> {
    while (goOn() && o.now() >= next) {
      const items = take();
      if (!items.length) return;
      const a = await o.send(items);
      if (!answered(a)) return rest();
      if (a.ok) {
        // Kept, there already, or refused for good: none of them is needed here any more.
        failed = next = 0;
        batch = o.batch;
        drop(items);
      } else if (a.status === 403) {
        return save([]); // no consent, or the server does not want any
      } else if ([400, 413, 415, 422].includes(a.status)) {
        // Something in it will never do. Smaller batches find out which one.
        if (items.length === 1) drop(items);
        else batch = Math.ceil(items.length / 2);
      } else {
        const after = Number(a.body['retryAfter']);
        return rest(after > 0 ? Math.min(after * 1000, LONGEST_MS) : undefined);
      }
    }
  }

  return {
    add: (item) => save([...load(), item]),
    size: () => load().length,
    clear: () => save([]),
    flush: (goOn) => (sending ??= run(goOn).finally(() => (sending = null))),
    nextTry: () => next,
  };
}

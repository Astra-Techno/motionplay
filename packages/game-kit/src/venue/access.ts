/**
 * Who may use the desk. Each member of staff has a PIN of their own; only a hash of it is kept
 * (PBKDF2, SHA-256, salted), and wrong tries make longer and longer waits that a reload does not
 * shorten. Nobody is asked for a name: the PIN says who it is.
 *
 * This keeps visitors out. It does not keep out somebody who opens the browser's developer tools on
 * this very device: what a page checks, a page can be made to forget.
 */
import '../zodConfig';
import { computed, readonly, ref, type Ref } from 'vue';
import { z } from 'zod';
import { createStore, defaultStore, type Store } from '../store/local';
import { cleanName } from '../players/names';
import type { Who } from './controller';
import type { DeskEventBody, Role } from './types';

export const ACCESS_KEY = 'motionplay.deskAccess.v1';
/** A PIN this short is guessed by trying, not by luck: the waits below matter more than this. */
export const ROUNDS = 310_000;
const LEAST_ROUNDS = 210_000;
export const PIN_MIN = 4;
export const PIN_MAX = 8;
export const FREE_TRIES = 5;
/** The wait after the fifth wrong PIN, the sixth, and so on. */
export const WAITS_MS = [30, 60, 120, 300, 900, 1800, 3600].map((s) => s * 1000);
/** A forgotten owner PIN: somebody must be at the device today and again a day later. */
export const RECOVERY_MS = 24 * 3600_000;
/** And not much later, or a visitor's press of last month would still open the door. */
const RECOVERY_OPEN_MS = 72 * 3600_000;
const MOST_STAFF = 20;

const schema = z.object({
  rounds: z.number().int().min(LEAST_ROUNDS).catch(ROUNDS),
  salt: z
    .string()
    .regex(/^[0-9a-f]{32}$/)
    .catch(''),
  staff: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        role: z.enum(['owner', 'operator']),
        hash: z.string().regex(/^[0-9a-f]{64}$/),
      }),
    )
    .max(MOST_STAFF)
    .catch([]),
  wrong: z.number().int().min(0).catch(0),
  until: z.number().catch(0),
  recoveryAt: z.number().nullable().catch(null),
});
type Record = z.infer<typeof schema>;
const empty: Record = {
  rounds: ROUNDS,
  salt: '',
  staff: [],
  wrong: 0,
  until: 0,
  recoveryAt: null,
};

export type PinProblem =
  'too_short' | 'too_simple' | 'taken' | 'no_name' | 'not_allowed' | 'not_kept';
export type SignIn =
  { readonly ok: true; readonly who: Who } | { readonly ok: false; readonly waitMs: number };

const hex = (bytes: Uint8Array): string =>
  [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Needs a page on https or localhost, as the camera does. */
export async function pinHash(pin: string, salt: string, rounds: number): Promise<string> {
  const text = (s: string) => new TextEncoder().encode(s);
  const key = await crypto.subtle.importKey('raw', text(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: text(salt), iterations: rounds },
    key,
    256,
  );
  return hex(new Uint8Array(bits));
}

export function pinProblem(pin: string): PinProblem | null {
  if (!new RegExp(`^\\d{${PIN_MIN},${PIN_MAX}}$`).test(pin)) return 'too_short';
  const steps = [...pin].slice(1).map((d, i) => Number(d) - Number(pin[i]));
  // 0000, 1234, 9876, 2468
  return steps.every((s) => s === steps[0]) ? 'too_simple' : null;
}

export interface AccessOptions {
  readonly store?: Store | null;
  readonly now?: () => number;
  readonly note?: (body: DeskEventBody, who: Who | null) => void;
  /** Kept a second time, beside the log: cleared browser data alone must not open the desk. */
  readonly copy?: (record: unknown) => void;
  readonly quietMs?: () => number;
  /** A test makes it quick. */
  readonly hash?: typeof pinHash;
}

export function createAccess(options: AccessOptions = {}) {
  const now = options.now ?? (() => Date.now());
  const note = options.note ?? (() => undefined);
  const hash = options.hash ?? pinHash;
  const kept = createStore<Record>(
    ACCESS_KEY,
    schema,
    empty,
    options.store === undefined ? defaultStore() : options.store,
  );
  const s = kept.state;
  const who: Ref<Who | null> = ref(null);
  let touchedAt = 0;
  const save = (change: Partial<Record>): boolean => {
    const ok = kept.set(change);
    options.copy?.(JSON.parse(JSON.stringify(s)));
    return ok;
  };
  const owners = (): number => s.staff.filter((m) => m.role === 'owner').length;
  /** A clock that was turned back must not lock the desk for a year. */
  const waitMs = (): number => Math.max(0, Math.min(s.until - now(), WAITS_MS.at(-1)!));

  async function hashed(pin: string): Promise<string> {
    if (!s.salt) save({ salt: hex(crypto.getRandomValues(new Uint8Array(16))) });
    return hash(pin, s.salt, s.rounds);
  }
  function enter(member: { name: string; role: Role }): Who {
    touchedAt = now();
    who.value = { role: member.role, name: member.name };
    return who.value;
  }

  let trying: Promise<SignIn> | null = null;
  async function tryPin(pin: string): Promise<SignIn> {
    if (waitMs() > 0) return { ok: false, waitMs: waitMs() };
    // Counted before it is looked at: closing the page meanwhile is no free try.
    const wrong = s.wrong + 1;
    const wait = WAITS_MS[Math.min(wrong - FREE_TRIES, WAITS_MS.length - 1)] ?? 0;
    save({ wrong, until: wrong >= FREE_TRIES ? now() + wait : 0 });
    const h = await hashed(pin);
    const member = s.staff.find((m) => same(m.hash, h));
    if (!member) {
      note({ kind: 'pin_refused', who: `${wrong}` }, null);
      return { ok: false, waitMs: waitMs() };
    }
    const asked = s.recoveryAt !== null && member.role === 'owner';
    save({ wrong: 0, until: 0, ...(asked ? { recoveryAt: null } : {}) });
    const me = enter(member);
    if (asked) {
      stopped.value = true;
      note({ kind: 'recovery_cancelled', who: me.name }, me);
    }
    note({ kind: 'signed_in', who: me.name }, me);
    return { ok: true, who: me };
  }
  /** An owner has just signed in and somebody had asked for a new owner PIN. */
  const stopped = ref(false);

  async function setPin(
    member: { id?: string; name: string; role: Role },
    pin: string,
  ): Promise<PinProblem | null> {
    const problem = pinProblem(pin);
    if (problem) return problem;
    const name = cleanName(member.name);
    if (!name) return 'no_name';
    const h = await hashed(pin);
    const other = s.staff.find((m) => same(m.hash, h));
    if (other && other.id !== member.id) return 'taken';
    const id = member.id ?? hex(crypto.getRandomValues(new Uint8Array(8)));
    const staff = s.staff.filter((m) => m.id !== id);
    if (staff.length >= MOST_STAFF) return 'not_allowed';
    return save({ staff: [...staff, { id, name, role: member.role, hash: h }] })
      ? null
      : 'not_kept';
  }

  return {
    /** Nobody but staff sees who works here. */
    staff: computed(() => s.staff.map(({ id, name, role }) => ({ id, name, role }))),
    who: readonly(who) as Readonly<Ref<Who | null>>,
    /** No owner yet: whoever sets the studio up chooses the first PIN. */
    needsOwner: computed(() => owners() === 0),
    waitMs,
    stopped,
    recoveryAt: computed(() => s.recoveryAt),

    async firstOwner(name: string, pin: string): Promise<PinProblem | null> {
      if (owners() > 0) return 'not_allowed';
      const problem = await setPin({ name: name || 'Owner', role: 'owner' }, pin);
      if (problem) return problem;
      const me = enter(s.staff.at(-1)!);
      note({ kind: 'pin_changed', who: me.name }, me);
      return null;
    },
    signIn(pin: string): Promise<SignIn> {
      trying ??= tryPin(pin).finally(() => (trying = null));
      return trying;
    },
    signOut(): void {
      if (!who.value) return;
      note({ kind: 'signed_out', who: who.value.name }, who.value);
      who.value = null;
      stopped.value = false;
    },
    /** A key or a touch of somebody at the desk. */
    touched(): void {
      touchedAt = now();
    },
    /** Called every few seconds: signs out after the quiet time. */
    tick(): void {
      if (who.value && now() - touchedAt >= (options.quietMs?.() ?? 300_000)) this.signOut();
    },
    /** A new member of staff, or a new PIN for one. Only the owner; everybody may change their own. */
    async setPin(
      member: { id?: string; name: string; role: Role },
      pin: string,
    ): Promise<PinProblem | null> {
      if (who.value?.role !== 'owner') return 'not_allowed';
      const was = s.staff.find((m) => m.id === member.id);
      if (was?.role === 'owner' && member.role !== 'owner' && owners() < 2) return 'not_allowed';
      const problem = await setPin(member, pin);
      if (!problem) note({ kind: 'pin_changed', who: cleanName(member.name) }, who.value);
      return problem;
    },
    remove(id: string): PinProblem | null {
      const was = s.staff.find((m) => m.id === id);
      if (who.value?.role !== 'owner' || !was) return 'not_allowed';
      if (was.role === 'owner' && owners() < 2) return 'not_allowed';
      save({ staff: s.staff.filter((m) => m.id !== id) });
      note({ kind: 'staff_removed', who: was.name }, who.value);
      return null;
    },

    askRecovery(): void {
      if (s.recoveryAt !== null && now() - s.recoveryAt < RECOVERY_OPEN_MS) return;
      save({ recoveryAt: now() });
      note({ kind: 'recovery_asked', who: '' }, null);
    },
    /** Ms until a new owner PIN may be set; null when nobody asked, or too long ago. */
    recoveryIn(): number | null {
      if (s.recoveryAt === null) return null;
      const since = now() - s.recoveryAt;
      if (since < 0 || since > RECOVERY_OPEN_MS) return null; // a clock that was turned back
      return Math.max(0, RECOVERY_MS - since);
    },
    async recover(pin: string): Promise<PinProblem | null> {
      if (this.recoveryIn() !== 0) return 'not_allowed';
      const was = s.staff.find((m) => m.role === 'owner');
      const problem = await setPin(was ?? { name: 'Owner', role: 'owner' }, pin);
      if (problem) return problem;
      save({ recoveryAt: null, wrong: 0, until: 0 });
      const me = enter(s.staff.at(-1)!);
      note({ kind: 'pin_changed', who: me.name }, me);
      return null;
    },

    /** From the second copy, when the first is gone. */
    restore(record: unknown): void {
      if (s.staff.length || !record) return;
      const good = schema.safeParse(record);
      if (good.success) kept.set(good.data);
    },
  };
}
export type Access = ReturnType<typeof createAccess>;

/** Looks at every character, so the time it takes tells nothing. */
function same(a: string, b: string): boolean {
  let different = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) different |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return different === 0;
}

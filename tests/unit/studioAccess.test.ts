import { describe, expect, it } from 'vitest';
import {
  createAccess,
  FREE_TRIES,
  pinHash,
  pinProblem,
  RECOVERY_MS,
  ROUNDS,
  WAITS_MS,
} from '../../packages/game-kit/src/venue/access';
import type { DeskEventBody } from '../../packages/game-kit/src/venue/types';

function door() {
  const kept = new Map<string, string>();
  const store = {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
  };
  const notes: string[] = [];
  let now = 1_800_000_000_000;
  /** Quick, and as different for every PIN as the real one. */
  const hash = async (pin: string, salt: string): Promise<string> =>
    [...`${salt}${pin}`.padEnd(64, '#')]
      .slice(-64)
      .map((c) => (c.charCodeAt(0) % 16).toString(16))
      .join('')
      .replace(/^.{8}/, pin.padStart(8, 'f'));
  const open = () =>
    createAccess({
      store,
      now: () => now,
      hash,
      note: (b: DeskEventBody) => void notes.push(b.kind),
      quietMs: () => 300_000,
    });
  return { kept, notes, open, pass: (ms: number) => (now += ms) };
}

describe('the PIN', () => {
  it('is salted and slow, and only its hash is kept', async () => {
    expect(ROUNDS).toBeGreaterThanOrEqual(210_000);
    // RFC 7914, section 11: PBKDF2-HMAC-SHA-256, one round.
    expect(await pinHash('passwd', 'salt', 1)).toBe(
      '55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc',
    );
    const kept = new Map<string, string>();
    const real = createAccess({
      store: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v) },
    });
    expect(await real.firstOwner('Owner', '480261')).toBeNull();
    expect([...kept.values()].join()).not.toContain('480261');
    real.signOut();
    expect(await real.signIn('480262')).toMatchObject({ ok: false });
    expect(await real.signIn('480261')).toMatchObject({ ok: true, who: { role: 'owner' } });
  });

  it('refuses what everybody tries first', () => {
    for (const pin of ['0000', '1234', '9876', '2468']) expect(pinProblem(pin)).toBe('too_simple');
    for (const pin of ['12', '', 'abcd', '123456789']) expect(pinProblem(pin)).toBe('too_short');
    expect(pinProblem('4802')).toBeNull();
  });

  it('five wrong tries, then longer and longer waits that a reload does not end', async () => {
    const d = door();
    const a = d.open();
    await a.firstOwner('Owner', '4802');
    a.signOut();
    for (let i = 1; i < FREE_TRIES; i++)
      expect(await a.signIn('1111')).toEqual({ ok: false, waitMs: 0 });
    expect(await a.signIn('1111')).toEqual({ ok: false, waitMs: WAITS_MS[0] });
    // Another page, or the same one again: it still waits, also for the right PIN.
    const b = d.open();
    expect(b.waitMs()).toBe(WAITS_MS[0]);
    expect(await b.signIn('4802')).toEqual({ ok: false, waitMs: WAITS_MS[0] });
    d.pass(WAITS_MS[0]!);
    expect(await b.signIn('1111')).toEqual({ ok: false, waitMs: WAITS_MS[1] });
    d.pass(WAITS_MS[1]!);
    expect(await b.signIn('4802')).toMatchObject({ ok: true });
    b.signOut();
    expect(await b.signIn('1111')).toEqual({ ok: false, waitMs: 0 }); // the count began again
    expect(d.notes.filter((n) => n === 'pin_refused')).toHaveLength(FREE_TRIES + 2);
  });

  it('a clock that was turned back does not lock the desk for ever', async () => {
    const d = door();
    const a = d.open();
    await a.firstOwner('Owner', '4802');
    for (let i = 0; i < FREE_TRIES; i++) await a.signIn('1111');
    d.pass(-400 * 86_400_000);
    expect(a.waitMs()).toBe(WAITS_MS.at(-1));
  });
});

describe('the staff', () => {
  it('only the owner adds and removes, and one owner always stays', async () => {
    const d = door();
    const a = d.open();
    expect(a.needsOwner.value).toBe(true);
    await a.firstOwner('Mother', '4802');
    expect(await a.firstOwner('Thief', '7391')).toBe('not_allowed');
    expect(await a.setPin({ name: 'Ravi', role: 'operator' }, '4802')).toBe('taken');
    expect(await a.setPin({ name: ' ', role: 'operator' }, '5913')).toBe('no_name');
    expect(await a.setPin({ name: 'Ravi', role: 'operator' }, '5913')).toBeNull();
    const [mother, ravi] = a.staff.value;
    expect(a.remove(mother!.id)).toBe('not_allowed');
    a.signOut();
    await a.signIn('5913');
    expect(a.who.value).toEqual({ role: 'operator', name: 'Ravi' });
    expect(await a.setPin({ name: 'Friend', role: 'owner' }, '8820')).toBe('not_allowed');
    expect(a.remove(ravi!.id)).toBe('not_allowed');
  });

  it('is signed out after the quiet minutes', async () => {
    const d = door();
    const a = d.open();
    await a.firstOwner('Owner', '4802');
    d.pass(299_000);
    a.tick();
    expect(a.who.value).not.toBeNull();
    a.touched();
    d.pass(299_000);
    a.tick();
    expect(a.who.value).not.toBeNull();
    d.pass(1000);
    a.tick();
    expect(a.who.value).toBeNull();
    expect(d.notes.at(-1)).toBe('signed_out');
  });

  it('a forgotten owner PIN needs the device today and again a day later', async () => {
    const d = door();
    const a = d.open();
    await a.firstOwner('Owner', '4802');
    a.signOut();
    expect(await a.recover('7391')).toBe('not_allowed');
    a.askRecovery();
    d.pass(RECOVERY_MS - 1000);
    expect(d.open().recoveryIn()).toBe(1000);
    expect(await a.recover('7391')).toBe('not_allowed');
    d.pass(1000);
    expect(await a.recover('7391')).toBeNull();
    a.signOut();
    expect(await a.signIn('4802')).toMatchObject({ ok: false });
    expect(await a.signIn('7391')).toMatchObject({ ok: true });
    expect(a.staff.value).toHaveLength(1);
  });

  it('the owner’s own sign-in stops a recovery somebody else asked for, and says so', async () => {
    const d = door();
    const a = d.open();
    await a.firstOwner('Owner', '4802');
    a.signOut();
    a.askRecovery();
    await a.signIn('4802');
    expect(a.stopped.value).toBe(true);
    expect(a.recoveryIn()).toBeNull();
    a.askRecovery();
    d.pass(80 * 3600_000); // nobody came back in time
    expect(a.recoveryIn()).toBeNull();
  });

  it('comes back from its second copy when the browser’s own was cleared', async () => {
    const d = door();
    const a = d.open();
    await a.firstOwner('Owner', '4802');
    const copy = JSON.parse([...d.kept.values()][0]!) as unknown;
    d.kept.clear();
    const b = d.open();
    expect(b.needsOwner.value).toBe(true);
    b.restore(copy);
    expect(b.needsOwner.value).toBe(false);
  });
});

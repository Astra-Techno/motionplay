import { describe, expect, it } from 'vitest';
import {
  createSignIn,
  digitsOf,
  freshSignIn,
  looksLikeAddress,
  readGoogleReturn,
  troubleOf,
} from '../../packages/game-kit/src/account/signIn';
import type { Answer } from '../../packages/game-kit/src/account/transport';

const answer = (status: number, body: object = {}): Answer => ({
  ok: status < 300,
  status,
  body: { ok: status < 300, ...body },
});
const sent = answer(200, { challenge: 'c1', email: 'a@b.co', expiresIn: 300, resendIn: 60 });

function signIn(over: { request?: () => Answer; verify?: (code: string) => Answer } = {}) {
  const clock = { now: 1000 };
  const asked: string[] = [];
  const done: object[] = [];
  const s = freshSignIn();
  const flow = createSignIn(s, {
    now: () => clock.now,
    request(address, link) {
      asked.push(`request ${address} ${link}`.trim());
      return Promise.resolve(over.request?.() ?? sent);
    },
    verify(challenge, code) {
      asked.push(`verify ${challenge} ${code}`);
      return Promise.resolve(over.verify?.(code) ?? answer(200, { isNew: true }));
    },
    done: (body) => void done.push(body),
  });
  const settle = () => new Promise((go) => setTimeout(go, 0));
  return { s, flow, clock, asked, done, settle };
}

describe('signing in with a code by e-mail', () => {
  it('address, six digits, in: the last digit goes on by itself', async () => {
    const { s, flow, asked, done, settle } = signIn();
    s.address = '  a@b.co ';
    await flow.submitAddress();
    expect(s).toMatchObject({ step: 'code', sentTo: 'a@b.co', trouble: '' });
    for (const code of ['1', '12', '123', '1234', '12345']) flow.setCode(code);
    await settle();
    expect(asked).toEqual(['request a@b.co']);
    flow.setCode('123456');
    await settle();
    expect(asked.at(-1)).toBe('verify c1 123456');
    expect(done).toHaveLength(1);
    expect(s.step).toBe('done');
  });

  it('looks at the address before it asks anybody', async () => {
    const { s, flow, asked } = signIn();
    for (const bad of ['', 'anu', 'a@b', 'a b@c.de', 'a@b..c', 'a@b.c,d@e.f']) {
      s.address = bad;
      await flow.submitAddress();
      expect(s.trouble).toBe('bad_address');
    }
    expect(asked).toEqual([]);
    expect(looksLikeAddress('anu.k+tv@mail.example.co.in')).toBe(true);
  });

  it('says how many tries are left, and clears the boxes', async () => {
    const { s, flow, settle } = signIn({
      verify: () => answer(422, { error: 'code_wrong', left: 2 }),
    });
    s.address = 'a@b.co';
    await flow.submitAddress();
    flow.setCode('111111');
    await settle();
    expect(s).toMatchObject({ step: 'code', trouble: 'code_wrong', left: 2, code: '' });
    flow.setCode('2');
    expect(s.trouble).toBe('');
  });

  it('knows a code that ran out, was used, or was tried too often', async () => {
    for (const [status, error] of [
      [410, 'code_expired'],
      [410, 'code_used'],
      [429, 'too_many_tries'],
      [403, 'registration_closed'],
      [403, 'suspended'],
    ] as const) {
      const { s, flow, settle } = signIn({ verify: () => answer(status, { error }) });
      s.address = 'a@b.co';
      await flow.submitAddress();
      flow.setCode('111111');
      await settle();
      expect(s).toMatchObject({ trouble: error, code: '', waiting: false });
    }
  });

  it('keeps the digits when only the connection is missing', async () => {
    let there = false;
    const { s, flow, done, settle } = signIn({
      verify: () => (there ? answer(200) : { problem: 'offline' }),
    });
    s.address = 'a@b.co';
    await flow.submitAddress();
    flow.setCode('111111');
    await settle();
    expect(s).toMatchObject({ trouble: 'offline', code: '111111' });
    there = true;
    await flow.check();
    expect(done).toHaveLength(1);
  });

  it('asks for another code only when it is time', async () => {
    const { s, flow, clock, asked } = signIn();
    s.address = 'a@b.co';
    await flow.submitAddress();
    await flow.resend();
    expect(asked).toHaveLength(1);
    clock.now += 60_000;
    await flow.resend();
    expect(asked).toHaveLength(2);
  });

  it('back and the same address again: the code that was just sent still counts', async () => {
    const { s, flow, clock, asked } = signIn();
    s.address = 'a@b.co';
    await flow.submitAddress();
    flow.otherAddress();
    expect(s.step).toBe('address');
    await flow.submitAddress();
    expect(s.step).toBe('code');
    expect(asked).toHaveLength(1);
    flow.otherAddress();
    s.address = 'other@b.co';
    await flow.submitAddress();
    expect(asked).toHaveLength(2);
    clock.now += 1;
  });

  it('too many requests: waits as long as the server says', async () => {
    const { s, flow, clock, asked } = signIn({
      request: () => answer(429, { error: 'rate_limited', retryAfter: 30 }),
    });
    s.address = 'a@b.co';
    await flow.submitAddress();
    expect(s).toMatchObject({ step: 'address', trouble: 'rate_limited', restUntil: 31_000 });
    await flow.submitAddress();
    expect(asked).toHaveLength(1);
    clock.now = 31_000;
    await flow.submitAddress();
    expect(asked).toHaveLength(2);
  });

  it('an answer that comes after somebody went back does not count', async () => {
    let answerIt: (a: Answer) => void = () => undefined;
    const s = freshSignIn();
    const flow = createSignIn(s, {
      now: () => 0,
      request: () => new Promise((go) => (answerIt = go)),
      verify: () => Promise.resolve(sent),
      done: () => undefined,
    });
    s.address = 'a@b.co';
    const first = flow.submitAddress();
    flow.otherAddress();
    answerIt(sent);
    await first;
    expect(s.step).toBe('address');
  });

  it('a Google address that was never proved gets one code, with its proof', async () => {
    const { s, flow, asked } = signIn();
    await flow.prove('a@b.co', 'proof');
    expect(asked).toEqual(['request a@b.co proof']);
    expect(s).toMatchObject({ step: 'code', trouble: 'prove_email' });
  });
});

describe('small things of a sign-in', () => {
  it('finds the digits in whatever was pasted', () => {
    expect(digitsOf('Your code is 123 456.')).toBe('123456');
    expect(digitsOf('௧௨௩-௪௫௬')).toBe('123456');
    expect(digitsOf('12345678')).toBe('123456');
    expect(digitsOf('abc')).toBe('');
  });
  it('has a word for every answer', () => {
    expect(troubleOf(answer(200))).toBe('');
    expect(troubleOf({ problem: 'timeout' })).toBe('timeout');
    expect(troubleOf({ problem: 'off' })).toBe('maintenance');
    expect(troubleOf(answer(422, { error: 'invalid', fields: { email: 'invalid' } }))).toBe(
      'bad_address',
    );
    expect(troubleOf(answer(422, { error: 'invalid', fields: { lang: 'invalid' } }))).toBe(
      'unavailable',
    );
    expect(troubleOf(answer(500, { error: 'something_new' }))).toBe('unavailable');
  });
  it('reads what the Google page came back with', () => {
    expect(readGoogleReturn('')).toBeNull();
    expect(readGoogleReturn('#camera')).toBeNull();
    expect(readGoogleReturn('#signin=ok')!.result).toBe('ok');
    expect(readGoogleReturn('#signin=prove_email&email=a%40b.co&link=x')).toEqual({
      result: 'prove_email',
      email: 'a@b.co',
      link: 'x',
    });
  });
});

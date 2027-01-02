import { describe, expect, it } from 'vitest';
import { GameSession, type BodyHint, type BodySide, type SessionView } from '../src';

class Play {
  readonly session = new GameSession({ roundMs: 10_000 });
  run(ms: number, hint: BodyHint = 'ok', raised: BodySide | null = null): SessionView {
    let v = this.session.getView();
    for (let t = 0; t < ms; t += 20) v = this.session.update({ hint, raised }, 20);
    return v;
  }
  start(): this {
    this.run(1000, 'ok', 'right');
    expect(this.run(3000).phase).toBe('playing');
    return this;
  }
}

describe('GameSession', () => {
  it('starts after a held hand and a 3-2-1 countdown', () => {
    const p = new Play();
    expect(p.run(500, 'ok', 'left')).toMatchObject({ phase: 'ready', hold: 0.5 });
    expect(p.run(500, 'ok', 'left')).toMatchObject({ phase: 'countdown', count: 3, round: 1 });
    expect(p.run(1000).count).toBe(2);
    expect(p.run(1000).count).toBe(1);
    expect(p.run(1000)).toMatchObject({ phase: 'playing', remainingMs: 10_000 });
  });

  it('ignores waves and rides out a short gap', () => {
    const p = new Play();
    for (let i = 0; i < 5; i++) {
      p.run(600, 'ok', 'right');
      expect(p.run(400)).toMatchObject({ phase: 'ready', hold: 0 });
    }
    p.run(600, 'ok', 'right');
    p.run(100);
    expect(p.run(400, 'ok', 'right').phase).toBe('countdown');
  });

  it('does not start before the player is measured', () => {
    expect(new Play().run(3000, 'stand_still', 'right').phase).toBe('ready');
  });

  it('counts a hand that is up while the player is measured, and starts right after', () => {
    const session = new GameSession({ roundMs: 10_000 });
    const run = (ms: number, hint: BodyHint, up: boolean): SessionView => {
      let v = session.getView();
      const hand = up ? ('right' as const) : null;
      const body = hint === 'ok' ? { raised: hand } : { raised: null, raising: hand };
      for (let t = 0; t < ms; t += 20) v = session.update({ hint, ...body }, 20);
      return v;
    };
    expect(run(700, 'stand_still', true)).toMatchObject({ phase: 'ready', hold: 0.7 });
    expect(run(280, 'ok', true).phase).toBe('ready');
    expect(run(40, 'ok', true).phase).toBe('countdown');
    session.reset();
    run(500, 'stand_still', false);
    expect(run(3000, 'stand_still', true)).toMatchObject({ phase: 'ready', hold: 1 });
    expect(run(20, 'ok', true).phase).toBe('countdown');
  });

  it('pauses when the player leaves and continues the same round', () => {
    const p = new Play().start();
    p.run(4000);
    expect(p.run(400, 'no_body').phase).toBe('playing');
    const left = p.run(400, 'no_body');
    expect(left.phase).toBe('paused');
    expect(p.run(60_000, 'no_body').remainingMs).toBe(left.remainingMs);
    expect(p.run(2000).phase).toBe('paused');
    p.run(1000, 'ok', 'left');
    expect(p.run(3000)).toMatchObject({
      phase: 'playing',
      round: 1,
      remainingMs: left.remainingMs,
    });
  });

  it('goes on by itself once the player is back, when the game asks for that', () => {
    const session = new GameSession({ roundMs: 10_000, autoResumeMs: 1000 });
    const run = (ms: number, hint: BodyHint, raised: BodySide | null = null) => {
      for (let t = 0; t < ms; t += 20) session.update({ hint, raised }, 20);
      return session.getView();
    };
    // Never on the start screen: a raised hand still starts a round.
    expect(run(5000, 'ok').phase).toBe('ready');
    run(1000, 'ok', 'right');
    expect(run(3000, 'ok').phase).toBe('playing');
    const left = run(2000, 'no_body');
    expect(left.phase).toBe('paused');
    // A glimpse is not enough.
    run(600, 'ok');
    run(200, 'stand_still');
    expect(run(600, 'ok').phase).toBe('paused');
    expect(run(400, 'ok').phase).toBe('countdown');
    expect(run(3000, 'ok')).toMatchObject({ phase: 'playing', round: 1 });
  });

  it('cancels the countdown when the player leaves', () => {
    const p = new Play();
    p.run(1000, 'ok', 'right');
    expect(p.run(1000, 'no_body').phase).toBe('ready');
    p.start();
    p.run(1000, 'no_body');
    p.run(1000, 'ok');
    p.run(1000, 'ok', 'right');
    expect(p.run(1000, 'step_back').phase).toBe('paused');
  });

  it('allows a short new measurement while playing, but not a long one', () => {
    const p = new Play().start();
    expect(p.run(1500, 'stand_still').phase).toBe('playing');
    p.run(100);
    expect(p.run(3000, 'stand_still').phase).toBe('paused');
  });

  it('needs the hand to come down before playing again', () => {
    const p = new Play().start();
    expect(p.run(12_000, 'ok', 'right').phase).toBe('finished');
    p.run(300);
    expect(p.run(1000, 'ok', 'right')).toMatchObject({
      phase: 'countdown',
      round: 2,
      remainingMs: 10_000,
    });
  });

  it('does not lose the round to a frozen tab, and can be ended or reset', () => {
    const p = new Play().start();
    expect(p.session.update({ hint: 'ok', raised: null }, 30_000).remainingMs).toBe(9750);
    p.session.finish();
    expect(p.session.getView().phase).toBe('finished');
    p.session.reset();
    expect(p.session.getView()).toMatchObject({ phase: 'ready', remainingMs: 10_000 });
  });

  it('can end a paused round that nobody came back to, but not one that has not begun', () => {
    const p = new Play().start();
    expect(p.run(1000, 'no_body').phase).toBe('paused');
    p.session.finish();
    expect(p.session.getView().phase).toBe('finished');
    const q = new Play();
    q.session.finish();
    expect(q.session.getView().phase).toBe('ready');
    q.run(1000, 'ok', 'right');
    q.session.finish();
    expect(q.session.getView().phase).toBe('countdown');
  });

  it('counts nothing while the player is in doubt, and pauses after about a second', () => {
    const p = new Play().start();
    const doubt = (ms: number, hint: BodyHint = 'ok'): SessionView => {
      let v = p.session.getView();
      for (let t = 0; t < ms; t += 20)
        v = p.session.update({ hint, raised: null }, 20, false, true);
      return v;
    };
    const before = p.run(1000).remainingMs;
    expect(doubt(1000)).toMatchObject({ phase: 'playing', remainingMs: before });
    expect(p.run(20).remainingMs).toBe(before - 20);
    // Measured again at once (the phone was turned): that may take longer before it is a pause.
    expect(doubt(2000, 'stand_still')).toMatchObject({ phase: 'playing' });
    p.run(20);
    expect(doubt(1300)).toMatchObject({ phase: 'paused', remainingMs: before - 40, round: 1 });
  });
});

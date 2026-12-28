import { describe, expect, it } from 'vitest';
import {
  parseNativeMessage,
  type UpdateMessage,
} from '../../packages/game-kit/src/input/nativeApp';
import { builtOn, describeUpdate, updateNotice } from '../../packages/game-kit/src/update/words';

const HERE = 1798313700; // 27 Dec 2026, 1:05 am in India
const NEW = 1798400100;
const MB = 1024 * 1024;
const msg = (over: Partial<UpdateMessage> = {}): UpdateMessage => ({
  t: 'update',
  state: 'none',
  here: HERE,
  test: false,
  ...over,
});
const offer = { build: NEW, newer: true, size: 41 * MB, done: 0 };
const say = (m: UpdateMessage | null) => describeUpdate(m, 'Asia/Kolkata');

describe('update messages from the app', () => {
  it('reads an offer, and leaves out what makes no sense', () => {
    expect(
      parseNativeMessage(
        `{"t":"update","state":"none","here":${HERE},"test":false,"build":${NEW},"newer":true,"size":42448497,"done":4,"problem":"broke"}`,
      ),
    ).toEqual({
      t: 'update',
      state: 'none',
      here: HERE,
      test: false,
      build: NEW,
      newer: true,
      size: 42448497,
      done: 4,
      problem: 'broke',
    });
    expect(parseNativeMessage({ t: 'update', state: 'off' })).toEqual({
      t: 'update',
      state: 'off',
      here: 0,
      test: false,
    });
    expect(parseNativeMessage({ t: 'update', state: 'hacked' })).toBeNull();
    expect(
      parseNativeMessage({ t: 'update', state: 'none', build: 5, newer: true, problem: 'x' }),
    ).toEqual(msg({ here: 0 })); // no size: nothing to offer
    // "stopped" is the player's own wish, not a problem to show.
    expect(parseNativeMessage({ t: 'update', state: 'none', problem: 'stopped' })).toEqual(
      msg({ here: 0 }),
    );
  });
});

describe('what the update page says', () => {
  it('says when a version was made', () => {
    expect(builtOn(HERE, 'Asia/Kolkata')).toMatch(/^27 Dec, 1:05\s?am$/i);
  });

  it('offers a newer app, in one press', () => {
    const w = say(msg(offer));
    expect(w.title).toBe('A new MotionPlay is ready');
    expect(w.text).toContain('41 MB');
    expect(w.button).toEqual({ label: 'Update now', ask: 'get' });
    expect(say(msg()).title).toBe('You have the newest version');
  });

  it('brings a test app back to the main one, older or not', () => {
    const older = say(msg({ ...offer, build: HERE - 3600, newer: false, test: true }));
    expect(older.title).toBe('You are on a test app');
    expect(older.button).toEqual({ label: 'Get the main app', ask: 'get' });
    expect(say(msg({ ...offer, test: true })).title).toBe('A newer main app is ready');
  });

  it('gives every problem words and a way on', () => {
    for (const problem of [
      'offline',
      'page',
      'broke',
      'changed',
      'wrong',
      'space',
      'notInstalled',
      'noInstaller',
      'noSettings',
    ] as const) {
      for (const state of ['none', 'ready', 'allow'] as const) {
        const w = say(msg({ ...offer, state, problem }));
        expect(w.trouble, problem).toBeTruthy();
        expect(w.button.ask, problem).toBeTruthy();
      }
    }
    const offline = say(msg({ problem: 'offline' }));
    expect(offline.trouble).toContain('Every game works without it');
    expect(offline.button.ask).toBe('lookNow');
    expect(say(msg({ ...offer, done: 9 * MB, problem: 'broke' })).button.label).toBe('Continue');
  });

  it('waits without a button to press while it works', () => {
    expect(say(null).button.ask).toBeUndefined();
    for (const state of ['looking', 'getting', 'checking'] as const)
      expect(say(msg({ ...offer, state })).button.ask).toBeUndefined();
    const half = say(msg({ ...offer, state: 'getting', done: 20.5 * MB }));
    expect(half.progress).toBeCloseTo(0.5);
    expect(half.text).toBe('21 of 41 MB');
  });

  it('puts a button in the menu only for a newer app', () => {
    expect(updateNotice(null)).toBeNull();
    expect(updateNotice(msg())).toBeNull();
    expect(updateNotice(msg({ problem: 'offline' }))).toBeNull();
    expect(updateNotice(msg({ ...offer, newer: false, test: true }))).toBeNull();
    expect(updateNotice(msg(offer))).toBe('Update ready');
    expect(updateNotice(msg({ ...offer, state: 'getting', done: 10.25 * MB }))).toBe(
      'Updating 25%',
    );
  });
});

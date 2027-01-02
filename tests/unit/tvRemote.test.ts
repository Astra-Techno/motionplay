// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EXIT_CONFIRM_WORDS,
  TIZEN_REMOTE_KEYS,
  TV_EXIT_EVENT,
  TV_REMOTE_EVENT,
  exitTvApp,
  installTvRemoteKeys,
  isTextEntryTarget,
  isTvBackKey,
  registerTizenRemoteKeys,
  tvRemoteAction,
  type TvKeyEvent,
  type TvRemoteOptions,
  type TvRemoteTarget,
} from '../../packages/game-kit/src/input/tvRemote';

describe('tv remote key mapping', () => {
  it('maps LG Back, Samsung Return and Escape to back', () => {
    expect(tvRemoteAction({ keyCode: 461 })).toBe('back');
    expect(tvRemoteAction({ keyCode: 10009 })).toBe('back');
    expect(tvRemoteAction({ key: 'Escape' })).toBe('back');
    expect(tvRemoteAction({ key: 'GoBack' })).toBe('back');
    expect(isTvBackKey({ keyCode: 461 })).toBe(true);
    expect(isTvBackKey({ keyCode: 10009 })).toBe(true);
    expect(isTvBackKey({ key: 'Escape' })).toBe(false); // screens already handle it
  });

  it('never treats Backspace as back', () => {
    expect(tvRemoteAction({ key: 'Backspace', keyCode: 8 })).toBeNull();
    expect(isTvBackKey({ key: 'Backspace', keyCode: 8 })).toBe(false);
  });

  it('maps the colour keys by code and by Samsung name', () => {
    expect([403, 404, 405, 406].map((keyCode) => tvRemoteAction({ keyCode }))).toEqual([
      'colour-red',
      'colour-green',
      'colour-yellow',
      'colour-blue',
    ]);
    expect(tvRemoteAction({ key: 'ColorF0Red' })).toBe('colour-red');
    expect(tvRemoteAction({ key: 'ColorF3Blue' })).toBe('colour-blue');
  });

  it('maps media keys by code and by name', () => {
    expect(tvRemoteAction({ keyCode: 415 })).toBe('media-play');
    expect(tvRemoteAction({ keyCode: 19 })).toBe('media-pause');
    expect(tvRemoteAction({ keyCode: 413 })).toBe('media-stop');
    expect(tvRemoteAction({ keyCode: 412 })).toBe('media-rewind');
    expect(tvRemoteAction({ keyCode: 417 })).toBe('media-fast-forward');
    expect(tvRemoteAction({ keyCode: 10232 })).toBe('media-previous');
    expect(tvRemoteAction({ keyCode: 10233 })).toBe('media-next');
    expect(tvRemoteAction({ key: 'MediaPlayPause' })).toBe('media-play-pause');
  });

  it('leaves arrows, OK and ordinary keys alone', () => {
    for (const keyCode of [13, 37, 38, 39, 40, 48]) {
      expect(tvRemoteAction({ keyCode })).toBeNull();
    }
    expect(tvRemoteAction({ key: 'Enter' })).toBeNull();
    expect(tvRemoteAction({})).toBeNull();
  });

  it('knows a text box from a button', () => {
    expect(isTextEntryTarget({ tagName: 'INPUT', type: 'text' })).toBe(true);
    expect(isTextEntryTarget({ tagName: 'INPUT', type: 'password' })).toBe(true);
    expect(isTextEntryTarget({ tagName: 'TEXTAREA' })).toBe(true);
    expect(isTextEntryTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
    expect(isTextEntryTarget({ tagName: 'INPUT', type: 'checkbox' })).toBe(false);
    expect(isTextEntryTarget({ tagName: 'BUTTON' })).toBe(false);
    expect(isTextEntryTarget(null)).toBe(false);
  });
});

class FakeTarget implements TvRemoteTarget {
  listeners = new Set<(e: TvKeyEvent) => void>();
  dispatched: Event[] = [];
  historyBacks = 0;
  location = { pathname: '/play/skybound' };
  history = {
    back: () => {
      this.historyBacks++;
    },
  };
  addEventListener(_type: 'keydown', fn: (e: TvKeyEvent) => void): void {
    this.listeners.add(fn);
  }
  removeEventListener(_type: 'keydown', fn: (e: TvKeyEvent) => void): void {
    this.listeners.delete(fn);
  }
  dispatchEvent(event: Event): boolean {
    this.dispatched.push(event);
    return true;
  }
  press(partial: Partial<TvKeyEvent>): TvKeyEvent {
    const e: TvKeyEvent = {
      defaultPrevented: false,
      preventDefault() {
        (this as { defaultPrevented: boolean }).defaultPrevented = true;
      },
      stopPropagation: vi.fn(),
      ...partial,
    };
    for (const fn of [...this.listeners]) fn(e);
    return e;
  }
}

function setup(options: TvRemoteOptions = {}) {
  const target = new FakeTarget();
  const sentKeys: string[] = [];
  let escapeClaimed = false;
  const uninstall = installTvRemoteKeys({
    target,
    scope: {},
    dispatchKey: (key) => {
      sentKeys.push(key);
      return key === 'Escape' ? escapeClaimed : false;
    },
    ...options,
  });
  return {
    target,
    sentKeys,
    uninstall,
    claimEscape: () => {
      escapeClaimed = true;
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('tv remote handler', () => {
  it('hands TV Back to the screen as Escape first (menu closes as today)', () => {
    const onBack = vi.fn(() => true);
    const h = setup({ onBack });
    h.claimEscape();
    const e = h.target.press({ keyCode: 461 });
    expect(h.sentKeys).toEqual(['Escape']);
    expect(onBack).not.toHaveBeenCalled();
    expect(h.target.historyBacks).toBe(0);
    expect(e.defaultPrevented).toBe(true);
    h.uninstall();
  });

  it('falls to the page hook, then to history back', () => {
    const onBack = vi.fn(() => false);
    const h = setup({ onBack });
    h.target.press({ keyCode: 10009 });
    expect(onBack).toHaveBeenCalledOnce();
    expect(h.target.historyBacks).toBe(1);
    h.uninstall();

    const claimed = setup({ onBack: () => true });
    claimed.target.press({ keyCode: 461 });
    expect(claimed.target.historyBacks).toBe(0);
    claimed.uninstall();
  });

  it('asks before leaving at the root screen, in both languages', () => {
    const onExitRequest = vi.fn();
    const h = setup({ isAtRoot: () => true, onExitRequest });
    h.target.press({ keyCode: 10009 });
    expect(onExitRequest).toHaveBeenCalledOnce();
    expect(h.target.historyBacks).toBe(0);
    expect(EXIT_CONFIRM_WORDS.en.title).toContain('MoveNWow');
    expect(EXIT_CONFIRM_WORDS.ta.stay.length).toBeGreaterThan(0);
    h.uninstall();
  });

  it('announces the exit request as an event when no hook is set', () => {
    const h = setup({ isAtRoot: () => true });
    h.target.press({ keyCode: 461 });
    expect(h.target.dispatched.map((e) => e.type)).toEqual([TV_EXIT_EVENT]);
    h.uninstall();
  });

  it('leaves Backspace and modified/repeated keys untouched', () => {
    const onBack = vi.fn(() => true);
    const h = setup({ onBack });
    const inText = { tagName: 'INPUT', type: 'text' };
    const e = h.target.press({ key: 'Backspace', keyCode: 8, target: inText });
    expect(e.defaultPrevented).toBe(false);
    h.target.press({ keyCode: 461, repeat: true });
    h.target.press({ keyCode: 461, ctrlKey: true });
    h.target.press({ keyCode: 461, defaultPrevented: true });
    expect(onBack).not.toHaveBeenCalled();
    expect(h.sentKeys).toEqual([]);
    h.uninstall();
  });

  it('watches Escape at the root only when no screen claimed it', () => {
    vi.useFakeTimers();
    const onExitRequest = vi.fn();
    const h = setup({ isAtRoot: () => true, onExitRequest });
    const claimed = h.target.press({ key: 'Escape' });
    (claimed as { defaultPrevented: boolean }).defaultPrevented = true; // a menu closed
    vi.runAllTimers();
    expect(onExitRequest).not.toHaveBeenCalled();
    h.target.press({ key: 'Escape' });
    vi.runAllTimers();
    expect(onExitRequest).toHaveBeenCalledOnce();
    h.uninstall();
  });

  it('routes colour keys to the hook, else announces them', () => {
    const onAction = vi.fn(() => true);
    const h = setup({ onAction });
    const e = h.target.press({ keyCode: 403 });
    expect(onAction).toHaveBeenCalledWith('colour-red');
    expect(e.defaultPrevented).toBe(true);
    h.uninstall();

    const bare = setup();
    bare.target.press({ keyCode: 406 });
    expect(bare.target.dispatched.map((ev) => ev.type)).toEqual([TV_REMOTE_EVENT]);
    expect((bare.target.dispatched[0] as CustomEvent).detail).toEqual({
      action: 'colour-blue',
    });
    bare.uninstall();
  });

  it('hands unclaimed media keys to the screen by name', () => {
    const h = setup();
    h.target.press({ key: 'MediaPlayPause', keyCode: 10252 });
    expect(h.sentKeys).toEqual(['MediaPlayPause']);
    h.uninstall();
  });

  it('uninstalls cleanly', () => {
    const h = setup();
    h.uninstall();
    h.uninstall();
    expect(h.target.listeners.size).toBe(0);
    h.target.press({ keyCode: 461 });
    expect(h.sentKeys).toEqual([]);
  });
});

describe('tizen registration and exit', () => {
  it('registers the colour/media keys in one batch when tizen is there', () => {
    const registerKeyBatch = vi.fn();
    const scope = { tizen: { tvinputdevice: { registerKeyBatch } } };
    expect(registerTizenRemoteKeys(scope)).toEqual([...TIZEN_REMOTE_KEYS]);
    expect(registerKeyBatch).toHaveBeenCalledWith([...TIZEN_REMOTE_KEYS]);
    expect(TIZEN_REMOTE_KEYS).toContain('ColorF0Red');
    expect(TIZEN_REMOTE_KEYS).not.toContain('Return');
  });

  it('falls back to one-by-one and survives unknown keys', () => {
    const registerKey = vi.fn((key: string) => {
      if (key === 'MediaRecord') throw new Error('no such key');
    });
    const scope = {
      tizen: {
        tvinputdevice: {
          registerKeyBatch: () => {
            throw new Error('batch failed');
          },
          registerKey,
        },
      },
    };
    const done = registerTizenRemoteKeys(scope);
    expect(done).toContain('ColorF0Red');
    expect(done).not.toContain('MediaRecord');
  });

  it('does nothing without tizen', () => {
    expect(registerTizenRemoteKeys({})).toEqual([]);
    expect(registerTizenRemoteKeys(null)).toEqual([]);
  });

  it('exits through tizen, else window.close, else stays', () => {
    const exit = vi.fn();
    expect(exitTvApp({ tizen: { application: { getCurrentApplication: () => ({ exit }) } } })).toBe(
      true,
    );
    expect(exit).toHaveBeenCalledOnce();
    const close = vi.fn();
    expect(exitTvApp({ close })).toBe(true);
    expect(close).toHaveBeenCalledOnce();
    expect(exitTvApp({})).toBe(false);
  });
});

describe('tv remote handler in a real page', () => {
  const press = (keyCode: number): KeyboardEvent => {
    const e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true });
    Object.defineProperty(e, 'keyCode', { value: keyCode });
    (document.activeElement ?? document.body).dispatchEvent(e);
    return e;
  };

  it('LG Back closes an open menu through its Escape handler, and only that', () => {
    document.body.innerHTML = '<button id="menu">Home</button>';
    let menuOpen = true;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && menuOpen) {
        menuOpen = false;
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    const onBack = vi.fn(() => true);
    const uninstall = installTvRemoteKeys({ scope: {}, onBack });
    document.getElementById('menu')!.focus();
    const e = press(461);
    expect(menuOpen).toBe(false);
    expect(onBack).not.toHaveBeenCalled();
    expect(e.defaultPrevented).toBe(true);
    uninstall();
    window.removeEventListener('keydown', onKey);
  });

  it('Back while typing first leaves the text box, without leaving the page', () => {
    document.body.innerHTML = '<input id="name" value="Anu" />';
    const box = document.getElementById('name') as HTMLInputElement;
    let typing = true;
    box.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') typing = false;
    });
    const onBack = vi.fn(() => true);
    const uninstall = installTvRemoteKeys({ scope: {}, onBack });
    box.focus();
    press(10009);
    expect(typing).toBe(false);
    expect(onBack).not.toHaveBeenCalled();
    // Backspace in the box is still just editing: nothing is prevented.
    const e = new KeyboardEvent('keydown', {
      key: 'Backspace',
      bubbles: true,
      cancelable: true,
    });
    box.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
    uninstall();
  });
});

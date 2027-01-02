/**
 * The TV remote's extra keys: Back/Return, the four colour keys and the media
 * keys, as one semantic layer over the key codes LG webOS and Samsung Tizen
 * deliver.
 *
 * Back means what Escape already means in this app (close the menu or panel
 * that is open): a TV Back press is first handed to the screen as an Escape
 * key, so every existing Escape handler keeps working unchanged. Only when
 * nothing took it does the layer act itself — the page's `onBack` hook, then
 * history back, and at the root screen the exit-confirmation hook (Samsung's
 * Return-key policy, and LG's Home behaviour) instead of leaving at once.
 *
 * Backspace is never Back: it edits text, and in a text box it must keep
 * doing only that. Plain Escape is left to the existing handlers too; the
 * layer only watches whether they took it, for the root exit hook.
 *
 * Colour and media keys go to `onAction`; unclaimed media keys are handed to
 * the screen as their usual key names (exhibition mode already listens for
 * MediaPlayPause), and anything still unclaimed is announced as a
 * `movenwow:tv-remote` event. On Tizen the colour/media keys only arrive
 * after `tizen.tvinputdevice.registerKeyBatch`, which installing does when
 * the API is there (the packaged shell must also declare the
 * `http://tizen.org/privilege/tv.inputdevice` privilege).
 */

export type TvRemoteAction =
  | 'back'
  | 'colour-red'
  | 'colour-green'
  | 'colour-yellow'
  | 'colour-blue'
  | 'media-play'
  | 'media-pause'
  | 'media-play-pause'
  | 'media-stop'
  | 'media-record'
  | 'media-rewind'
  | 'media-fast-forward'
  | 'media-previous'
  | 'media-next';

/** The parts of a keyboard event the mapping reads. */
export interface TvKeyLike {
  readonly key?: string;
  readonly code?: string;
  readonly keyCode?: number;
  readonly which?: number;
}

/**
 * Key codes both brands share (colour 403-406, media 412-417/19), LG Back
 * 461 and Samsung Return 10009. 8 (Backspace) is deliberately absent.
 */
const BY_CODE: Readonly<Record<number, TvRemoteAction>> = {
  19: 'media-pause',
  403: 'colour-red',
  404: 'colour-green',
  405: 'colour-yellow',
  406: 'colour-blue',
  412: 'media-rewind',
  413: 'media-stop',
  415: 'media-play',
  416: 'media-record',
  417: 'media-fast-forward',
  461: 'back', // LG webOS Back
  10009: 'back', // Samsung Tizen Return
  10232: 'media-previous', // Samsung MediaTrackPrevious
  10233: 'media-next', // Samsung MediaTrackNext
  176: 'media-next', // LG next track on conventional remotes
  177: 'media-previous', // LG previous track
};

/** Key names: the standard media names, Samsung's colour names, back aliases. */
const BY_NAME: Readonly<Record<string, TvRemoteAction>> = {
  Escape: 'back',
  GoBack: 'back',
  BrowserBack: 'back',
  XF86Back: 'back',
  ColorF0Red: 'colour-red',
  ColorF1Green: 'colour-green',
  ColorF2Yellow: 'colour-yellow',
  ColorF3Blue: 'colour-blue',
  MediaPlay: 'media-play',
  MediaPause: 'media-pause',
  MediaPlayPause: 'media-play-pause',
  MediaStop: 'media-stop',
  MediaRecord: 'media-record',
  MediaRewind: 'media-rewind',
  MediaFastForward: 'media-fast-forward',
  MediaTrackPrevious: 'media-previous',
  MediaTrackNext: 'media-next',
};

/** The key name a media action is handed to the screen as, when unclaimed. */
const MEDIA_KEY_NAME: Partial<Record<TvRemoteAction, string>> = {
  'media-play': 'MediaPlay',
  'media-pause': 'MediaPause',
  'media-play-pause': 'MediaPlayPause',
  'media-stop': 'MediaStop',
  'media-record': 'MediaRecord',
  'media-rewind': 'MediaRewind',
  'media-fast-forward': 'MediaFastForward',
  'media-previous': 'MediaTrackPrevious',
  'media-next': 'MediaTrackNext',
};

/** What a key press means on a TV remote, or null when it is not one of ours. */
export function tvRemoteAction(e: TvKeyLike): TvRemoteAction | null {
  const named = e.key !== undefined ? BY_NAME[e.key] : undefined;
  if (named) return named;
  const code = e.keyCode ?? e.which;
  return code !== undefined ? (BY_CODE[code] ?? null) : null;
}

/**
 * A Back/Return key from the remote itself (not Escape, which the screens
 * already handle, and never Backspace).
 */
export function isTvBackKey(e: TvKeyLike): boolean {
  return tvRemoteAction(e) === 'back' && e.key !== 'Escape';
}

/** Input types that are buttons and pickers, not places text is typed. */
const NOT_TEXT = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
]);

/** True while the key would land in a text box (Backspace must stay editing). */
export function isTextEntryTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as {
    tagName?: unknown;
    type?: unknown;
    isContentEditable?: unknown;
    contentEditable?: unknown;
  };
  if (el.isContentEditable === true || el.contentEditable === 'true') return true;
  if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
  return el.tagName === 'INPUT' && !NOT_TEXT.has(String(el.type ?? 'text').toLowerCase());
}

/** Announced for a colour/media key nobody claimed; detail is `{ action }`. */
export const TV_REMOTE_EVENT = 'movenwow:tv-remote';
/** Announced for Back at the root screen when no `onExitRequest` hook is set. */
export const TV_EXIT_EVENT = 'movenwow:tv-exit-request';

/** The root-screen exit confirmation, in the app's two languages. */
export const EXIT_CONFIRM_WORDS: Readonly<
  Record<'en' | 'ta', { readonly title: string; readonly stay: string; readonly exit: string }>
> = {
  en: { title: 'Close MoveNWow?', stay: 'Keep playing', exit: 'Close' },
  ta: { title: 'MoveNWow-ஐ மூடவா?', stay: 'தொடர்ந்து விளையாடு', exit: 'மூடு' },
};

/**
 * The keys Tizen must be asked for before they arrive (Samsung's names).
 * Return (10009) and the arrows/OK always arrive and are not registered.
 */
export const TIZEN_REMOTE_KEYS: readonly string[] = [
  'ColorF0Red',
  'ColorF1Green',
  'ColorF2Yellow',
  'ColorF3Blue',
  'MediaPlay',
  'MediaPause',
  'MediaStop',
  'MediaRecord',
  'MediaRewind',
  'MediaFastForward',
  'MediaTrackPrevious',
  'MediaTrackNext',
];

interface TizenInputDevice {
  registerKeyBatch?: (keys: string[]) => void;
  registerKey?: (key: string) => void;
}

/**
 * Asks Tizen for the colour/media keys, when `window.tizen` is there.
 * Returns the key names registered; a TV without the API (or a shell without
 * the privilege) simply gets none and Back/arrows/OK still work.
 */
export function registerTizenRemoteKeys(scope: unknown = globalThis): readonly string[] {
  const device = (scope as { tizen?: { tvinputdevice?: TizenInputDevice } } | null)?.tizen
    ?.tvinputdevice;
  if (!device) return [];
  const keys = [...TIZEN_REMOTE_KEYS];
  try {
    if (device.registerKeyBatch) {
      device.registerKeyBatch(keys);
      return keys;
    }
  } catch {
    // One name this model does not know can fail the batch: ask one by one.
  }
  const done: string[] = [];
  for (const key of keys) {
    try {
      device.registerKey?.(key);
      done.push(key);
    } catch {
      /* this remote has no such key */
    }
  }
  return done;
}

/**
 * Leaves the app the way the platform expects: Tizen's application exit in a
 * packaged shell, else closing the window (webOS packaged apps). Returns
 * false when neither was available, so the caller can just stay.
 */
export function exitTvApp(scope: unknown = globalThis): boolean {
  const s = scope as {
    tizen?: { application?: { getCurrentApplication?: () => { exit?: () => void } } };
    close?: () => void;
  } | null;
  try {
    const app = s?.tizen?.application?.getCurrentApplication?.();
    if (app?.exit) {
      app.exit();
      return true;
    }
  } catch {
    /* not a packaged Tizen app */
  }
  try {
    if (s?.close) {
      s.close();
      return true;
    }
  } catch {
    /* a browser tab the page did not open */
  }
  return false;
}

/** A keydown as the handler reads it (a real KeyboardEvent fits). */
export interface TvKeyEvent extends TvKeyLike {
  readonly target?: unknown;
  readonly repeat?: boolean;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
  readonly defaultPrevented?: boolean;
  preventDefault(): void;
  stopPropagation(): void;
}

/** Where keys are listened for; `window` in the app, a fake in tests. */
export interface TvRemoteTarget {
  addEventListener(
    type: 'keydown',
    listener: (e: TvKeyEvent) => void,
    options?: { capture?: boolean },
  ): void;
  removeEventListener(
    type: 'keydown',
    listener: (e: TvKeyEvent) => void,
    options?: { capture?: boolean },
  ): void;
  dispatchEvent?(event: Event): boolean;
  readonly history?: { back(): void };
  readonly location?: { readonly pathname: string };
}

export interface TvRemoteOptions {
  /** Defaults to `window`. */
  readonly target?: TvRemoteTarget;
  /** Where `window.tizen` is looked for. Defaults to the global scope. */
  readonly scope?: unknown;
  /** False to skip asking Tizen for the colour/media keys. */
  readonly registerKeys?: boolean;
  /**
   * Back that no open menu/panel took (the synthetic Escape was unclaimed).
   * Return true when the screen handled it itself (opened its menu, closed
   * its dialog, stepped back inside the page).
   */
  readonly onBack?: () => boolean | void;
  /** A colour or media key. Return true when the screen handled it. */
  readonly onAction?: (action: TvRemoteAction) => boolean | void;
  /** Back at the root screen: show the exit confirmation. */
  readonly onExitRequest?: () => void;
  /** Is this the root screen? Defaults to the path being `/`. */
  readonly isAtRoot?: () => boolean;
  /** Leaving a non-root screen. Defaults to `history.back()`. */
  readonly historyBack?: () => void;
  /**
   * Hands a key to the screen as a keydown; returns true when a handler
   * claimed it (preventDefault). Defaults to dispatching a real KeyboardEvent
   * from the focused element, so existing Escape/media handlers see it.
   */
  readonly dispatchKey?: (key: string) => boolean;
}

/** Keys this layer itself dispatched; never handled again (no loops). */
const synthetic = new WeakSet<object>();

function defaultDispatchKey(target: TvRemoteTarget): (key: string) => boolean {
  return (key) => {
    if (typeof KeyboardEvent === 'undefined') return false;
    const event = new KeyboardEvent('keydown', {
      key,
      code: key,
      bubbles: true,
      cancelable: true,
    });
    synthetic.add(event);
    const focused =
      typeof document !== 'undefined' && document.activeElement instanceof Element
        ? document.activeElement
        : null;
    // Claimed means preventDefault, or a handler that kept the key to itself
    // (a text box closing on Escape stops it travelling further).
    let reached = false;
    const watch = (e: TvKeyEvent): void => {
      if ((e as unknown) === event) reached = true;
    };
    if ((!focused || focused === document.body) && !target.dispatchEvent) return false;
    target.addEventListener('keydown', watch);
    try {
      if (focused && focused !== document.body) focused.dispatchEvent(event);
      else target.dispatchEvent?.(event);
    } finally {
      target.removeEventListener('keydown', watch);
    }
    return event.defaultPrevented || !reached;
  };
}

function announce(target: TvRemoteTarget, name: string, detail: unknown): void {
  if (!target.dispatchEvent || typeof CustomEvent === 'undefined') return;
  target.dispatchEvent(new CustomEvent(name, { detail }));
}

/**
 * Installs the remote layer and returns its uninstaller. Safe on any device:
 * on a desktop only the root-exit watch on Escape does anything, and colour/
 * media keys a keyboard sends are passed on as before when unclaimed.
 */
export function installTvRemoteKeys(options: TvRemoteOptions = {}): () => void {
  const target =
    options.target ?? (typeof window !== 'undefined' ? (window as TvRemoteTarget) : null);
  if (!target) return () => undefined;
  if (options.registerKeys !== false) registerTizenRemoteKeys(options.scope ?? globalThis);
  const dispatchKey = options.dispatchKey ?? defaultDispatchKey(target);
  const isAtRoot =
    options.isAtRoot ??
    (() =>
      (target.location?.pathname ?? (typeof location !== 'undefined' ? location.pathname : '/')) ===
      '/');
  const historyBack = options.historyBack ?? (() => target.history?.back());

  const exitRequest = (): void => {
    if (options.onExitRequest) options.onExitRequest();
    else announce(target, TV_EXIT_EVENT, { words: EXIT_CONFIRM_WORDS });
  };

  const onKey = (e: TvKeyEvent): void => {
    if (synthetic.has(e) || e.defaultPrevented || e.repeat) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const action = tvRemoteAction(e);
    if (!action) return; // Backspace included: it only ever edits text.

    if (action === 'back' && e.key === 'Escape') {
      // The screens' own Escape handlers run first; only an unclaimed Escape
      // at the root screen asks about leaving. Nothing is prevented here.
      if (isAtRoot()) {
        setTimeout(() => {
          if (!e.defaultPrevented) exitRequest();
        }, 0);
      }
      return;
    }

    let handled = false;
    if (action === 'back') {
      // Close whatever is open, exactly as Escape does today. In a text box
      // this is also the first step back (the box's own Escape handler).
      handled = dispatchKey('Escape');
      if (!handled && options.onBack?.()) handled = true;
      if (!handled) {
        if (isAtRoot()) exitRequest();
        else historyBack();
        handled = true;
      }
    } else {
      if (options.onAction?.(action)) handled = true;
      const keyName = MEDIA_KEY_NAME[action];
      if (!handled && keyName) handled = dispatchKey(keyName);
      if (!handled) announce(target, TV_REMOTE_EVENT, { action });
      // Colour/media keys are the app's while it is in front: never let the
      // TV also act on them (channel banners, its own player).
      handled = true;
    }
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // Capture, so a text box that keeps every key to itself (the name inputs
  // stopPropagation) cannot swallow TV Back before it is translated to the
  // Escape that box already understands. Screens' own capture handlers
  // registered earlier still run first and can claim the key.
  target.addEventListener('keydown', onKey, { capture: true });
  let installed = true;
  return () => {
    if (!installed) return;
    installed = false;
    target.removeEventListener('keydown', onKey, { capture: true });
  };
}

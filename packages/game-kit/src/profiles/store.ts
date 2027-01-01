/**
 * Who plays now, and how they want to play. One list at a time: the players of this device, or,
 * while an account is signed in, the account's own. In a hall or a studio there are none: a visitor
 * is a guest, and the players of the family are neither shown nor touched.
 *
 * The wishes of whoever plays now are the live ones (`playStyle`, Moti's voice, the sound switch),
 * so a level changed inside a game is theirs too. Everybody else's wait here until their turn.
 */
import { reactive, readonly, watch } from 'vue';
import { z } from 'zod';
import type { Avatar } from '../account/players';
import { lookForAccounts } from '../account/door';
import { exhibition } from '../exhibition/store';
import { readMuted, saveMuted } from '../game/sounds';
import { resetPlayer } from '../player/store';
import { changeStyle, defaultStyle, playStyle } from '../player/style';
import { createStore, defaultStore, type Store } from '../store/local';
import { voiceSettings } from '../voice/settings';
import {
  GUEST_ID,
  MOST_PLAYERS,
  checkProfiles,
  defaultSound,
  sameStyle,
  startStyle,
  wishesSchema,
  type Age,
  type Profile,
  type Wishes,
} from './core';

export const PROFILES_KEY = 'motionplay.players.v1';

export type PlayerKind = 'guest' | 'local' | 'account';
export interface CurrentPlayer {
  /** `guest`, or a made-up id that stays the same for this player on this device. */
  id: string;
  /** '' for a guest. */
  name: string;
  avatar: Avatar | null;
  ageGroup: Age | null;
  kind: PlayerKind;
}
/** An account's player, as the adapter hands them over (see `fromAccount.ts`). */
export interface ForeignPlayer {
  readonly id: string;
  readonly name: string;
  readonly avatar: Avatar;
  readonly age: Age | null;
  /** What the family chose for them in the account. */
  readonly style: Wishes['style'];
}
export interface Foreign {
  readonly players: readonly ForeignPlayer[];
  /** null: a guest plays. */
  readonly playerId: string | null;
  /** To the account, which then says who plays now. */
  readonly choose: (id: string | null) => void;
}

/** An account's player as this device knows them: what they changed here stays here. */
const hereSchema = wishesSchema.extend({ from: wishesSchema.shape.style });
type Here = z.infer<typeof hereSchema>;
interface Kept {
  players: Profile[];
  now: { kind: PlayerKind; id: string };
  /** The guest's wishes while somebody else plays. */
  guest: Wishes | null;
  account: Record<string, Here>;
  /** Who was the last one in a game that keeps something about a body (see `newIn`). */
  lastIn: Record<string, string>;
}
const keptSchema = z.object({
  players: z.unknown().transform(checkProfiles),
  now: z.object({ kind: z.enum(['guest', 'local', 'account']), id: z.string().max(80) }),
  guest: wishesSchema.nullable().catch(null),
  account: z.record(z.string(), hereSchema).catch({}),
  lastIn: z.record(z.string(), z.string()).catch({}),
}) as unknown as z.ZodType<Kept>;
const nobody: Kept = {
  players: [],
  now: { kind: 'guest', id: GUEST_ID },
  guest: null,
  account: {},
  lastIn: {},
};

export interface ProfileDeps {
  /** A hall or a studio: nobody is anybody. */
  readonly visitors: () => boolean;
  /** The wishes that count now. */
  readonly live: { read(): Wishes; apply(w: Wishes): void };
  /** The body the camera knows is somebody else's from now on. */
  readonly someoneNew?: () => void;
  readonly newId: () => string;
  readonly store?: Store | null;
}
export type NewPlayer = Pick<Profile, 'name' | 'avatar' | 'age'> & Partial<Wishes>;

const guest = (): CurrentPlayer => ({
  id: GUEST_ID,
  name: '',
  avatar: null,
  ageGroup: null,
  kind: 'guest',
});
const copy = (w: Wishes): Wishes => ({ style: { ...w.style }, sound: { ...w.sound } });
const byDefault = (): Wishes => ({ style: { ...defaultStyle }, sound: { ...defaultSound } });

/** For a test, or for the one shared below. */
export function createProfiles(deps: ProfileDeps) {
  const kept = createStore(
    PROFILES_KEY,
    keptSchema,
    nobody,
    deps.store === undefined ? defaultStore() : deps.store,
  );
  const s = kept.state;
  const current = reactive(guest());
  /** The account's players; null while nobody is signed in. */
  const foreign = reactive<{ now: Foreign | null }>({ now: null });
  const listeners = new Set<(now: CurrentPlayer, before: CurrentPlayer) => void>();

  const mine = (id: string): Profile | undefined => s.players.find((p) => p.id === id);
  function whoIsIt(): CurrentPlayer {
    if (deps.visitors() || s.now.kind === 'guest') return guest();
    if (s.now.kind === 'local') {
      const p = mine(s.now.id);
      return p
        ? { id: p.id, name: p.name, avatar: p.avatar, ageGroup: p.age, kind: 'local' }
        : guest();
    }
    // Before the account has been opened only its player's id is known here.
    const p = foreign.now?.players.find((x) => x.id === s.now.id);
    return {
      id: s.now.id,
      name: p?.name ?? '',
      avatar: p?.avatar ?? null,
      ageGroup: p?.age ?? null,
      kind: 'account',
    };
  }
  /** Says who plays now, and tells everybody when it is somebody else. */
  function settle(): void {
    const before = { ...current };
    Object.assign(current, whoIsIt());
    if (before.id !== current.id) for (const l of [...listeners]) l({ ...current }, before);
  }

  /** The live wishes go back to whoever had them. */
  function putAside(): void {
    const w = copy(deps.live.read());
    if (s.now.kind === 'guest') s.guest = w;
    else if (s.now.kind === 'local')
      s.players = s.players.map((p) => (p.id === s.now.id ? { ...p, ...w } : p));
    else if (s.account[s.now.id]) s.account[s.now.id] = { ...s.account[s.now.id]!, ...w };
  }
  function wishesOf(kind: PlayerKind, id: string): Wishes {
    if (kind === 'guest') return s.guest ?? byDefault();
    if (kind === 'local') return mine(id) ?? byDefault();
    return s.account[id] ?? byDefault();
  }
  function turnTo(kind: PlayerKind, id: string): void {
    if (s.now.kind === kind && s.now.id === id) return;
    putAside();
    const sound = copy(deps.live.read()).sound;
    if (kind === 'account') {
      const from = foreign.now?.players.find((p) => p.id === id)?.style;
      const known = s.account[id];
      // Changed in the account since: what the family says there counts again.
      if (from && !(known && sameStyle(known.from, from)))
        s.account[id] = { from: { ...from }, style: { ...from }, sound: known?.sound ?? sound };
    }
    s.now = { kind, id };
    deps.live.apply(copy(wishesOf(kind, id)));
    if (kind === 'guest') s.guest = null;
    kept.save();
    deps.someoneNew?.();
    settle();
  }

  settle();
  return {
    /** Reactive: the players of this device, whoever is signed in. */
    get list(): readonly Profile[] {
      return s.players;
    },
    current: readonly(current) as Readonly<CurrentPlayer>,
    /** Reactive: an account is signed in, so its players count and the ones here rest. */
    get byAccount(): boolean {
      return foreign.now !== null;
    },
    settle,
    onSwitch(cb: (now: CurrentPlayer, before: CurrentPlayer) => void): () => void {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    /** False: nobody here has this id, or this is no place for players. */
    choose(id: string): boolean {
      if (deps.visitors()) return false;
      if (foreign.now) {
        if (id !== GUEST_ID && !foreign.now.players.some((p) => p.id === id)) return false;
        foreign.now.choose(id === GUEST_ID ? null : id);
        return true;
      }
      if (id === GUEST_ID) turnTo('guest', GUEST_ID);
      else if (mine(id)) turnTo('local', id);
      else return false;
      return true;
    },
    /** The new player's id; null when the list is full. They play only once they are chosen. */
    add(p: NewPlayer): string | null {
      if (deps.visitors() || s.players.length >= MOST_PLAYERS) return null;
      const id = deps.newId();
      s.players = [
        ...s.players,
        {
          id,
          name: p.name,
          avatar: p.avatar,
          age: p.age,
          style: { ...(p.style ?? startStyle(p.age)) },
          sound: { ...(p.sound ?? defaultSound) },
        },
      ];
      kept.save();
      return id;
    },
    /** For whoever plays now a changed wish counts at once. */
    change(id: string, patch: Partial<Omit<Profile, 'id'>>): void {
      if (deps.visitors() || !mine(id)) return;
      s.players = s.players.map((p) => (p.id === id ? { ...p, ...patch } : p));
      if (s.now.kind === 'local' && s.now.id === id && (patch.style || patch.sound)) {
        const now = deps.live.read();
        deps.live.apply(copy({ style: patch.style ?? now.style, sound: patch.sound ?? now.sound }));
      }
      kept.save();
      settle();
    },
    /** What counts for this player: the live wishes when it is their turn. */
    wishes(id: string): Wishes {
      const local = s.now.kind === 'local' && s.now.id === id;
      return copy(local ? deps.live.read() : wishesOf('local', id));
    },
    /** Gone for good: the name, the picture, the age group and the wishes. */
    remove(id: string): void {
      if (deps.visitors()) return;
      if (s.now.kind === 'local' && s.now.id === id) turnTo('guest', GUEST_ID);
      s.players = s.players.filter((p) => p.id !== id);
      for (const game of Object.keys(s.lastIn)) if (s.lastIn[game] === id) delete s.lastIn[game];
      kept.save();
      settle();
    },
    /** "Forget all players": everybody, and what was noted here about an account's players. */
    forget(): void {
      if (s.now.kind === 'local') turnTo('guest', GUEST_ID);
      s.players = [];
      s.account = {};
      s.lastIn = {};
      kept.save();
      settle();
    },
    /**
     * The account's players take the place of the ones here; null: nobody is signed in (any more).
     * What was noted about players that the account no longer has is thrown away.
     */
    use(from: Foreign | null): void {
      foreign.now = from;
      if (from) {
        for (const id of Object.keys(s.account))
          if (!from.players.some((p) => p.id === id)) delete s.account[id];
        if (deps.visitors()) return;
        if (from.playerId) {
          const p = from.players.find((x) => x.id === from.playerId);
          const known = s.account[from.playerId];
          const same = s.now.kind === 'account' && s.now.id === from.playerId;
          if (same && p && !(known && sameStyle(known.from, p.style))) {
            const sound = copy(deps.live.read()).sound;
            s.account[p.id] = { from: { ...p.style }, style: { ...p.style }, sound };
            deps.live.apply(copy(s.account[p.id]!));
            kept.save();
          } else turnTo('account', from.playerId);
        } else turnTo('guest', GUEST_ID);
      } else if (s.now.kind === 'account') {
        turnTo('guest', GUEST_ID);
        s.account = {};
        kept.save();
      }
      settle();
    },
    /**
     * For a game that remembers something about one body (a hand, a chair): is this somebody else than
     * the last time? Asked once, when the game opens. Never in a hall, which has rules of its own.
     */
    newIn(game: string): boolean {
      if (deps.visitors()) return false;
      const id = current.id;
      const before = s.lastIn[game] ?? GUEST_ID;
      if (before === id) return false;
      s.lastIn[game] = id;
      kept.save();
      return true;
    },
  };
}
export type Profiles = ReturnType<typeof createProfiles>;

/** Made up here, without any meaning. */
function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `l-${[...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export const profiles = createProfiles({
  visitors: () => exhibition.on,
  live: {
    read: () => ({
      style: { ...playStyle },
      sound: { on: !readMuted(), voice: voiceSettings.volume },
    }),
    apply({ style, sound }) {
      changeStyle(style);
      saveMuted(!sound.on);
      voiceSettings.volume = sound.voice;
    },
  },
  someoneNew: () => resetPlayer('change_player'),
  newId,
});
watch(() => exhibition.on, profiles.settle, { flush: 'sync' });

/** Reactive. Keep something for a player under `currentPlayer.id`; `guest` is everybody else. */
export const currentPlayer = profiles.current;
/** Called after the new player's wishes count. Returns a function that stops it. */
export const onPlayerSwitch = profiles.onSwitch;
/** `'guest'`, or the id of a player of the list that counts now. False: not possible here. */
export const choosePlayer = profiles.choose;
/** True when somebody else opens this game than the last time. Ask it once, when the game opens. */
export const newPlayerIn = profiles.newIn;

/** Is somebody signed in here? Then the account's players are followed from now on. */
export async function findPlayers(): Promise<void> {
  if (await lookForAccounts()) await (await import('./fromAccount')).followAccount(profiles);
  else if (!exhibition.on) profiles.use(null);
}

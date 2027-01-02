// @vitest-environment jsdom
/** Players without an account: what is kept, whose wishes count, and what is gone when it is gone. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive, ref, watch } from 'vue';
import { AGE_GROUPS, AVATARS, type Player } from '../../packages/game-kit/src/account/players';
import { changeExhibition } from '../../packages/game-kit/src/exhibition/store';
import { readMuted } from '../../packages/game-kit/src/game/sounds';
import { chooseLanguage } from '../../packages/game-kit/src/i18n';
import {
  defaultStyle,
  changeStyle,
  playStyle,
  type PlayStyle,
} from '../../packages/game-kit/src/player/style';
import { nameLength } from '../../packages/game-kit/src/players/names';
import {
  AGES,
  MOST_PLAYERS,
  accountAge,
  accountStyle,
  checkProfiles,
  freeAvatar,
  startStyle,
  suggestsCalm,
  type Wishes,
} from '../../packages/game-kit/src/profiles/core';
import {
  PROFILES_KEY,
  choosePlayer,
  createProfiles,
  currentPlayer,
  onPlayerSwitch,
  profiles,
  type Foreign,
} from '../../packages/game-kit/src/profiles/store';
import { FUNNY, funnyName, isFunny } from '../../packages/game-kit/src/profiles/words';
import { forgetPlayers } from '../../packages/game-kit/src/store/players';

const memory = () => {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
  };
};
const plain = (): Wishes => ({ style: { ...defaultStyle }, sound: { on: true, voice: 1 } });
function make(store = memory()) {
  const hall = ref(false);
  const live = { now: plain() };
  let ids = 0;
  const someoneNew = vi.fn();
  const p = createProfiles({
    visitors: () => hall.value,
    live: { read: () => live.now, apply: (w) => void (live.now = w) },
    someoneNew,
    newId: () => `l-test${++ids}`,
    store,
  });
  return { p, hall, live, store, someoneNew };
}
const anu = { name: 'Foxy Socks', avatar: 'fox', age: 'preschool' } as const;
const ravi = { name: 'Zoom Zoom', avatar: 'rocket', age: 'adults' } as const;

describe('where a player starts', () => {
  it('small children start calm, grown-ups as every game does by itself', () => {
    expect(startStyle('preschool')).toMatchObject({
      level: 'easy',
      slower: true,
      biggerTargets: true,
      longerWindows: true,
      calmEffects: true,
    });
    expect(startStyle('adults')).toEqual(defaultStyle);
    expect(startStyle(null)).toEqual(defaultStyle);
  });
  it('no age ever takes away a move: that is offered, not decided', () => {
    for (const age of AGES)
      expect(startStyle(age), age).toMatchObject({ noJump: false, noSquat: false, seated: false });
    expect(AGES.filter(suggestsCalm)).toEqual(['seniors']);
  });
  it('a picture nobody has yet, and a ready-made name in both languages', () => {
    expect(freeAvatar([{ avatar: 'fox' }], AVATARS)).toBe('tiger');
    for (const a of AVATARS) {
      expect(FUNNY[a].length, a).toBeGreaterThan(1);
      for (const n of FUNNY[a])
        for (const text of [n.en, n.ta])
          expect([...text].length, text).toBeLessThanOrEqual(nameLength);
      for (const n of FUNNY[a]) expect(n.ta).toMatch(/[\u0b80-\u0bff]/);
    }
    const first = funnyName('tiger', []);
    const next = funnyName('tiger', [], first);
    expect(next).not.toBe(first);
    expect(funnyName('tiger', [first])).toBe(next);
    expect(isFunny(first)).toBe(true);
    expect(isFunny('Anu')).toBe(false);
  });
});

describe('players of this device', () => {
  it('each has their own wishes, and the guest keeps theirs', () => {
    const { p, live, someoneNew } = make();
    live.now = { style: { ...defaultStyle, level: 'normal' }, sound: { on: true, voice: 0.5 } };
    const a = p.add(anu)!;
    const r = p.add(ravi)!;
    expect(p.current).toEqual({
      id: 'guest',
      name: '',
      avatar: null,
      ageGroup: null,
      kind: 'guest',
    });
    const turns: string[] = [];
    p.onSwitch((now, before) => turns.push(`${before.id}>${now.id} ${live.now.style.level}`));
    expect(p.choose(a)).toBe(true);
    expect(p.current).toEqual({
      id: a,
      name: 'Foxy Socks',
      avatar: 'fox',
      ageGroup: 'preschool',
      kind: 'local',
    });
    expect(live.now.style.slower).toBe(true);
    // A level changed inside a game is this player's.
    live.now = { ...live.now, style: { ...live.now.style, level: 'advanced' } };
    p.choose(r);
    expect(live.now.style).toEqual(defaultStyle);
    p.choose(a);
    expect(live.now.style.level).toBe('advanced');
    p.choose('guest');
    expect(live.now).toEqual({
      style: { ...defaultStyle, level: 'normal' },
      sound: { on: true, voice: 0.5 },
    });
    // The listeners hear of it when the new wishes already count.
    expect(turns).toEqual([
      `guest>${a} easy`,
      `${a}>${r} null`,
      `${r}>${a} advanced`,
      `${a}>guest normal`,
    ]);
    expect(someoneNew).toHaveBeenCalledTimes(4);
    expect(p.choose('l-nobody')).toBe(false);
    p.choose('guest'); // already there: nobody is told
    expect(turns).toHaveLength(4);
  });

  it('are there again after a restart, and the one who plays still plays', () => {
    const store = memory();
    const first = make(store);
    const a = first.p.add(anu)!;
    first.p.choose(a);
    const again = make(store);
    expect(again.p.current.id).toBe(a);
    again.p.choose('guest');
    expect(again.live.now.style.level).toBeNull();
  });

  it('eight at most, and what is damaged alone is left out', () => {
    const { p } = make();
    for (let i = 0; i < MOST_PLAYERS; i++) expect(p.add(anu)).not.toBeNull();
    expect(p.add(ravi)).toBeNull();
    const good = { id: 'l-good', name: 'A', avatar: 'owl', age: 'kids', ...plain() };
    expect(
      checkProfiles([
        good,
        { ...good },
        { id: '../x', name: 'B' },
        null,
        { ...good, id: 'l-two1', age: 'old' },
      ]),
    ).toMatchObject([{ id: 'l-good' }, { id: 'l-two1', age: null }]);
    expect(checkProfiles('no list')).toEqual([]);
  });

  it('a change counts at once for who plays, and waits for everybody else', () => {
    const { p, live } = make();
    const a = p.add(anu)!;
    const r = p.add(ravi)!;
    p.choose(a);
    p.change(r, { style: { ...defaultStyle, seated: true } });
    expect(live.now.style.seated).toBe(false);
    p.change(a, { name: 'Sneaky Fox', style: { ...defaultStyle, hand: 'left' } });
    expect(live.now.style.hand).toBe('left');
    expect(p.current.name).toBe('Sneaky Fox');
    p.choose(r);
    expect(live.now.style.seated).toBe(true);
    expect(p.wishes(a).style.hand).toBe('left');
  });

  it('a removed player is gone from the device, and the guest plays on', () => {
    const { p, store, live } = make();
    const a = p.add(anu)!;
    p.choose(a);
    p.newIn('cricket');
    expect(store.kept.get(PROFILES_KEY)).toContain('Foxy Socks');
    p.remove(a);
    expect(p.current.id).toBe('guest');
    expect(live.now.style).toEqual(defaultStyle);
    expect(store.kept.get(PROFILES_KEY)).not.toMatch(/Foxy|fox|preschool|l-test/);
  });

  it('a game hears once that somebody else opens it', () => {
    const { p, hall } = make();
    expect(p.newIn('cricket')).toBe(false); // the guest of always
    const a = p.add(anu)!;
    p.choose(a);
    expect(p.newIn('cricket')).toBe(true);
    expect(p.newIn('cricket')).toBe(false);
    expect(p.newIn('skybound')).toBe(true);
    hall.value = true;
    p.settle();
    expect(p.newIn('cricket')).toBe(false);
  });
});

describe('in a hall', () => {
  it('everybody is a guest: nothing is shown, chosen, added or lost', () => {
    const { p, hall } = make();
    const a = p.add(anu)!;
    p.choose(a);
    hall.value = true;
    p.settle();
    expect(p.current.kind).toBe('guest');
    expect(p.choose(a)).toBe(false);
    expect(p.add(ravi)).toBeNull();
    p.remove(a);
    hall.value = false;
    p.settle();
    expect(p.current.id).toBe(a);
  });
});

describe('with an account', () => {
  const player = (more: Partial<Player> = {}): Player => ({
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Anu',
    avatar: 'kite',
    ageGroup: 'adult',
    lang: null,
    difficulty: null,
    access: { seated: false, lessFlash: false, lessMotion: false, bigText: false },
    ...more,
  });
  it('the family’s choices become the games’ words', () => {
    expect(accountStyle(player({ difficulty: 'hard' })).level).toBe('advanced');
    expect(accountStyle(player({ difficulty: 'easy', ageGroup: 'under8' }))).toEqual({
      ...defaultStyle,
      level: 'easy',
    });
    // No level chosen: the age group's start.
    expect(accountStyle(player({ ageGroup: 'under8' }))).toEqual(startStyle('kids'));
    const access = { seated: true, lessFlash: false, lessMotion: true, bigText: true };
    expect(accountStyle(player({ access }))).toMatchObject({ seated: true, calmEffects: true });
    expect(AGE_GROUPS.map((a) => accountAge(a))).toEqual(['kids', 'kids', 'teens', 'adults']);
    expect(accountAge(null)).toBeNull();
  });

  it('its players take the place of the local ones, and go with it', () => {
    const { p, live, store } = make();
    const local = p.add(anu)!;
    p.choose(local);
    const choose = vi.fn();
    const kite = {
      id: 'k1',
      name: 'Anu',
      avatar: 'kite',
      age: 'kids',
      style: accountStyle(player({ difficulty: 'hard' })),
    } as const;
    const from = (playerId: string | null, style: PlayStyle = kite.style): Foreign => ({
      players: [{ ...kite, style }],
      playerId,
      choose,
    });
    p.use(from('k1'));
    expect(p.byAccount).toBe(true);
    expect(p.current).toMatchObject({ id: 'k1', name: 'Anu', kind: 'account' });
    expect(live.now.style.level).toBe('advanced');
    // One list: a local player cannot be chosen now, and the account says who plays.
    expect(p.choose(local)).toBe(false);
    expect(p.choose('guest')).toBe(true);
    expect(choose).toHaveBeenCalledWith(null);
    // Changed here: kept here, until the family changes it in the account.
    live.now = { ...live.now, style: { ...live.now.style, slower: true } };
    p.use(from(null));
    expect(p.current.id).toBe('guest');
    p.use(from('k1'));
    expect(live.now.style.slower).toBe(true);
    p.use(from('k1', accountStyle(player({ difficulty: 'easy' }))));
    expect(live.now.style).toEqual({ ...defaultStyle, level: 'easy' });
    // Signed out: nothing of that player stays, and the local ones are back.
    p.use(null);
    expect(p.current.id).toBe('guest');
    expect(p.byAccount).toBe(false);
    expect(store.kept.get(PROFILES_KEY)).not.toContain('k1');
    expect(p.choose(local)).toBe(true);
  });
});

describe('the one shared list', () => {
  beforeEach(() => chooseLanguage('en'));
  afterEach(() => {
    changeExhibition({ on: false });
    profiles.forget();
    changeStyle({ ...defaultStyle });
  });
  it('sets the style every game reads, and the sound; a screen sees the switch', async () => {
    const seen: string[] = [];
    const stop = watch(
      () => currentPlayer.name,
      (n) => void seen.push(n),
    );
    const id = profiles.add({ ...anu, sound: { on: false, voice: 0 } })!;
    const heard: string[] = [];
    const off = onPlayerSwitch((now) => heard.push(now.id));
    expect(choosePlayer(id)).toBe(true);
    expect(playStyle.slower).toBe(true);
    expect(readMuted()).toBe(true);
    await nextTick();
    expect(seen).toEqual(['Foxy Socks']);
    changeExhibition({ on: true });
    expect(currentPlayer.kind).toBe('guest');
    expect(playStyle).toEqual(defaultStyle); // a visitor starts from nothing
    changeExhibition({ on: false });
    expect(currentPlayer.id).toBe(id);
    expect(playStyle.slower).toBe(true);
    expect(heard).toEqual([id, 'guest', id]);
    off();
    stop();
    choosePlayer('guest');
    expect(readMuted()).toBe(false);
  });
  it('"Forget all players" leaves no name, picture or age', async () => {
    const id = profiles.add(anu)!;
    choosePlayer(id);
    await forgetPlayers([]);
    expect(currentPlayer.id).toBe('guest');
    expect(JSON.stringify({ ...localStorage })).not.toMatch(/Foxy|preschool|l-[0-9a-f]{12}/);
  });
});

it('the account’s own state is followed from the door on', async () => {
  const state = reactive({
    signedIn: false,
    signedOutWhy: '',
    playerId: null as string | null,
    players: [] as Player[],
  });
  vi.doMock('../../packages/game-kit/src/account/main', () => ({
    openAccount: () => Promise.resolve({ account: { state, choosePlayer: vi.fn() } }),
  }));
  const { followAccount } = await import('../../packages/game-kit/src/profiles/fromAccount');
  const { p } = make();
  await followAccount(p);
  expect(p.byAccount).toBe(false);
  state.players = [
    {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Ravi',
      avatar: 'owl',
      ageGroup: '13to17',
      lang: null,
      difficulty: null,
      access: { seated: true, lessFlash: false, lessMotion: false, bigText: false },
    },
  ];
  state.signedIn = true;
  expect(p.current.id).toBe('guest');
  state.playerId = state.players[0]!.id;
  expect(p.current).toMatchObject({ name: 'Ravi', ageGroup: 'teens', kind: 'account' });
  state.signedIn = false;
  expect(p.current.id).toBe('guest');

  // Their goals: a sign-out keeps them, a player or an account that is deleted takes them along.
  const { bookOf, putBook } = await import('../../packages/game-kit/src/progress/store');
  const { emptyBook } = await import('../../packages/game-kit/src/progress/book');
  const ravi = state.players[0]!;
  const id = ravi.id;
  const reached = { ...emptyBook, menu: 'x' };
  const has = (who: string) => bookOf(who).menu === 'x';
  const leave = (why: string): void => {
    state.signedIn = false;
    state.signedOutWhy = why;
    state.players = [];
  };
  putBook(id, reached);
  putBook('guest', reached);
  leave('');
  expect(has(id)).toBe(true);
  Object.assign(state, { players: [ravi], signedIn: true });
  state.players = [{ ...ravi, id: '33333333-3333-4333-8333-333333333333' }];
  expect(has(id)).toBe(false);
  state.players = [ravi];
  putBook(id, reached);
  leave('deleted');
  expect(has(id)).toBe(false);
  expect(has('guest')).toBe(true);
});

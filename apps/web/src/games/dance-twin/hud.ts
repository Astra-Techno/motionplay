/** What the screens show, and the twin's look, which the buttons change. */
import { reactive, shallowRef } from 'vue';
import { hasExtra } from '@mp/game-kit';
import { ways, type MoveId, type Way } from './routines';
import { checkLook, hairColours, hairStyles, outfits, skinColours, type Look } from './twin/look';

export const hud = reactive({
  /** Arches lit in this round, 0 to 3. */
  stars: 0,
  /** The twin copies somebody right now. */
  copying: false,
  /** The last guest has gone: the results make room for the title. */
  rested: false,
  /** What is danced: whatever the guest likes, or a dance that the twin shows. Not remembered. */
  way: 'free' as Way,
  /** The round on the screen is, or was, such a dance. */
  follows: false,
  /** Its move now, the one after it, and the count on the beat. */
  move: null as MoveId | null,
  next: null as MoveId | null,
  count: 0,
  marks: [] as ('joined' | 'missed' | '')[],
});
export const changeWay = (): void => {
  hud.way = ways[(ways.indexOf(hud.way) + 1) % ways.length]!;
};

const key = 'dancetwin.look.v1';
type Store = Pick<Storage, 'getItem' | 'setItem'>;
const device = (): Store | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage blocked
  }
};
/** Colours only; nothing about the guest is ever kept. */
export function loadLook(storage: Store | null = device()): Look {
  try {
    return checkLook(JSON.parse(storage?.getItem(key) ?? 'null') as Partial<Look> | null);
  } catch {
    return checkLook(null);
  }
}
export const look = shallowRef<Look>(loadLook());
export function wear(next: Look): void {
  look.value = next;
  try {
    device()?.setItem(key, JSON.stringify(next));
  } catch {
    /* Without storage the look lasts for this visit. */
  }
}

/** Places of the outfits that this player can wear: all but the extras they have not earned. */
const outfitsOpen = (): number[] =>
  outfits.flatMap((o, i) =>
    o.after === undefined || hasExtra('dance-twin', { after: o.after }) ? [i] : [],
  );

/** Each button steps to the next choice. */
export function change(what: keyof Look, now: Look = look.value): Look {
  if (what === 'style') {
    const at = hairStyles.findIndex((s) => s.id === now.style);
    return { ...now, style: hairStyles[(at + 1) % hairStyles.length]!.id };
  }
  if (what === 'outfit') {
    const open = outfitsOpen();
    return { ...now, outfit: open.find((i) => i > now.outfit) ?? open[0]! };
  }
  const list = { hair: hairColours, skin: skinColours }[what];
  return { ...now, [what]: (now[what] + 1) % list.length };
}

/** A new hair style and outfit, never the same outfit twice; the skin stays. */
export function surprise(now: Look = look.value, random: () => number = Math.random): Look {
  const pick = (n: number) => Math.min(n - 1, Math.floor(random() * n));
  const others = outfitsOpen().filter((i) => i !== now.outfit);
  return {
    style: hairStyles[pick(hairStyles.length)]!.id,
    hair: pick(hairColours.length),
    skin: now.skin,
    outfit: others[pick(others.length)]!,
  };
}

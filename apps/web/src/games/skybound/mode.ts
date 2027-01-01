import { computed, reactive, ref, watch } from 'vue';
import type { PlayLevel, PlayStyle } from '@mp/game-kit';

export const modes = [
  { id: 'practice' },
  { id: 'easy' },
  { id: 'full' },
  { id: 'advanced' },
  { id: 'party' },
] as const;

export const mode = ref<(typeof modes)[number]['id']>('full');
export const practice = computed(() => mode.value === 'practice');
export const easy = computed(() => mode.value === 'easy');
/** The shared words for how hard, and this game's own ways to run. */
const levelMode: Readonly<Record<PlayLevel, (typeof modes)[number]['id']>> = {
  easy: 'easy',
  normal: 'full',
  advanced: 'advanced',
  // The Easy course, whose pace follows the runner.
  adaptive: 'easy',
};
export const modeFor = (level: PlayLevel) => levelMode[level];

/** What the course leaves out or adds, chosen on the start screen; the kit's play style comes on top. */
export const moveChoices = ['all', 'noJump', 'noSquat', 'seated'] as const;
export type MoveChoice = (typeof moveChoices)[number];
export const courseChoice = reactive({
  moves: 'all' as MoveChoice,
  /** Full and Advanced: a crash costs the way back to the last 250 m mark, three times. */
  checkpoints: false,
});
type Wishes = Pick<PlayStyle, 'noJump' | 'noSquat' | 'seated'>;
/** The player's wishes for all games, as the start screen's own button says them. */
export const movesFor = (s: Wishes): MoveChoice =>
  s.seated || (s.noJump && s.noSquat)
    ? 'seated'
    : s.noJump
      ? 'noJump'
      : s.noSquat
        ? 'noSquat'
        : 'all';

export const party = computed(() => mode.value === 'party');

/** Party mode stays on when the game is opened again, so the party screen comes back after a restart. */
const partyKey = 'skybound.party.on';
export function partyRemembered(): boolean {
  try {
    return localStorage.getItem(partyKey) === '1';
  } catch {
    return false;
  }
}
watch(party, (on) => {
  try {
    localStorage.setItem(partyKey, on ? '1' : '0');
  } catch {
    /* Without storage the party screen is chosen again after a restart. */
  }
});

/** Who runs. Chosen on the start screens, for every mode, and kept on this device. */
export const runners = [
  { id: 'man', name: 'Man' },
  { id: 'woman', name: 'Woman' },
] as const;
export type Who = (typeof runners)[number]['id'];
const runnerKey = 'skybound.runner';
function runnerRemembered(): Who {
  try {
    return localStorage.getItem(runnerKey) === 'woman' ? 'woman' : 'man';
  } catch {
    return 'man';
  }
}
export const who = ref<Who>(runnerRemembered());
watch(who, (id) => {
  try {
    localStorage.setItem(runnerKey, id);
  } catch {
    /* Without storage the choice lasts until the game is closed. */
  }
});

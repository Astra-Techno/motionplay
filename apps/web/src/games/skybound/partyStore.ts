/** Party mode's state shared by the game and its screens. Saved on this device only. */
import { computed, reactive } from 'vue';
import {
  addResult,
  clearBoard,
  defaultName,
  feedbackUrl,
  loadParty,
  recentNames,
  saveParty,
  topTen,
  cleanName,
  type PartyData,
  type PartyEntry,
} from './party';

const storage = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export interface LastRound {
  readonly entry: PartyEntry;
  readonly rank: number;
  readonly highScore: boolean;
  readonly stumbles: number;
}

const loaded = loadParty(storage());
export const partyState = reactive({
  data: loaded as PartyData,
  /** Name for the coming round. */
  player: defaultName(loaded),
  last: null as LastRound | null,
  /** The results screen is up; false shows the "next player" screen instead. */
  results: false,
  /** Nobody around: the runner plays by itself to draw people in. */
  attract: false,
  /** The board could not be saved on this device. */
  unsaved: false,
});

export const board = computed(() => topTen(partyState.data.entries));
export const quickNames = computed(() => recentNames(partyState.data));

function commit(data: PartyData): void {
  partyState.data = data;
  partyState.unsaved = !saveParty(storage(), data);
}

export function setPlayer(name: string): void {
  const clean = cleanName(name);
  partyState.player = clean || defaultName(partyState.data);
}

/** A new person steps up: a fresh default name and the title screen. */
export function nextPlayer(): void {
  partyState.player = defaultName(partyState.data);
  partyState.results = false;
}

export function recordRound(result: {
  score: number;
  metres: number;
  coins: number;
  stumbles: number;
}): LastRound {
  const placed = addResult(partyState.data, {
    ...result,
    name: partyState.player,
    at: Date.now(),
  });
  commit(placed.data);
  const last: LastRound = {
    entry: placed.entry,
    rank: placed.rank,
    highScore: placed.highScore,
    stumbles: result.stumbles,
  };
  partyState.last = last;
  partyState.results = true;
  // "Play again" keeps the name; an unnamed player keeps theirs too, so the board reads right.
  partyState.player = placed.entry.name;
  return last;
}

/** Returns false when the text is not a web address. An empty text removes the link. */
export function setFeedbackUrl(text: string): boolean {
  const url = feedbackUrl(text);
  if (text.trim() && !url) return false;
  commit({ ...partyState.data, feedbackUrl: url ?? '' });
  return true;
}

export function clearNight(): void {
  commit(clearBoard(partyState.data));
  partyState.last = null;
  partyState.results = false;
  nextPlayer();
}

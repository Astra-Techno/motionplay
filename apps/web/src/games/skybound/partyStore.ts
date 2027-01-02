/** Party mode's state shared by the game and its screens. Saved on this device only. */
import { computed, reactive } from 'vue';
import {
  addResult,
  clearBoard,
  defaultName,
  feedbackUrl,
  loadParty,
  loadPhotos,
  prunePhotos,
  recentNames,
  saveParty,
  savePhotos,
  startNight,
  topTen,
  cleanName,
  type PartyData,
  type PartyEntry,
  type PartyPhotos,
} from './party';
import type { GreetState } from './greeter';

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

const stored = loadParty(storage());
const loaded = startNight(stored, Date.now());
// A board from an earlier night is cleared when the game opens, and its photos with it.
const loadedPhotos = loaded === stored ? prunePhotos(loadPhotos(storage()), loaded.entries) : {};
if (loaded !== stored) {
  saveParty(storage(), loaded);
  savePhotos(storage(), {});
}
export const partyState = reactive({
  data: loaded as PartyData,
  photos: loadedPhotos as PartyPhotos,
  /** Name for the coming round. */
  player: defaultName(loaded),
  /** The name was said, picked or typed (not the default "Player N"). */
  named: false,
  /** The coming player was greeted (asked their name, photographed). */
  greeted: false,
  /** The coming player's photo, and its id once saved with a round. */
  photo: null as string | null,
  photoId: 0,
  greet: { step: 'idle', heard: '', count: 0 } as GreetState,
  /** A hand of the player is above their head right now (also while it starts nothing). */
  hand: false,
  last: null as LastRound | null,
  /** The results screen is up; false shows the "next player" screen instead. */
  results: false,
  /** Nobody around: the runner plays by itself to draw people in. */
  attract: false,
  /** The board could not be saved on this device. */
  unsaved: false,
  /** The TV graphics setting (or a slow device): fewer fireworks. */
  lite: false,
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
  partyState.named = !!clean;
}

export function setPhoto(data: string | null): void {
  partyState.photo = data;
  partyState.photoId = 0;
}

export const photoOf = (entry: PartyEntry | null | undefined): string | null =>
  (entry?.photo && partyState.photos[entry.photo]) || null;

export function setPhotosOn(on: boolean): void {
  commit({ ...partyState.data, askPhotos: on });
  if (!on) setPhoto(null);
}

/** A new person steps up: a fresh default name and the title screen. */
export function nextPlayer(): void {
  dropOldNight(Date.now());
  partyState.player = defaultName(partyState.data);
  partyState.named = false;
  partyState.greeted = false;
  setPhoto(null);
  partyState.results = false;
}

/** Keeps the coming player's photo with their round; "Play again" reuses it. */
function photoForRound(): number | undefined {
  if (!partyState.photo || !partyState.data.askPhotos) return undefined;
  if (!partyState.photoId) {
    partyState.photoId = Math.max(0, ...Object.keys(partyState.photos).map(Number)) + 1;
    partyState.photos = { ...partyState.photos, [partyState.photoId]: partyState.photo };
  }
  return partyState.photoId;
}

export function recordRound(result: {
  score: number;
  metres: number;
  coins: number;
  stumbles: number;
}): LastRound {
  dropOldNight(Date.now());
  const photo = photoForRound();
  const placed = addResult(partyState.data, {
    ...result,
    name: partyState.player,
    at: Date.now(),
    ...(photo ? { photo } : {}),
  });
  commit(placed.data);
  partyState.photos = prunePhotos(partyState.photos, placed.data.entries, photo ? [photo] : []);
  if (!savePhotos(storage(), partyState.photos)) partyState.unsaved = true;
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
  partyState.named = true;
  return last;
}

/** Returns false when the text is not a web address. An empty text removes the link. */
export function setFeedbackUrl(text: string): boolean {
  const url = feedbackUrl(text);
  if (text.trim() && !url) return false;
  commit({ ...partyState.data, feedbackUrl: url ?? '' });
  return true;
}

/** The board and the photos of another night go. The coming player's own name and photo stay. */
function dropOldNight(now: number): boolean {
  const fresh = startNight(partyState.data, now);
  if (fresh === partyState.data) return false;
  commit(fresh);
  partyState.photos = {};
  partyState.photoId = 0;
  savePhotos(storage(), {});
  partyState.last = null;
  return true;
}
/** While the app stays open overnight, yesterday's names and photos go all the same. */
export function endOldNight(now: number): void {
  if (!dropOldNight(now)) return;
  partyState.results = false;
  nextPlayer();
}

export function clearNight(): void {
  commit(clearBoard(partyState.data));
  partyState.photos = {};
  savePhotos(storage(), {});
  partyState.last = null;
  partyState.results = false;
  nextPlayer();
}

/** How loud the games are on this device, for "volume up" and "volume down". A studio has its own. */
import { ref } from 'vue';
import { readStored, writeStored } from '../store/storage';

const KEY = 'motionplay.loudness.v1';
const STEPS = [0.2, 0.4, 0.6, 0.8, 1] as const;
const kept = readStored(KEY);
export const loudness = ref<number>(STEPS.find((s) => s === kept) ?? 1);

/** False at the end of the scale. */
export function changeLoudness(by: 1 | -1): boolean {
  const next = STEPS[STEPS.indexOf(loudness.value as (typeof STEPS)[number]) + by];
  if (next === undefined) return false;
  loudness.value = next;
  writeStored(KEY, next);
  return true;
}

/** The missions and the metres of this device, shared by the game and its screens. */
import { reactive } from 'vue';
import {
  loadProgress,
  noProgress,
  open,
  saveProgress,
  withRun,
  type Done,
  type LightId,
  type Mission,
  type Progress,
} from './missions';

const device = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};
export const progressState = reactive({
  /** Off in a hall: strangers share that screen. */
  on: true,
  data: loadProgress(device()) as Progress,
  /** The three of the run on the screen; the last run's, with those it did, on its results. */
  goals: [] as readonly Mission[],
  reached: [] as readonly string[],
  /** A light that the last run brought. */
  light: null as LightId | null,
});
export function startGoals(): void {
  progressState.goals = open(progressState.data.done);
  progressState.reached = [];
  progressState.light = null;
}
export function finishRun(now: Done): void {
  const { progress, fresh, light } = withRun(progressState.data, now);
  progressState.data = progress;
  progressState.reached = fresh.map((m) => m.id);
  progressState.light = light?.id ?? null;
  saveProgress(device(), progress);
}
export function chooseLight(light: LightId): void {
  progressState.data = { ...progressState.data, light };
  saveProgress(device(), progressState.data);
}
export function forgetProgress(): void {
  progressState.data = noProgress;
  saveProgress(device(), noProgress);
  startGoals();
}

/** What the camera makes of the player, for every screen of a game (camera play only). */
import { inject, shallowRef, type InjectionKey, type ShallowRef } from 'vue';
import type { CalibrationAdvice, CalibrationReport, WarmUpView } from '@mp/motion-core';

export interface CalibrationView {
  readonly report: CalibrationReport;
  /** The instruction, held still enough to read. */
  readonly advice: CalibrationAdvice;
  /** While the warm-up runs. */
  readonly warmUp: WarmUpView | null;
}

export const CALIBRATION_KEY: InjectionKey<Readonly<ShallowRef<CalibrationView | null>>> =
  Symbol('calibration');

export const useCalibration = (): Readonly<ShallowRef<CalibrationView | null>> =>
  inject(CALIBRATION_KEY, shallowRef(null));

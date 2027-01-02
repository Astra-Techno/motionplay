/** The parts of the kit's game that the games' stand-ins share: who plays, how, and the report. */
import { reactive } from 'vue';
import type { Game, PlayStyle, RoundReport } from '@mp/game-kit';
import { defaultStyle } from '../../../packages/game-kit/src/player/style';
import type { GameRuntime } from '../../../packages/game-kit/src/game/runtime';

export function gameParts(r: GameRuntime) {
  return {
    onPlayerChange: r.onPlayerChange,
    report: r.report,
    setLevel: r.setLevel,
    style: testStyle as Readonly<PlayStyle>,
  } satisfies Partial<Game>;
}
/** Change it in a test; put it back with `freshParts`. */
export const testStyle = reactive<PlayStyle>({ ...defaultStyle });
/** What the games under test reported: hand `noteTo` to the runtime as `onReport`. */
export const reports: Omit<RoundReport, 'game'>[] = [];
export const noteTo = (report: Omit<RoundReport, 'game'>): void => void reports.push(report);
export function freshParts(): void {
  Object.assign(testStyle, defaultStyle);
  reports.length = 0;
}

/** Practice: the player as a glowing figure and a counter for every move. */
import {
  MOVES,
  createBodyFigure,
  createRoom,
  defineGame,
  moveKey,
  type MoveKey,
} from '@mp/game-kit';

export default defineGame({
  roundSeconds: 90, // long enough to try every move five times
  scoreName: 'moves',
  setup(game) {
    createRoom(game.stage);
    const figure = createBodyFigure(game);
    const counts = new Map<MoveKey, number>();
    const show = (last?: MoveKey): void =>
      game.setPanel(
        MOVES.map((m) => ({ ...m, value: counts.get(m.key) ?? 0 })),
        last,
      );

    game.onRoundStart(() => {
      counts.clear();
      show();
    });
    game.onMove((move) => {
      const key = moveKey(move);
      counts.set(key, (counts.get(key) ?? 0) + 1);
      game.addScore(1);
      show(key);
    });
    game.onAnyMove((move) => figure.react(move));
    show();
  },
});

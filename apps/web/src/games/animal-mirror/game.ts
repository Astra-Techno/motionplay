import { defineGame } from '@mp/game-kit';
import { makeAvatar } from './avatar';
import { garden } from './garden';
import { MirrorRound, animals, roundMs } from './rules';

export default defineGame({
  roundSeconds: roundMs / 1000,
  compactHud: true,
  scoreName: (score) => (score === 1 ? 'Star' : 'Stars'),
  setup(game) {
    const avatar = makeAvatar(game),
      view = garden(game);
    const cameraControls = game.cameraControls === true;
    let round = new MirrorRound(cameraControls),
      t = 0,
      fx = 0,
      pawMs = 0;
    function draw() {
      view.label(animals[round.animal]!, round.prompt, round.won);
    }
    function reward(n: number) {
      if (!n) return;
      game.addScore(n);
      game.playSound(n === 3 ? 'win' : 'good');
      fx = 1;
      draw();
    }
    game.onRoundStart(() => {
      round = new MirrorRound(cameraControls);
      fx = 0;
      pawMs = 0;
      avatar.change(0);
      draw();
    });
    game.onMove((e) => {
      if (e.type === 'punch' && !cameraControls) pawMs = 550;
      reward(round.move(e));
    });
    game.onFrame((_, p) => {
      const prev = round.slot,
        animal = round.animal;
      const n = round.tick(game.remainingMs, p);
      view.progress(round.progress);
      if (animal !== round.animal) {
        avatar.change(round.animal);
        fx = 1;
        game.playSound('go');
      }
      if (prev !== round.slot) draw();
      reward(n);
    });
    game.onAnyFrame((dt, p) => {
      if (game.phase === 'paused') return;
      t += dt / 1000;
      fx = Math.max(0, fx - dt / 850);
      pawMs = Math.max(0, pawMs - dt);
      const amount = game.stage.reducedMotion ? 0 : fx;
      avatar.pose(p, t, amount, pawMs);
      view.burst(amount, Math.max(-1, Math.min(1, p.sideways)) * 2.35);
    });
  },
});

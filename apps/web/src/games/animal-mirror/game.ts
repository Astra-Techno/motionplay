import { defineGame } from '@mp/game-kit';
import { makeAvatar } from './avatar';
import { garden } from './garden';
import { MirrorRound, animals, pawsUp, prompts } from './rules';

export default defineGame({
  roundSeconds: 90,
  scoreName: 'Stars',
  setup(game) {
    const avatar = makeAvatar(game),
      view = garden(game);
    let round = new MirrorRound(),
      t = 0,
      fx = 0,
      pawMs = 0;
    function draw() {
      view.label(
        animals[round.animal]!,
        round.won
          ? round.streak % 3 === 0
            ? 'Superstar! +3'
            : 'Great! +1'
          : round.target === 'paws' && !game.player.joints
            ? 'Press F'
            : prompts[round.target],
        round.won,
      );
    }
    function reward(n: number) {
      if (!n) return;
      game.addScore(n);
      game.playSound(n === 3 ? 'win' : 'good');
      fx = 1;
      draw();
    }
    game.onRoundStart(() => {
      round = new MirrorRound();
      fx = 0;
      pawMs = 0;
      avatar.change(0);
      draw();
    });
    game.onMove((e) => {
      if (e.type === 'punch') {
        if (game.player.joints) return;
        pawMs = 550;
      }
      reward(round.move(e));
    });
    game.onFrame((dt, p) => {
      const prev = round.slot,
        animal = round.animal;
      const n = round.tick(dt, pawsUp(p));
      view.progress((round.elapsed % 5000) / 5000);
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

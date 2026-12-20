import { defineGame } from '@mp/game-kit';
import { Quest } from './rules';
import { courtyard } from './courtyard';
import { actors } from './actors';
import { seals } from './seals';
import './castle.css';

export default defineGame({
  compactHud: true,
  async setup(game) {
    const world = await courtyard(game.stage);
    const [cast, wall] = await Promise.all([actors(game.stage, world), seals(game.stage, world)]);
    let q = new Quest(),
      time = 0,
      prev = '',
      notice = '',
      noticeTime = 0;
    game.onRoundStart(() => {
      q = new Quest();
      cast.reset();
      wall.reset();
      prev = notice = '';
      time = noticeTime = 0;
    });
    game.onMove((m) => {
      if (m.type === 'dodge') {
        if (q.turn(m.side === 'left' ? -1 : 1)) game.playSound('tick');
        return;
      }
      const kind = m.type === 'punch' ? 'punch' : 'heavy';
      const result = q.strike(kind);
      if (!result) return;
      cast.attack(kind, result === 'break');
      if (result === 'miss') {
        game.playSound('warn', { volume: 0.45 });
        notice = 'Punch first';
        noticeTime = 520;
        return;
      }
      wall.strike(q, result === 'break');
      if (result === 'charge') {
        game.playSound('tick');
        return;
      }
      game.addScore(q.points + (result === 'break' ? 100 : 0));
      game.playSound(result === 'break' ? 'smash' : 'hit', { rate: 0.91 + 0.035 * (q.chain % 5) });
      if (result === 'break') game.playSound(q.victory ? 'win' : 'good');
    });
    game.onFrame((dt) => {
      q.tick(dt);
      noticeTime = Math.max(0, noticeTime - dt);
      const cue = noticeTime > 0 ? notice : q.prompt;
      const key = [cue, q.side, q.count, q.chain, q.unlocked].join('-');
      if (prev !== key) {
        game.showMessage(cue, 1e6);
        game.setPanel([
          { key: 'gate', label: q.active.name, value: q.side + 1 + ' / 4' },
          {
            key: 'progress',
            label: 'Damage',
            value:
              q.side < q.unlocked
                ? 100
                : q.ready
                  ? Math.round((q.count * 100) / q.active.pattern.length)
                  : 0,
          },
          { key: 'chain', label: 'Combo', value: q.chain },
          { key: 'saved', label: 'Rescued', value: Math.max(0, q.unlocked - 1) + ' / 3' },
        ]);
        prev = key;
      }
      if (q.victory && !q.hold) game.finish();
    });
    game.onAnyFrame((dt) => {
      const paused = game.phase === 'paused';
      game.scene.physicsEnabled = !paused;
      game.scene.animationsEnabled = !paused;
      if (paused) {
        prev = '';
        return;
      }
      time += dt / 1000;
      cast.update(q, time, dt, game.phase !== 'ready' && game.phase !== 'countdown');
      world.update(time, (q.facing * Math.PI) / 2);
      wall.update(q, time, dt);
    });
    return () => wall.dispose();
  },
});

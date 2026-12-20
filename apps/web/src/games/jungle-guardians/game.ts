import { defineGame } from '@mp/game-kit';
import { setupConsoleVisuals } from './consoleVisuals';
import { world } from './world';
import { cast } from './guardianView';
import { encounters } from './encounters';
import { Run } from './runner';
import { RULES } from './rules';
import forest from './assets/forest.wav?url';

export default defineGame({
  compactHud: true,
  roundSeconds: RULES.roundSeconds,
  async setup(game) {
    const v = setupConsoleVisuals(game.stage);
    const [objects, trail, animate] = await Promise.all([encounters(v), world(v), cast(v)]);
    void game.setMusic(forest);
    let run = new Run(() => 0.42),
      clock = 0,
      hit = 0,
      previous = '',
      lastPanel = '';
    game.onRoundStart(() => {
      run = new Run(game.random);
      clock = hit = 0;
      previous = lastPanel = '';
    });
    game.onMove((m) => {
      if (m.type === 'dodge' && game.cameraControls) return;
      run.act(m.type === 'dodge' ? m.side : m.type);
    });
    game.onFrame((_, p) => {
      if (game.cameraControls && p.hint === 'ok') run.steer(p.sideways);
      const elapsed = RULES.roundSeconds * 1000 - game.remainingMs;
      for (const e of run.tick(Math.max(0, elapsed - run.ms), p.ducking)) {
        objects.react(e, run);
        if (e.miss) game.playSound('hit', { volume: 0.5 });
        else if (e.item.kind === 'gate') game.playSound('go');
        else {
          hit = 1;
          game.addScore(e.points);
          game.playSound(
            e.broken ? 'smash' : e.item.kind === 'relic' || run.chain % 10 === 0 ? 'win' : 'good',
            { rate: 1 + (run.chain % 10) * 0.05, volume: 0.44 },
          );
        }
      }
      const next = run.nextThreat;
      const close =
        next &&
        next.at - run.distance <
          (next.kind === 'gate'
            ? 30
            : next.kind === 'boulder'
              ? 15
              : (8 + (0.056 * run.ms) / 1000) * (next.kind === 'gem' ? 0.61 : 0.83));
      const prompt = run.finale
        ? (run.hatch?.toUpperCase() ?? '')
        : run.ms < 2700 && run.fruit === 0
          ? '← STEP →'
          : close
            ? {
                gate: '← CAVE    LAGOON →',
                vine: '↓ DUCK',
                log: '↑ JUMP',
                gem: 'PUNCH / KICK',
                boulder: '← DODGE →',
                fruit: '',
                relic: '',
                gold: '',
              }[next.kind]
            : '';
      if (prompt !== previous) {
        game.showMessage(prompt, 4000);
        previous = prompt;
        if (run.finale) game.playSound('win');
      }
      const meters = Math.floor(run.distance);
      const key = [meters, run.fruit, run.chain, run.path].join('/');
      if (key !== lastPanel) {
        game.setPanel([
          { key: 'fruit', label: 'Mangoes', value: run.fruit },
          { key: 'chain', label: 'Streak', value: run.chain },
          {
            key: 'path',
            label:
              run.path === 'crystal-cave'
                ? 'Crystal Cave'
                : run.path === 'splash-lagoon'
                  ? 'Splash Lagoon'
                  : 'Canopy Trail',
            value: meters + ' m',
          },
          { key: 'progress', label: 'Trail', value: Math.round(100 * run.progress) },
        ]);
        lastPanel = key;
      }
    });
    game.onAnyFrame((dt) => {
      const paused = game.phase === 'paused';
      const playing = game.phase === 'playing' || paused;
      if (!paused) {
        clock += dt / 1000;
        hit = Math.max(0, hit - dt / 460);
        trail(run, clock, dt, playing);
        objects.render(run, clock, dt);
      } else previous = '';
      animate(run, playing, paused, clock, dt, hit);
    });
  },
});

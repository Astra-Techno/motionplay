import { defineGame } from '@mp/game-kit';
import { isMoveInTimingWindow } from './rules';
import { duration, Quest, type Result } from './quest';
import { course } from './course';
import meadow from './art/meadow.wav';
import run from './art/run.wav';
import surge from './art/surge.wav';
import Screens from './Screens.vue';
export default defineGame({
  compactHud: true,
  roundSeconds: 90,
  overlay: Screens,
  async setup(game) {
    const world = await course(game.stage, (pan) =>
      game.playSound('hop-foot', { volume: 0.22, pan, rate: 1 + pan * 0.35 }),
    );
    const sounds = import.meta.glob<string>(
      './art/{thud,crash,foot,coin,hop,smash,stomp,kick,fanfare,bell,wind,victory}.wav',
      { eager: true, query: '?url', import: 'default' },
    );
    void game.loadSounds(
      Object.fromEntries(
        Object.entries(sounds).map(([p, url]) => ['hop-' + p.split('/').pop()!.split('.')[0], url]),
      ),
    );
    let music = '';
    function theme(next: string) {
      if (music !== next) {
        music = next;
        void game.setMusic(next);
      }
    }
    theme(meadow);
    let q = new Quest(game.random),
      previous = '';
    function report() {
      const s = q.state;
      if (game.phase === 'playing') theme(s.frenzyRemainingMs > 0 ? surge : run);
      const frenzy = Math.ceil(s.frenzyRemainingMs / 100) * 100;
      const active =
        !q.pending && q.target && isMoveInTimingWindow(q.time, q.target.impactTimeMs) ? 1 : 0;
      const key = [active, q.number, q.cue, s.streak, s.hearts, frenzy].join('/');
      if (key === previous) return;
      previous = key;
      game.setPanel(
        [
          { key: 'window', value: active },
          { key: 'doubled', value: Number(q.doubled) },
          { key: 'lane', value: q.lane },
          { key: 'cue', value: q.cue },
          { key: 'hearts', value: s.hearts },
          { key: 'coins', value: s.coins },
          { key: 'charge', value: q.charge },
          { key: 'frenzy', value: frenzy },
          { key: 'streak', value: s.streak },
          { key: 'best', value: q.best },
        ].map((m) => ({ ...m, label: m.key })),
      );
    }
    function apply(result: Result | null) {
      if (result === 'miss') {
        world.collide(q);
        game.playSound('hop-crash', { pan: q.lane * 0.38 });
      } else if (result === 'skip') {
        game.playSound('hop-wind', { volume: 0.26 });
      } else if (result) {
        game.addScore(q.points);
        game.showMessage('+' + q.points + '!', 700);
        world.hit(q);
        const evade = q.resolved === 'dodge' && q.last !== 'coin-trail';
        if (!evade && (q.resolved === 'kick' || q.resolved === 'punch' || q.resolved === 'jump'))
          game.playSound('hop-thud', { rate: q.resolved === 'kick' ? 0.84 : 1 });
        const sound = {
          'mystery-cube': 'smash',
          beetle: 'stomp',
          'acorn-shell': 'kick',
          'swooping-owl': 'wind',
          'coin-trail': 'coin',
        }[q.last!];
        game.playSound('hop-' + (evade ? 'wind' : sound), {
          rate: 1 + (q.state.streak % 8) * 0.02,
          pan: q.lane * 0.38,
        });
        if (result === 'frenzy') game.playSound('hop-fanfare');
      }
      report();
    }
    game.onRoundStart(() => {
      q = new Quest(game.random);
      previous = '';
      world.reset();
      report();
    });
    game.onMove((m) => {
      if (q.pending || q.time < q.recoverUntil) return;
      const move = q.move(m.type, m.type === 'dodge' ? m.side : undefined) ?? m.type;
      if (move === 'jump') game.playSound('hop-hop');
      if (move === 'dodge' || move === 'punch' || move === 'kick')
        game.playSound('hop-wind', { volume: 0.23, rate: 1.54 });
      world.react(move);
      report();
    });
    game.onFrame((dt, player) => {
      apply(q.tick(duration - game.remainingMs, player.dodging));
      world.draw(q, dt / 1000);
    });
    game.onRoundEnd(() => {
      theme(meadow);
      game.playSound('hop-bell');
      game.playSound('hop-victory');
    });
    world.draw(q, 0);
  },
});

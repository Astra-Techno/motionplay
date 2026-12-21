import { defineGame } from '@mp/game-kit';
import { Run, type Entity, type Effect } from './run';
import { world } from './world';
import { easy, mode, practice } from './mode';
import SkyHUD from './SkyHUD.vue';
import theme from './art/pursuit.wav';
import coin from '../hop-kingdom/art/coin.wav';
import foot from '../hop-kingdom/art/foot.wav';
import rush from '../hop-kingdom/art/fanfare.wav';
import crash from '../hop-kingdom/art/crash.wav';
import gust from '../hop-kingdom/art/wind.wav';
import land from '../hop-kingdom/art/thud.wav';

const bestKey = 'skybound.distance.v1';
/** Easy runs keep their own best, so they never replace the full game's record. */
const easyBestKey = 'skybound.easy.v1';
function personalBest(key: string) {
  try {
    return Math.max(0, Number(localStorage.getItem(key)) || 0);
  } catch {
    return 0;
  }
}
export default defineGame({
  compactHud: true,
  overlay: SkyHUD,
  async setup(game) {
    void game.loadSounds({ coin, foot, rush, crash, gust, land });
    void game.setMusic(theme);
    const view = await world(game.stage);
    let best = personalBest(bestKey),
      easyBest = personalBest(easyBestKey),
      nextStep = 0,
      steps = 0,
      reported = '',
      newRecord = false;
    const signal = (effect: Effect, o?: Entity) => {
      view.signal(effect, r, o);
      const pan = r.x * 0.22;
      switch (effect) {
        case 'coin':
          game.playSound('coin', {
            volume: 0.46,
            rate: [1, 1.12, 1.26, 1.5, 1.68, 2][(r.coins - 1) % 6],
            pan,
          });
          break;
        case 'rush':
          game.playSound('rush', { volume: 0.68 });
          break;
        case 'launch':
          game.playSound('gust', { rate: 1.33, volume: 0.51 });
          break;
        case 'slide':
          game.playSound('gust', { rate: 0.62, volume: 0.69 });
          break;
        case 'dodge':
          game.playSound('gust', { rate: 1.92, volume: 0.31, pan });
          break;
        case 'impact':
          game.playSound('crash', { volume: 1, rate: 0.88, pan });
          break;
        case 'fall':
          game.playSound('gust', { rate: 0.32 });
          break;
        case 'land':
          game.playSound('land', { volume: 0.44, pan });
          break;
      }
    };
    const body = game.cameraControls === true;
    mode.value = body ? 'easy' : 'full';
    let r = new Run(game.random, signal, body, practice.value, easy.value);
    function report() {
      const cue = r.cue;
      const values = {
        cue: cue?.action ?? '',
        timing: cue?.timing ?? '',
        best,
        easyBest,
        practice: +r.practice,
        easy: +r.easy,
        record: +newRecord,
        metres: Math.floor(r.distance),
        coins: r.coins,
        charge: r.charge,
        rush: Math.ceil(r.rush * 10),
        hit: r.hit ?? '',
        clears: r.clears,
      };
      const key = Object.values(values).join('/');
      if (key === reported) return;
      reported = key;
      game.setPanel(Object.entries(values).map(([key, value]) => ({ key, label: key, value })));
    }
    function reset() {
      r = new Run(game.random, signal, body, practice.value, easy.value);
      view.reset();
      newRecord = false;
      nextStep = steps = 0;
      report();
    }
    game.onRoundStart(reset);
    game.onMove((m) => {
      // Camera time stamps are this page's clock when the frame came in, so the age is the
      // tracking delay. The run caps it and ignores it with the keyboard.
      const late = body ? (performance.now() - m.timestampMs) * 0.001 : 0;
      if (m.type === 'dodge') {
        // With a camera the lane follows where the player stands instead.
        if (!body) r.input(m.side);
      } else if (m.type === 'duck') r.input('slide', late);
      else if (m.type === 'jump') r.input('jump', late);
    });
    game.onFrame((ms, player) => {
      if (body && player.hint === 'ok') r.steer(player.sideways);
      const dt = ms * 0.001;
      r.advance(dt);
      if (!r.hit && r.time >= nextStep && !r.slide && r.y === 0) {
        game.playSound('foot', {
          volume: 0.27,
          rate: steps % 2 ? 1.12 : 0.94,
          pan: steps++ % 2 ? 0.17 : -0.17,
        });
        nextStep = r.time + Math.PI / (14.6 + (r.speed - 12) * 0.54);
      }
      if (r.score > game.score) game.addScore(r.score - game.score);
      view.draw(r, dt);
      report();
      if (r.done) game.finish();
    });
    game.onAnyFrame((ms) => {
      if (game.phase === 'ready') view.draw(r, ms * 0.001, true);
    });
    game.onRoundEnd(() => {
      // A practice run has no obstacles, so it never sets a distance record.
      const metres = Math.floor(r.distance);
      if (!r.practice && metres > (r.easy ? easyBest : best)) {
        newRecord = true;
        if (r.easy) easyBest = metres;
        else best = metres;
        try {
          localStorage.setItem(r.easy ? easyBestKey : bestKey, String(metres));
        } catch {
          /* Private sessions still keep a local best. */
        }
      }
      report();
    });
    report();
    view.draw(r, 0, true);
  },
});

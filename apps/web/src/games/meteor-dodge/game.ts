/** Meteor Dodge: dodge the burning rocks, jump the spikes, duck under the ship, smash the crystal. */
import { createHero, defineGame, type BodyState } from '@mp/game-kit';
import {
  MeteorRules,
  RULES,
  type Lane,
  type Meteor,
  type MeteorEvent,
  type MeteorKind,
} from './rules';
import { createMeteorView, speedOf } from './meteorView';
import fireSound from './assets/sounds/fire.ogg?url';
import jumpSound from './assets/sounds/jump.ogg?url';
import shipSound from './assets/sounds/ship.ogg?url';
import spikesSound from './assets/sounds/spikes.ogg?url';
import swingSound from './assets/sounds/swing.ogg?url';
import musicUrl from './assets/music.ogg?url';
import { GROUND_Y, LANE_WIDTH, createWorld } from './world';

/** Ground speed at which the hero's running steps look right, in units per ms. */
const RUN_SPEED = 0.02;
/** A smash runs in slow motion for a moment. */
const SLOW_MS = 260;
const SLOW = 0.35;
/** The call for each kind is shown this many times, then the player knows. */
const CALLS = 3;
function callFor({ kind, lanes }: Meteor): string {
  if (kind === 'low') return 'JUMP!';
  if (kind === 'high') return 'DUCK!';
  if (kind === 'crystal') return 'PUNCH!';
  const left = lanes.includes(-1) ? '' : '◀ ';
  const right = lanes.includes(1) ? '' : ' ▶';
  return `${left}DODGE${right}`;
}

/** Heard as it rushes past; the crystal is silent unless it breaks. */
const PASSING: Record<MeteorKind, string | null> = {
  rock: 'fire',
  low: 'spikes',
  high: 'ship',
  crystal: null,
};
const PASSING_FROM_MS = 420;

const laneOf = (p: BodyState): Lane => (p.dodging === 'left' ? -1 : p.dodging === 'right' ? 1 : 0);

export default defineGame({
  roundSeconds: RULES.roundSeconds,
  cardOnLeft: true,
  async setup(game) {
    const [world, view, hero] = await Promise.all([
      createWorld(game),
      createMeteorView(game),
      createHero(game),
    ]);
    void game.setMusic(musicUrl);
    void game.loadSounds({
      fire: fireSound,
      ship: shipSound,
      spikes: spikesSound,
      swing: swingSound,
      jump: jumpSound,
    });
    const rules = new MeteorRules(game.random);
    hero.root.position.y = GROUND_Y;

    /** Beside the card and closer to the camera between rounds. */
    const waiting = (): boolean => game.phase !== 'playing' && game.phase !== 'countdown';
    const calls = new Map<MeteorKind, number>();
    let lane: Lane = 0;
    let groundSpeed = RUN_SPEED;
    let slowMs = 0;
    let smashed = 0;
    let lastHeard = 0;
    /** Sounds of everything that is about to pass, from its side. */
    const playPassing = (): void => {
      for (const m of rules.meteors) {
        if (m.id <= lastHeard || m.arrivesIn > PASSING_FROM_MS) continue;
        lastHeard = m.id;
        const name = PASSING[m.kind];
        const side = m.kind === 'rock' ? m.lanes.reduce<number>((a, b) => a + b, 0) : 0;
        const volume = name === 'ship' ? 0.5 : 1; // its deep rumble carries far
        if (name) game.playSound(name, { volume, pan: side * 0.5, rate: m.id % 2 ? 0.94 : 1.06 });
      }
    };
    const showPanel = (): void =>
      game.setPanel([
        { key: 'shields', label: 'Shields', value: '♥'.repeat(rules.shields) || '–' },
        { key: 'smashed', label: 'Crystals', value: smashed },
      ]);

    const handle = ({ type, meteor }: MeteorEvent): void => {
      switch (type) {
        case 'launch':
          groundSpeed = speedOf(meteor);
          break;
        case 'warn': {
          const n = (calls.get(meteor.kind) ?? 0) + 1;
          calls.set(meteor.kind, n);
          game.playSound('warn', { volume: 0.7 });
          if (n <= CALLS) game.showMessage(callFor(meteor), 1100);
          break;
        }
        case 'avoided':
          game.addScore(RULES.pointsAvoid);
          game.playSound('good');
          break;
        case 'hit':
          view.burst(meteor);
          world.shake();
          hero.stumble();
          game.playSound('hit');
          game.showMessage('Oops!', 700);
          showPanel();
          if (rules.shields === 0) game.finish();
          break;
        case 'missed': // no penalty: it just flies past
          break;
      }
    };

    game.onRoundStart(() => {
      rules.reset();
      view.clear();
      calls.clear();
      smashed = 0;
      showPanel();
    });
    game.onFrame((realMs, player) => {
      slowMs = Math.max(0, slowMs - realMs);
      const dtMs = slowMs > 0 && !game.stage.reducedMotion ? realMs * SLOW : realMs;
      lane = laneOf(player);
      const pose = { lane, airborne: player.airborne, ducking: player.ducking };
      rules.update(dtMs, pose).forEach(handle);
      playPassing();
      view.draw(rules.meteors, dtMs);
      world.advance(groundSpeed * dtMs);
      hero.setPace(Math.min(1.6, groundSpeed / RUN_SPEED) * (dtMs / Math.max(1, realMs)));
    });
    game.onMove((move) => {
      if (move.type === 'jump') game.playSound('jump', { rate: 1.25 });
      else if (move.type === 'duck') game.playSound('swing', { rate: 0.7, volume: 0.7 });
      else if (move.type === 'dodge')
        game.playSound('swing', { volume: 0.8, pan: move.side === 'left' ? -0.5 : 0.5 });
      else game.playSound('swing', { rate: 1.2 });
      if (move.type !== 'punch' && move.type !== 'kick') return;
      const target = rules.attack();
      if (!target) return;
      smashed++;
      slowMs = SLOW_MS;
      view.burst(target);
      game.addScore(RULES.pointsSmash);
      game.playSound('smash');
      showPanel();
    });
    game.onAnyMove(hero.react);
    game.onRoundEnd(() => {
      view.clear();
      game.playSound('win');
    });
    game.onAnyFrame((dtMs) => {
      const x = game.phase === 'playing' ? lane * LANE_WIDTH : waiting() ? 3.1 : 0;
      const z = waiting() ? -0.6 : 0;
      hero.root.position.z += (z - hero.root.position.z) * (1 - Math.exp(-dtMs / 180));
      hero.root.position.x += (x - hero.root.position.x) * (1 - Math.exp(-dtMs / 70));
    });
    showPanel();
  },
});

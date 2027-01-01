import { watch } from 'vue';
import {
  defineGame,
  exhibition,
  getVoice,
  nameFromSpeech,
  sharedVoice,
  voiceSettings,
} from '@mp/game-kit';
import { arena } from './arena';
import { loadHall } from './hall';
import { Rally, courtX, courtHalf, type Effect, type Shot, type Vec } from './rally';
import { NO_POSE, measure, readPose, shotsOf, type PoseRead } from './poses';
import { BodyCheck } from './bodyCheck';
import { Pace, firstPace } from './pace';
import {
  ArmWatch,
  bestKeyOf,
  calmOf,
  extraOf,
  freshPlay,
  paceOf,
  play,
  secondsOf,
  wishesOf,
} from './play';
import { actions, hud, loadBest, saveBest } from './hud';
import { ReadingAge } from './age';
import { Announcer } from './announcer';
import { Guide } from './guide';
import { Usher } from './usher';
import { Practice } from './practice';
import { Coach, allMoves, type Move } from './coach';
import { Fitting } from './fitting';
import { Dance } from './dance';
import { danceSong, fullBandRally, instruments, rallySong } from './songs';
import { addRound, isOver, newBattle, roundOf, teamUp, teamWear, teams, winner } from './teams';
import { createSpeaker } from './speaker';
import { voiceClips } from './voiceClips';
import { settings } from './settings';
import {
  addPlayer,
  battleState,
  commitBattle,
  current,
  forgetNameless,
  isUnnamed,
  keepProfile,
  knownAbout,
  nameCurrent,
  paceFor,
  recordTurn,
  teamIsNew,
  turnState,
  wearOf,
} from './turnStore';
import VolleyHUD from './VolleyHUD.vue';
import smack from './art/smack.ogg';
import chime from './art/chime.ogg';
import cheer from './art/cheer.ogg';
import whoosh from './art/whoosh.ogg';
import boom from './art/boom.ogg';
import crack from './art/crack.ogg';
import rocket from './art/rocket.ogg';
import { sfxWav } from './sfx';
import { loadPerson, type PersonData } from './person';

/** Endless Rally: keep the rally going for two minutes; three missed balls end it sooner. */
export const roundSeconds = 120;
/** The kit waits this long for a player after a start button; so does the wish to practise. */
const practiceWaitsMs = 15_000;
/** Keyboard: a tapped arrow moves this far; held, the player runs. */
const keyStep = 1.1;
const keyRun = 5;
/** Keyboard: how long a key's shot shows on the character. */
const keyShow = 0.35;

/** The player's body; null (simple shapes) if it cannot be loaded. */
async function loadPlayer(): Promise<PersonData | null> {
  try {
    return await loadPerson();
  } catch (err) {
    console.warn('[wall-volley] the player is not loaded, using simple shapes:', err);
    return null;
  }
}

export default defineGame({
  // The game keeps its own clock: practice does not use up the round.
  compactHud: true,
  overlay: VolleyHUD,
  async setup(game) {
    // In a hall nobody is asked for a name, and the scores belong to no team.
    const chosen = { turns: settings.turns, teams: settings.teams };
    const hall = exhibition.on;
    if (hall) Object.assign(settings, { turns: false, teams: false });
    void game.loadSounds({
      // pok, thunk and pop are synthesised in code (sfx.ts); the rest are samples.
      pok: sfxWav('pok'),
      smack,
      thunk: sfxWav('thunk'),
      chime,
      cheer,
      whoosh,
      boom,
      crack,
      pop: sfxWav('pop'),
      rocket,
      ...instruments,
    });
    const body = game.cameraControls === true;
    const [person, hallLook] = await Promise.all([loadPlayer(), loadHall(game.stage)]);
    const view = arena(game.stage, { person, hall: hallLook });
    freshPlay(game.style);
    /** Easier balls than usual: a list of its own. */
    const easier = () => {
      const s = game.style;
      const other = s.noSquat || s.seated || s.slower || s.biggerTargets || s.longerWindows;
      return play.gentle || other;
    };
    const listOf = () => bestKeyOf(play.way, play.level, easier());
    const bests = new Map<string, number>();
    const bestIn = (list: string): number => {
      if (!bests.has(list)) bests.set(list, hall ? 0 : loadBest(list));
      return bests.get(list)!;
    };
    /** The list of the round that runs, and the best on it. */
    let list = listOf();
    let best = bestIn(list);
    let arms = new ArmWatch();
    /** The hand of the last swing: only the kit's moves know it. */
    let swung: 'left' | 'right' = 'right';
    let armsMs = 0;
    function tellArms(what: 'useLeft' | 'useRight' | 'rest') {
      hud.arms = what;
      armsMs = 3500;
      voice.say(what === 'rest' ? 'restArms' : what, { level: 'call' });
    }
    // ---- The voice.
    const deviceVoice = getVoice();
    const speaker = createSpeaker({
      ...sharedVoice(),
      clips: voiceClips,
      choice: () => settings.voice,
      muted: () => game.muted || voiceSettings.volume === 0,
      subtitles: () => settings.voice !== 'off' && voiceSettings.subtitles,
    });
    const voice = new Announcer(speaker.speak, speaker.stop, () => performance.now());
    const guide = new Guide(voice);
    const usher = new Usher(voice);
    let check: BodyCheck | null = null;
    let practice: Practice | null = null;
    let dance: Dance | null = null;
    /** Where the dancer stands: follows the player without a ball to run to. */
    let danceX = 0;
    /** How easily this player's poses count, and how fast their balls fly. */
    let fitting = new Fitting(null, []);
    let known: readonly Move[] = [];
    /** Shows the moves during the first balls; null during the practice. */
    let coach: Coach | null = null;
    let pace = new Pace();
    const age = new ReadingAge();
    /** The ball now flying to the wall was smashed; the last time the screen's edge was lit. */
    let smashed = false,
      lastImpact = -10_000;
    /** The practice button was pressed this long ago or less. */
    let practiseMs = 0;
    /** Practice begins with the round's first frame, after the 3-2-1. */
    let practiceNext = false,
      checkNext = false;
    let leftMs = roundSeconds * 1000;
    let wasPaused = false;
    let voiceCheckMs = 0;
    // Big moments play in slow motion for a moment (not with reduced motion).
    let slowMs = 0,
      lastSlow = -10_000,
      now = 0;
    const slowDown = (ms: number) => {
      if (game.stage.reducedMotion || now - lastSlow < 2500) return;
      slowMs = ms;
      lastSlow = now;
    };
    /** The ball sounds a little higher with every hit of a rally, up to twenty. */
    const risingPitch = () => 0.95 + 0.012 * Math.min(20, r.rally);
    /** One soft pulse, at most every second: never a flicker. */
    const lightEdge = () => {
      if (game.stage.reducedMotion || now - lastImpact < 1000) return;
      lastImpact = now;
      hud.impact++;
    };
    function played(shot: Shot) {
      // With easy arms the limits stay the easy ones: reaching far once asks for nothing more.
      if (!play.gentle) fitting.played(shot);
      const more = play.gentle && shot === 'smash' ? arms.swing(swung) : null;
      if (more) tellArms(more === 'left' ? 'useLeft' : 'useRight');
    }
    const sound = (effect: Effect, at?: Vec) => {
      view.signal(effect, at);
      if (!practice) {
        // A new speed starts with the next ball, never in the middle of a flight.
        if (effect === 'throw') r.tempo = pace.tempo;
        else if (effect === 'hit') pace.hit(false);
        else if (effect === 'perfect' || effect === 'smash') pace.hit(true);
        else if (effect === 'miss') pace.miss();
      }
      if (practice) practice.signal(effect);
      else {
        if ((effect === 'hit' || effect === 'perfect' || effect === 'smash') && r.lastShot)
          played(r.lastShot);
        coach?.signal(effect);
        if (game.phase === 'playing') guide.signal(effect, r, best, coach?.hint);
      }
      const pan = at ? Math.max(-1, Math.min(1, at.x / 5)) : 0;
      switch (effect) {
        case 'hit':
          game.playSound('pok', { volume: 0.7, rate: risingPitch() + game.random() * 0.06, pan });
          break;
        case 'perfect':
          game.playSound('pok', { volume: 0.85, rate: 1.1 * risingPitch(), pan });
          game.playSound('good', { volume: 0.35, pan });
          break;
        case 'smash':
          game.playSound('smack', { volume: 1, pan });
          game.playSound('boom', { volume: 0.8, pan });
          game.playSound('whoosh', { volume: 0.55, pan });
          smashed = true;
          lightEdge();
          break;
        case 'wall':
          game.playSound('thunk', {
            volume: smashed ? 0.9 : 0.55,
            rate: 0.9 + game.random() * 0.2,
            pan,
          });
          if (smashed) game.playSound('boom', { volume: 0.9, rate: 0.8, pan });
          smashed = false;
          break;
        case 'target':
          game.playSound('chime', { volume: 0.75, pan });
          game.playSound('cheer', { volume: 0.35, rate: 0.95 + game.random() * 0.1 });
          break;
        case 'gold':
          game.playSound('chime', { volume: 0.85, rate: 1.26, pan });
          game.playSound('good', { volume: 0.4, pan });
          game.playSound('cheer', { volume: 0.5, rate: 1.05 });
          slowDown(300);
          break;
        case 'coconut':
          game.playSound('crack', { volume: 0.9, pan });
          game.playSound('cheer', { volume: 0.45 });
          break;
        case 'balloon':
          game.playSound('pop', { volume: 0.9, pan });
          game.playSound('cheer', { volume: 0.4, rate: 1.1 });
          break;
        case 'firework':
          game.playSound('rocket', { volume: 0.9, pan });
          game.playSound('cheer', { volume: 0.6 });
          break;
        case 'miss':
          game.playSound('warn', { volume: 0.6, pan });
          break;
        case 'floor':
          game.playSound('thunk', { volume: 0.3, rate: 0.7, pan });
          break;
        case 'combo':
          game.playSound('win', { volume: 0.45 });
          game.playSound('cheer', { volume: 0.55 });
          break;
        case 'level':
          game.playSound('win', { volume: 0.45 });
          break;
      }
    };
    let r = new Rally(game.random, sound);
    let goalKey = 0,
      holdMs = 0,
      lastSide: 'left' | 'right' | null = null;
    const keyPose = { set: 0, bump: 0, dig: 0 };
    let pose: PoseRead = NO_POSE;

    function report() {
      hud.score = r.score;
      hud.level = r.level;
      hud.rally = r.rally;
      hud.best = Math.max(best, r.bestRally);
      hud.lives = r.lives;
      hud.left = Number.isFinite(leftMs) ? Math.max(0, Math.ceil(leftMs / 1000)) : null;
      hud.lesson = practice?.lesson ?? null;
      hud.lessonNumber = practice?.number ?? 0;
      hud.check = check?.step ?? null;
      hud.checkNumber = check?.number ?? 0;
      hud.checkHeld = Math.round((check?.progress ?? 0) * 10) / 10;
      hud.dance = dance?.secondsLeft ?? null;
      hud.dancePower = Math.round((dance?.power ?? 0) * 100) / 100;
      const cue = check || dance ? null : r.cue;
      hud.cueShot = cue?.shot ?? null;
      hud.cueMove = cue?.move ?? null;
      hud.cueNow = cue?.now ?? false;
      hud.hint = cue ? (coach?.hint ?? null) : null;
      if (hud.pops.at(-1)?.id !== r.pops.at(-1)?.id) hud.pops = r.pops.slice();
      hud.bestRally = r.bestRally;
      hud.hits = r.hits;
      hud.perfects = r.perfects;
      hud.smashes = r.smashes;
      hud.targets = r.targetsHit;
    }
    function newRally() {
      check = practice = coach = null;
      smashed = false;
      const wishes = wishesOf(game.style, play.gentle);
      r = new Rally(game.random, sound, { ...wishes, endless: play.way !== 'rally' });
      if (!practiceNext) coach = new Coach(r, known, (shot) => fitting.reopen(shot));
      r.tempo = pace.tempo;
      guide.startRound();
      leftMs = secondsOf[play.way] * 1000;
    }
    /** In a hall and in a team battle somebody else plays next: nothing is kept about them. */
    const kept = () => !hall && hud.team === null;
    /** Turns and teams are played with the long rally; the other ways are for whoever stands there. */
    const usual = () => play.way === 'rally';
    function startCheck() {
      checkNext = false;
      let good = false;
      check = new BodyCheck({
        show: (step, first) => {
          guide.check(step, first, good);
          good = false;
        },
        good: () => {
          good = true;
          game.playSound('good', { volume: 0.5 });
        },
      });
    }
    function endCheck(done: BodyCheck) {
      check = null;
      if (!done.measured) return;
      known = ['bump', 'set', 'dig'];
      fitting = new Fitting(done.fit, known);
      if (kept()) keepProfile(hud.player, { fit: done.fit, moves: known });
    }
    function startPractice() {
      practiceNext = false;
      let first = true;
      practice = new Practice(r, {
        teach: (lesson, again) => {
          guide.teach(lesson, again, first);
          first = false;
        },
        praise: () => guide.praiseLesson(),
      });
    }
    function endPractice() {
      known = allMoves;
      if (kept()) keepProfile(hud.player, { fit: fitting.fit, moves: known });
      newRally();
      guide.realGame();
      report();
    }
    actions.practise = () => void (practiseMs = practiceWaitsMs);
    actions.stopFree = () => void (stopNow = true);
    actions.skipPractice = () => (dance ?? check ?? practice)?.skip();
    /** The rally is over: with a camera the player dances before the results come. */
    function endRally() {
      // A short challenge is for a queue, and practice has danced enough.
      if (!usual() || !body || !settings.music || !settings.dance) return game.finish();
      danceX = r.x;
      dance = new Dance({
        mark: (mark) => {
          view.confetti(danceX, mark === 'star');
          game.playSound('cheer', { volume: mark === 'star' ? 0.7 : 0.4 });
          if (mark === 'star') {
            hud.danceStar = true;
            game.playSound('good', { volume: 0.5 });
          } else if (mark === 'nice') voice.say('danceNice', { level: 'call' });
        },
      });
      game.band.energy = 1;
      game.band.play(danceSong);
      game.playSound('cheer', { volume: 0.55 });
      voice.say('dance', { level: 'must' });
      report();
    }
    function danceFrame(d: Dance, ms: number, player: typeof game.player) {
      const seen = player.hint === 'ok';
      d.advance(ms, player);
      if (seen) danceX += (courtX(player.sideways) - danceX) * (1 - Math.exp(-ms / 90));
      view.draw(
        r,
        ms / 1000,
        seen ? readPose(player, fitting.fit) : NO_POSE,
        seen ? player : null,
        false,
        {
          x: danceX,
          beat: game.band.beat ?? 0,
          energy: d.energy,
        },
      );
      report();
      if (d.done) game.finish();
    }

    // ---- Names for taking turns: asked out loud, heard once; a miss keeps "Player 3".
    let asking = 0;
    async function askName() {
      if (!deviceVoice.canListen()) return;
      const run = ++asking;
      const live = () => run === asking;
      turnState.asking = 'asking';
      await voice.sayAndWait('askName');
      if (!live()) return;
      turnState.asking = 'listening';
      const name = nameFromSpeech(await deviceVoice.listen({ ms: 5000 }));
      if (!live()) return;
      turnState.asking = name ? 'idle' : 'missed';
      if (!name) return;
      nameCurrent(name);
      await voice.sayAndWait('hello', name);
    }
    function stopAsking() {
      asking++;
      turnState.asking = 'idle';
      voice.hush();
    }
    /** New players are asked once by themselves; after that with the button. */
    const asked = new Set<string>();
    actions.askName = () => void askName();
    actions.tryVoice = () => {
      hud.voice = speaker.status();
      voice.say('raiseHand', { level: 'must' });
    };
    let farewell = 0;
    /** After a round: how it went, then whose turn it is. */
    async function sayResult(newBest: boolean) {
      const run = ++farewell;
      if (hud.team !== null) return sayBattle(run);
      const last = settings.turns ? turnState.last : null;
      await voice.sayAndWait(newBest ? 'best' : hud.danceStar ? 'danceStar' : 'wellDone');
      if (run !== farewell) return;
      if (last?.leads) await voice.sayAndWait('topRally', last.name);
      if (run !== farewell || !last || current.value === last.name) return;
      await voice.sayAndWait('yourTurn', current.value);
    }

    async function sayBattle(run: number) {
      const language = settings.voice === 'ta' ? 'ta' : 'en';
      await voice.sayAndWait(hud.danceStar ? 'danceStar' : 'wellDone');
      if (run !== farewell) return;
      const battle = battleState.data;
      const won = winner(battle);
      if (won === null) await voice.sayAndWait('yourTurn', teams[teamUp(battle)].spoken[language]);
      else if (won === 'draw') await voice.sayAndWait('draw');
      else await voice.sayAndWait('teamWins', teams[won].spoken[language]);
    }

    function reset() {
      dance = null;
      game.band.play(null);
      hud.danceStar = false;
      newRally();
      view.reset();
      goalKey = holdMs = 0;
      slowMs = 0;
      lastSide = null;
      keyPose.set = keyPose.bump = keyPose.dig = 0;
      hud.newBest = false;
      hud.pops = [];
      report();
    }

    game.onPlayerChange(({ previous }) => {
      if (previous === null) return;
      forgetNameless();
      freshPlay(game.style);
    });
    game.onRoundStart(() => {
      farewell++;
      stopAsking();
      usher.reset();
      wasPaused = false;
      if (settings.turns && !current.value) addPlayer();
      hud.player = settings.turns ? current.value : '';
      hud.way = play.way;
      hud.arms = null;
      stopNow = false;
      arms = new ArmWatch();
      list = listOf();
      best = bestIn(list);
      if (settings.teams && usual()) {
        if (isOver(battleState.data)) commitBattle(newBattle);
        hud.team = teamUp(battleState.data);
        hud.teamRound = roundOf(battleState.data);
      } else hud.team = null;
      practiceNext = practiseMs > 0;
      practiseMs = 0;
      checkNext = body && practiceNext;
      // Both teams start with the same balls, whoever plays.
      const about = kept() ? knownAbout(hud.player) : { fit: null, moves: [] };
      known = hud.team === null || teamIsNew(hud.team) ? about.moves : allMoves;
      fitting = new Fitting(about.fit, about.moves);
      // A battle is the same for both teams; else the chosen speed, or the player's own.
      const last = kept() ? paceFor(hud.player) : firstPace;
      pace =
        hud.team === null ? paceOf(play.level, last, calmOf(game.style, play.gentle)) : new Pace();
      reset();
      if (play.way.startsWith('quick') && !practiceNext) voice.say('quickGo', { level: 'call' });
    });
    game.onMove((m) => {
      if (m.type === 'punch') {
        swung = m.hand;
        r.show('smash');
        return;
      }
      if (body) {
        // With a camera, poses come from the body picture each frame; a squat also counts at once.
        if (m.type === 'duck') r.show('dig');
        return;
      }
      if (m.type === 'dodge') {
        goalKey = Math.max(
          -courtHalf,
          Math.min(courtHalf, goalKey + (m.side === 'left' ? -1 : 1) * keyStep),
        );
        lastSide = m.side;
        holdMs = 0;
      } else if (m.type === 'jump') {
        r.show('set');
        keyPose.set = keyShow;
      } else if (m.type === 'kick') {
        r.show('bump');
        keyPose.bump = keyShow;
      } else if (m.type === 'duck') {
        r.show('dig');
        keyPose.dig = keyShow;
      }
    });
    /** The stop button of a practice without an end. */
    let stopNow = false;
    game.onFrame((ms, player) => {
      now += ms;
      if (armsMs > 0 && (armsMs -= ms) <= 0) hud.arms = null;
      if (dance) {
        danceFrame(dance, ms, player);
        return;
      }
      if (wasPaused) {
        // The ball starts from the wall again, so nobody comes back to a ball in their face.
        wasPaused = false;
        r.restart();
      }
      if (checkNext) startCheck();
      if (check?.done) endCheck(check);
      if (practiceNext && !check) startPractice();
      if (practice?.done) endPractice();
      // The camera lost the player: everything waits at once, before the round even pauses.
      if (body && player.hint !== 'ok') {
        view.draw(r, 0, NO_POSE, null);
        return;
      }
      if (check) {
        // The ball waits; the character copies the player, so they see that the pose arrives.
        check.advance(ms, measure(player));
        view.draw(r, ms / 1000, readPose(player, fitting.fit), player);
        report();
        return;
      }
      // Slow motion eases in and out: 40 % speed at its deepest.
      const slow = slowMs > 0 ? 0.4 + 0.6 * (1 - Math.sin(Math.PI * Math.min(1, slowMs / 420))) : 1;
      slowMs = Math.max(0, slowMs - ms);
      const dt = (ms / 1000) * slow;
      if (body) {
        if (player.hint === 'ok') fitting.read(ms, measure(player));
        pose = player.hint === 'ok' ? readPose(player, fitting.fit) : NO_POSE;
        for (const shot of shotsOf(pose)) r.show(shot);
        r.aim = pose.aim;
        if (player.hint === 'ok') r.steer(courtX(player.sideways));
      } else {
        // Held arrows run after a short tap delay.
        if (player.dodging && player.dodging === lastSide) {
          holdMs += ms;
          if (holdMs > 220)
            goalKey = Math.max(
              -courtHalf,
              Math.min(courtHalf, goalKey + (player.dodging === 'left' ? -1 : 1) * keyRun * dt),
            );
        }
        r.steer(goalKey);
        keyPose.set = Math.max(0, keyPose.set - dt);
        keyPose.bump = Math.max(0, keyPose.bump - dt);
        keyPose.dig = Math.max(0, keyPose.dig - dt);
        pose = { set: keyPose.set > 0, bump: keyPose.bump > 0, dig: keyPose.dig > 0, aim: 0 };
      }
      // The music under the real rally: another instrument every few hits, back to the drum on a miss.
      if (!practice && settings.music) {
        game.band.energy = r.rally / fullBandRally;
        game.band.play(rallySong);
      }
      // The ball goes to where the character's hands are drawn: the player's own hands.
      r.hands = view.hands();
      r.extraLate = (body ? age.extra : 0) + extraOf(game.style);
      r.advance(dt);
      if (practice) practice.advance(ms / 1000);
      else {
        leftMs -= ms;
        guide.time(leftMs / 1000);
        if (play.gentle && arms.advance(ms / 1000)) tellArms('rest');
      }
      if (r.score > game.score) game.addScore(r.score - game.score);
      view.draw(r, dt, pose, body ? player : null);
      report();
      if (r.done || leftMs <= 0 || stopNow) endRally();
    });
    game.onAnyFrame((ms, player) => {
      const phase = game.phase;
      age.update(player.timestampMs, performance.now());
      // On the start screen the character wears the shirt of whoever is next.
      const wearer = phase === 'ready' ? current.value : hud.player;
      if (settings.teams) {
        const team = phase === 'ready' ? null : hud.team;
        view.wear(
          team === null
            ? teamWear(teamUp(battleState.data), roundOf(battleState.data))
            : teamWear(team, hud.teamRound),
        );
      } else view.wear(wearOf(settings.turns ? wearer : ''));
      // A dancer who walks off has finished dancing.
      if (dance && phase === 'paused') game.finish();
      voiceCheckMs -= ms;
      if (voiceCheckMs <= 0) {
        // The app tells what its voice can do a moment after the page loads.
        voiceCheckMs = 1000;
        hud.voice = speaker.status();
        hud.canAsk = deviceVoice.canListen();
      }
      if (phase === 'playing') {
        usher.resumed();
        return;
      }
      practiseMs = Math.max(0, practiseMs - ms);
      if (body) guidePlayer(phase, ms, player);
      if (phase === 'paused') wasPaused = true;
      const dt = ms / 1000;
      // Between rounds the character still copies the player's arms and squats.
      const shown = body && player.hint === 'ok' ? readPose(player, fitting.fit) : NO_POSE;
      view.draw(
        r,
        phase === 'countdown' || phase === 'paused' ? 0 : dt,
        shown,
        body ? player : null,
        phase !== 'countdown' && phase !== 'paused',
      );
      if (phase === 'countdown' || phase === 'paused') report();
    });
    /** Between rounds and during a pause: where to stand, how to start, and new players' names. */
    function guidePlayer(phase: typeof game.phase, ms: number, player: typeof game.player) {
      if (phase === 'paused') usher.paused(ms, player.hint);
      else if (phase === 'countdown') usher.resumed();
      else {
        const quiet = turnState.asking === 'asking' || turnState.asking === 'listening';
        const name = current.value;
        if (
          settings.turns &&
          settings.voice !== 'off' &&
          !quiet &&
          !voice.busy &&
          player.hint === 'ok' &&
          isUnnamed(name) &&
          !asked.has(name)
        ) {
          asked.add(name);
          void askName();
          return;
        }
        usher.waiting(ms, player.hint, quiet);
      }
    }
    game.onRoundEnd(() => {
      // A round without a single ball played says nothing about the player.
      // In a hall the next one may be a small child: nobody's speed is handed on.
      if (r.hits > 0 && kept() && play.level === 'adaptive' && !easier())
        keepProfile(hud.player, { pace: pace.next });
      if (coach && r.hits > 0 && kept() && !play.gentle)
        keepProfile(hud.player, { fit: fitting.fit, moves: coach.known });
      check = practice = coach = null;
      dance = null;
      game.band.play(null);
      report();
      game.report({
        mode: hud.team !== null ? 'teams' : play.way,
        level: hud.team !== null ? 'adaptive' : play.level,
        ended: play.way === 'free' ? 'practice' : r.hits === 0 ? 'failed' : 'done',
        score: game.score,
        stats: {
          hits: r.hits,
          bestRally: r.bestRally,
          perfects: r.perfects,
          smashes: r.smashes,
          targets: r.targetsHit,
          partyHits: r.partyHits,
          level: r.level,
          danceStar: +hud.danceStar,
          gentle: +easier(),
        },
      });
      // Practice sets no record: it can go on for an hour.
      const beaten = play.way !== 'free' && r.bestRally > best;
      if (hud.team !== null) commitBattle(addRound(battleState.data, r.score, Date.now()));
      else if (settings.turns && usual()) recordTurn(r.bestRally, r.score);
      if (settings.voice !== 'off') void sayResult(beaten);
      if (beaten) {
        best = r.bestRally;
        bests.set(list, best);
        hud.newBest = true;
        if (!hall) saveBest(list, best);
      }
      hud.best = best;
      game.playSound('win', { volume: 0.55 });
    });
    /** The start screen shows the best of what is chosen on it. */
    const stopChoice = watch(
      [play, () => ({ ...game.style })],
      ([, style], [, old]) => {
        if (style.level !== old?.level) play.level = style.level ?? 'adaptive';
        if (game.phase === 'ready') hud.best = bestIn(listOf());
      },
      { flush: 'sync' },
    );
    hud.best = best;
    report();
    view.draw(r, 0, NO_POSE, null, true);
    return () => {
      stopChoice();
      if (hall) Object.assign(settings, chosen);
      game.band.play(null);
      asking++;
      farewell++;
      speaker.stop();
      actions.practise =
        actions.stopFree =
        actions.skipPractice =
        actions.askName =
        actions.tryVoice =
          () => {};
    };
  },
});

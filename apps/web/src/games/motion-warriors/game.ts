/**
 * Motion Warriors: one-to-one fighting against the computer, with the
 * player's whole body. Punch, guard, dodge, duck, charge and unleash.
 *
 * Flow: the kit owns camera/pairing, raise-a-hand start, 3-2-1, pause and
 * the result card. This game owns its screens (home, select, tutorial,
 * training, settings) in the overlay before and between kit rounds; one
 * kit round is one best-of-three match (or one training session). Camera
 * video never leaves the device; only gestures reach the combat sim.
 *
 * Optimisations owned by this shell (docs/optimisations.md): the HUD, the
 * procedural arena/fighters/effects modules and the audio synth are
 * lazy-loaded chunks (dynamic import), so the game chunk itself is the
 * small coordinator; the pure sim (combat/AI/gestures/career/save/i18n)
 * stays static because setup needs it immediately. The frame loop is
 * allocation-free in its hot paths (double-buffered gesture frame, pooled
 * effect vectors, index-walked combat events, throttled HUD sync), music
 * is the kit band playing synthesised per-arena loops, and a quality-tier
 * change that crosses the low-detail boundary rebuilds the scene dressing
 * at the new detail when a menu screen is showing. No Math.random:
 * gameplay randomness is the kit's seeded `game.random`.
 */
import { defineAsyncComponent, watch } from 'vue';
import {
  chooseLanguage,
  chosenLanguage,
  createMoti,
  defineGame,
  exhibition,
  language,
  LineDeck,
  newPlayerIn,
  readClips,
  sharedVoice,
  voiceSettings,
} from '@mp/game-kit';
import type { BodyState, Game, RoundLevel } from '@mp/game-kit';
import { ui, setUi, GESTURE_ORDER } from './ui';
import type { UiAction } from './ui';
import {
  FIGHTERS,
  fighterById,
  type ArenaId,
  type Difficulty,
  type FighterAction,
  type FighterId,
  type GestureKind,
} from './types';
import {
  applyGesture,
  createMatch,
  markTelegraph,
  pauseMatch,
  resumeMatch,
  setCharge,
  setGuard,
  tick,
  type CombatState,
} from './combat';
import { aiDecide, createAi, observePlayerGesture, type AiState } from './ai';
import { createGestureEngine, type GestureFrame } from './gestures';
import type { FighterRig } from './fighters';
import type { MotionArena } from './arena';
import type { MotionEffects } from './effects';
import {
  motiLine,
  motiLineKey,
  motiVariantCount,
  t,
  warriorVoiceLines,
  type MotiKind,
} from './i18n';
import {
  loadSave,
  defaultSave,
  recordMatch,
  recordVisitorMatch,
  recordVenueSession,
  resetSave,
  storeSave,
  updateSettings,
  type WarriorSave,
} from './persistence';
import {
  difficultyFor,
  levelOf,
  newlyUnlocked,
  rankForXp,
  recommendDifficulty,
  trainingGrade,
  trainingScore,
  unlocksForXp,
  xpForMatch,
} from './career';

const voiceClips = readClips(
  import.meta.glob<string>('./art/voice/{en,ta}/*.{mp3,ogg,wav,m4a}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
  warriorVoiceLines,
);

const TRAINING_SECONDS = 60;
const ATTRACT_AFTER_MS = 45_000;
/** A round nobody comes back to ends after this long, so that the next player can start. */
const ABANDON_MS = 10_000;
/** No frames for longer than this: the page stood still (a menu, the organiser), not the player. */
const STOOD_STILL_MS = 300;
/** Career ladder by rank index (hoisted: no per-match array allocation). */
const CAREER_LADDER: readonly FighterId[] = ['cyber', 'agni', 'titan', 'cyber', 'titan', 'titan'];
/** The five levels in the three words of the family's list of rounds. */
const ROUND_LEVEL: Readonly<Record<Difficulty, RoundLevel>> = {
  kids: 'easy',
  beginner: 'easy',
  normal: 'normal',
  hard: 'hard',
  master: 'hard',
};
const CAREER_DIFFS: readonly Difficulty[] = [
  'kids',
  'beginner',
  'normal',
  'hard',
  'master',
  'master',
];
/** Deterministic attract-mode pose cycle (seeded by step, never random). */
const ATTRACT_POSES: readonly FighterAction[] = ['punch-left', 'guard', 'punch-right', 'duck'];
const ATTRACT_STEP_MS = 1600;
/** HUD match sync cadence; events/phase/combo changes sync at once. */
const HUD_SYNC_MS = 100;

/** Mutable twin of effects' Vec3Like, for pooled effect positions. */
interface MutableVec {
  x: number;
  y: number;
  z: number;
}

/**
 * Mutable twin of GestureFrame for the pooled frame adapter. The gesture
 * engine retains exactly one previous frame, so two alternating buffers
 * are enough: the frame being written is never the one retained.
 */
interface MutableJoint {
  x: number;
  y: number;
  visible: boolean;
}
type JointName =
  'nose' | 'leftShoulder' | 'rightShoulder' | 'leftWrist' | 'rightWrist' | 'leftHip' | 'rightHip';
interface MutableFrame {
  timestampMs: number;
  joints: Record<JointName, MutableJoint | null>;
  arms: { left: number | null; right: number | null };
  lean: number;
  sideways: number;
  drop: number;
  dodging: 'left' | 'right' | null;
  ducking: boolean;
  bothRaised: boolean;
  confidence: number;
  tracked: boolean;
}
const makeFrameBuffer = (): {
  frame: MutableFrame;
  joints: Record<JointName, MutableJoint>;
} => {
  const joint = (): MutableJoint => ({ x: 0, y: 0, visible: false });
  const joints = {
    nose: joint(),
    leftShoulder: joint(),
    rightShoulder: joint(),
    leftWrist: joint(),
    rightWrist: joint(),
    leftHip: joint(),
    rightHip: joint(),
  };
  return {
    joints,
    frame: {
      timestampMs: 0,
      joints: { ...joints },
      arms: { left: null, right: null },
      lean: 0,
      sideways: 0,
      drop: 0,
      dodging: null,
      ducking: false,
      bothRaised: false,
      confidence: 0,
      tracked: false,
    },
  };
};

export default defineGame({
  // Lazy chunk: the HUD (every screen + its CSS) loads when the overlay
  // mounts, not inside the game coordinator chunk.
  overlay: defineAsyncComponent(() => import('./WarriorHUD.vue')),
  compactHud: true,
  async setup(game: Game) {
    let lowDetail = game.stage.isLowDetail();
    game.stage.usePerspective();
    // Heavy procedural art + audio synth: separate chunks, fetched in
    // parallel. The stage's frustum/occlusion sweep and tier detail are
    // wired through `lowDetail` at build time (and on tier change below);
    // arena/fighters/effects accept only that boolean today.
    const [arenaMod, fightersMod, effectsMod, audioMod] = await Promise.all([
      import('./arena'),
      import('./fighters'),
      import('./effects'),
      import('./audio'),
    ]);
    const { createArena, FLOOR_Y } = arenaMod;
    const { createFighter } = fightersMod;
    const { createEffects } = effectsMod;
    let soundsReady = false;
    void game.loadSounds(audioMod.warriorSfxBytes(lowDetail ? 22050 : 44100)).then(() => {
      soundsReady = true;
    });

    const hall = exhibition.on;
    let save: WarriorSave = loadSave();
    if (hall) {
      save = recordVenueSession(save);
      storeSave(save);
    } else if (newPlayerIn('motion-warriors')) {
      // How hard, and the chair, were the last player's. The career belongs to the device, as before.
      const { difficulty, seated } = defaultSave().settings;
      save = updateSettings(save, { difficulty, seated });
      storeSave(save);
    }
    // This game had a language of its own once; now it is the device's.
    if (chosenLanguage.value === null && save.settings.language === 'ta') chooseLanguage('ta');
    /** A visitor's choices: in memory only, and gone with them. */
    let visitor = defaultSave().settings;
    const moti = createMoti({
      lines: warriorVoiceLines,
      clips: voiceClips,
      muted: () => game.muted || ui.voiceVolume === 0,
      ...sharedVoice(),
    });

    // ---- Scene -------------------------------------------------------
    let arena: MotionArena = createArena(game.scene, game.stage, ui.arena, { lowDetail });
    let effects: MotionEffects = createEffects(game.scene, {
      lowDetail,
      reducedFlash: ui.reducedFlash,
    });
    let playerRig: FighterRig | null = null;
    let rivalRig: FighterRig | null = null;
    const buildFighters = () => {
      playerRig?.dispose();
      rivalRig?.dispose();
      playerRig = createFighter(game.scene, fighterById(ui.playerFighter), {
        facing: 1,
        lowDetail,
      });
      rivalRig = createFighter(game.scene, fighterById(ui.rivalFighter), {
        facing: -1,
        lowDetail,
      });
      playerRig.root.position.set(-2.6, FLOOR_Y, 0);
      rivalRig.root.position.set(2.6, FLOOR_Y, 0);
    };
    const buildArena = (id: ArenaId) => {
      arena.dispose();
      arena = createArena(game.scene, game.stage, id, { lowDetail });
    };

    // ---- State -------------------------------------------------------
    let match: CombatState | null = null;
    let ai: AiState = createAi(ui.difficulty, 1);
    let engine = createGestureEngine({ seated: ui.seated });
    let mode: 'quick' | 'training' | 'career' = 'quick';
    let trainingEndsAt = 0;
    let trainingHits = 0;
    let trainingTarget: GestureKind = 'punch-left';
    let tutorialActive = false;
    let lastInputMs = performance.now();
    let lastEventCount = 0;
    let matchRecorded = false;
    let playedAt: Difficulty = ui.difficulty;
    let seed = 1;
    let motiSeed = 0;
    /** No line twice until the others of its kind were said; the game's own chance stays untouched. */
    const lineDeck = new LineDeck(() => (motiSeed * 0.618034) % 1);
    /** Experience of the match that has just ended. */
    let earned = 0;
    let cueUntilMs = 0;
    let messageUntilMs = 0;
    let lastHudSyncMs = 0;
    let attractStep = 0;
    let attractNextMs = 0;
    // Music: the band plays the arena's synthesised loop; only a change of
    // arena or volume step restarts it, energy follows the screen.
    let musicArena: ArenaId | null = null;
    let musicVolumeStep = -1;
    let musicEnergy = -1;
    const rng = () => game.random();
    // Pooled hot-path objects: gesture frames (double-buffered, see
    // MutableFrame) and effect positions (effects copy the values out).
    const frameBuffers = [makeFrameBuffer(), makeFrameBuffer()];
    let frameFlip = 0;
    const burstAt: MutableVec = { x: 0, y: 0, z: 0 };
    const waveFrom: MutableVec = { x: 0, y: 0, z: 0 };
    const waveTo: MutableVec = { x: 0, y: 0, z: 0 };

    const lang = () => ui.language;
    const say = (kind: MotiKind, level: 'praise' | 'call' | 'must' = 'call') => {
      // The owner wants to hear only what has to be said: then nothing else is shown either.
      if (voiceSettings.talk === 'off' && level !== 'must') return;
      motiSeed += 1;
      const places = Array.from({ length: motiVariantCount(kind) }, (_, i) => String(i));
      const place = Number(lineDeck.draw(kind, places));
      setUi({ subtitle: motiLine(lang(), kind, place) });
      moti.say(motiLineKey(kind, place), { level });
    };
    const syncSaveToUi = () => {
      const unlocks = unlocksForXp(save.career.xp);
      const chosen = hall ? { ...save.settings, ...visitor } : save.settings;
      const { level, seated, calmEffects } = game.style;
      setUi({
        // One language for the whole device, chosen anywhere.
        language: language.value,
        difficulty: (level && difficultyFor(level)) ?? chosen.difficulty,
        seated: chosen.seated || seated,
        reducedFlash: chosen.reducedFlash || calmEffects,
        reducedMotion: chosen.reducedMotion || calmEffects,
        musicVolume: save.settings.musicVolume,
        sfxVolume: save.settings.sfxVolume,
        voiceVolume: save.settings.voiceVolume,
        careerXp: save.career.xp,
        careerRank: rankForXp(save.career.xp).id,
        unlocked: [...unlocks.fighters, ...unlocks.arenas, ...unlocks.costumes],
        exhibition: exhibition.on,
      });
    };
    const persist = () => storeSave(save);
    /** What a button changed: kept by the owner's device, or only for this visitor. */
    const choose = (patch: Partial<WarriorSave['settings']>) => {
      if (hall) visitor = { ...visitor, ...patch };
      else {
        save = updateSettings(save, patch);
        persist();
      }
    };
    syncSaveToUi();
    buildFighters();
    setUi({ screen: exhibition.on ? 'attract' : 'home', match: null, message: '', cue: '' });

    const pickRival = (): FighterId => {
      // Seeded kit randomness, no intermediate arrays.
      let pick = Math.floor(game.random() * (FIGHTERS.length - 1));
      for (const f of FIGHTERS) {
        if (f.id === ui.playerFighter) continue;
        if (pick === 0) return f.id;
        pick -= 1;
      }
      return 'cyber';
    };

    const startMatch = (now: number) => {
      if (mode === 'career') {
        // Career ladder: rival and difficulty climb with rank.
        const rank = rankForXp(save.career.xp).index;
        setUi({ rivalFighter: CAREER_LADDER[Math.min(rank, CAREER_LADDER.length - 1)] });
        if (!exhibition.on)
          setUi({ difficulty: CAREER_DIFFS[Math.min(rank, CAREER_DIFFS.length - 1)] });
      } else if (ui.rivalFighter === ui.playerFighter) {
        setUi({ rivalFighter: pickRival() });
      }
      buildFighters();
      seed += 1;
      playedAt = ui.difficulty;
      const { slower, longerWindows } = game.style;
      ai = { ...createAi(ui.difficulty, seed * 7919), ease: { slower, longerWindows } };
      game.setLevel(ROUND_LEVEL[ui.difficulty]);
      engine = createGestureEngine({ seated: ui.seated });
      match = createMatch(ui.playerFighter, ui.rivalFighter, now);
      lastEventCount = 0;
      matchRecorded = false;
      setUi({
        screen: 'fight',
        match,
        message: t(lang(), 'round', { n: 1 }),
        cue: '',
        combo: 0,
        trackingLost: false,
      });
      messageUntilMs = now + 1800;
      game.playSound('bell', { volume: ui.sfxVolume });
      say('intro', 'must');
    };

    const startTraining = (now: number) => {
      buildFighters();
      engine = createGestureEngine({ seated: ui.seated });
      trainingEndsAt = now + TRAINING_SECONDS * 1000;
      trainingHits = 0;
      trainingTarget = GESTURE_ORDER[0] ?? 'punch-left';
      match = null;
      setUi({
        screen: 'training',
        match: null,
        trainingScore: 0,
        tutorialGesture: trainingTarget,
        message: t(lang(), 'modeTraining'),
      });
      say('encouragement');
    };

    const finishMatch = (now: number) => {
      if (!match || matchRecorded) return;
      matchRecorded = true;
      const won = match.winner === 'player';
      const drawn = match.winner === 'draw';
      const thrown = match.player.hitsLanded + match.player.hitsBlocked;
      const accuracy = thrown === 0 ? 0 : match.player.hitsLanded / thrown;
      const result = {
        won: drawn ? ('draw' as const) : won,
        accuracy,
        perfectDodges: match.player.perfectDodges,
        bestCombo: match.player.bestCombo,
        difficulty: ui.difficulty,
      };
      const xpBefore = save.career.xp;
      earned = xpForMatch(result);
      save = (hall ? recordVisitorMatch : recordMatch)(save, {
        ...result,
        punchesThrown: thrown,
        punchesLanded: match.player.hitsLanded,
        venue: exhibition.on,
        date: new Date().toISOString().slice(0, 10),
      });
      persist();
      syncSaveToUi();
      const fresh = newlyUnlocked(xpBefore, save.career.xp);
      const unlockNote = [...fresh.fighters, ...fresh.arenas, ...fresh.costumes].join(', ');
      setUi({
        screen: 'results',
        match,
        message: drawn ? t(lang(), 'draw') : won ? t(lang(), 'youWin') : t(lang(), 'youLose'),
        xpEarned: earned,
        subtitle: unlockNote ? `Unlocked: ${unlockNote}` : '',
        cue: '',
      });
      game.addScore(won ? 100 + match.player.bestCombo * 10 : drawn ? 40 : 10);
      game.playSound(won ? 'win' : 'bell', { volume: ui.sfxVolume });
      if (won) game.playSound('crowd-cheer', { volume: ui.sfxVolume });
      say(won ? 'victory' : 'defeat', 'must');
      playerRig?.setAction(won ? 'victory' : 'defeat', now);
      rivalRig?.setAction(won ? 'defeat' : 'victory', now);
      arena.setCrowdEnergy(won ? 1 : 0.4);
      game.finish();
    };

    // ---- Input -------------------------------------------------------
    // Allocation-free adapter: fills the next pooled frame buffer. The
    // engine retains the previous frame, so buffers alternate.
    const frameOf = (player: BodyState, now: number): GestureFrame => {
      frameFlip = 1 - frameFlip;
      const buffer = frameBuffers[frameFlip]!;
      const { frame, joints } = buffer;
      const j = player.joints;
      const fill = (name: keyof typeof joints) => {
        if (!j) {
          frame.joints[name] = null;
          return;
        }
        const target = joints[name]!;
        const source = j[name];
        target.x = source.x;
        target.y = source.y;
        target.visible = source.visible;
        frame.joints[name] = target;
      };
      fill('nose');
      fill('leftShoulder');
      fill('rightShoulder');
      fill('leftWrist');
      fill('rightWrist');
      fill('leftHip');
      fill('rightHip');
      frame.timestampMs = now;
      frame.arms.left = player.arms.left;
      frame.arms.right = player.arms.right;
      frame.lean = player.lean;
      frame.sideways = player.sideways;
      frame.drop = player.drop;
      frame.dodging = player.dodging;
      frame.ducking = player.ducking;
      frame.bothRaised = player.bothRaised ?? false;
      frame.confidence = player.confidence ?? (j ? 0.9 : 0);
      frame.tracked = j !== null && player.hint === 'ok';
      return frame;
    };

    const playerGesture = (gesture: GestureKind, now: number) => {
      lastInputMs = now;
      if (tutorialActive) {
        if (gesture === ui.tutorialGesture) advanceTutorial(now);
        return;
      }
      if (ui.screen === 'training') {
        if (gesture === trainingTarget) {
          trainingHits += 1;
          const idx = GESTURE_ORDER.indexOf(trainingTarget);
          trainingTarget = GESTURE_ORDER[(idx + 1) % GESTURE_ORDER.length] ?? 'punch-left';
          setUi({
            trainingScore: trainingScore({
              hits: trainingHits,
              attempts: Math.max(trainingHits, 1),
              bestCombo: trainingHits,
            }),
            tutorialGesture: trainingTarget,
          });
          game.playSound('ui-select', { volume: ui.sfxVolume });
          playerRig?.setAction(gestureAction(gesture), now);
        }
        return;
      }
      if (!match || match.phase !== 'fighting') return;
      ai = observePlayerGesture(ai, gesture);
      match = applyGesture(match, 'player', gesture, now);
      playerRig?.setAction(gestureAction(gesture), now);
      if (gesture === 'power') {
        waveFrom.x = -1.8;
        waveFrom.y = FLOOR_Y + 2.2;
        waveFrom.z = 0;
        waveTo.x = 2.6;
        waveTo.y = FLOOR_Y + 2.2;
        waveTo.z = 0;
        effects.powerWave(waveFrom, waveTo, fighterById(ui.playerFighter).element);
        game.playSound(`power-${fighterById(ui.playerFighter).element}`, {
          volume: ui.sfxVolume,
        });
      }
    };

    const gestureAction = (g: GestureKind): FighterAction => g;

    const advanceTutorial = (now: number) => {
      let step = ui.tutorialStep + 1;
      // Nobody has to bend their knees to get through the practice.
      if (GESTURE_ORDER[step] === 'duck' && game.style.noSquat) step += 1;
      game.playSound('ui-select', { volume: ui.sfxVolume });
      if (step >= GESTURE_ORDER.length) {
        tutorialActive = false;
        setUi({ screen: 'select', tutorialStep: 0, tutorialGesture: null, message: '' });
        say('encouragement');
      } else {
        setUi({ tutorialStep: step, tutorialGesture: GESTURE_ORDER[step] ?? null });
        playerRig?.setAction(gestureAction(GESTURE_ORDER[step] ?? 'guard'), now);
      }
    };

    // Kit moves (keyboard and camera both arrive here).
    game.onMove((move) => {
      const now = performance.now();
      if (move.type === 'punch')
        playerGesture(move.hand === 'left' ? 'punch-left' : 'punch-right', now);
      else if (move.type === 'dodge')
        playerGesture(move.side === 'left' ? 'dodge-left' : 'dodge-right', now);
      else if (move.type === 'duck') playerGesture('duck', now);
      else if (move.type === 'jump') playerGesture('charge', now);
      else if (move.type === 'kick') playerGesture('power', now);
    });

    // ---- UI actions --------------------------------------------------
    ui.onAction = (action: UiAction) => {
      const now = performance.now();
      lastInputMs = now;
      switch (action.type) {
        case 'start':
          setUi({ screen: 'home' });
          break;
        case 'mode':
          mode = action.mode;
          setUi({ mode: action.mode, screen: action.mode === 'training' ? 'training' : 'select' });
          if (action.mode === 'training') {
            setUi({ message: t(lang(), 'modeTrainingHint') });
          }
          break;
        case 'fighter':
          setUi({ playerFighter: action.id });
          buildFighters();
          break;
        case 'arena':
          setUi({ arena: action.id });
          buildArena(action.id);
          break;
        case 'difficulty':
          setUi({ difficulty: action.difficulty });
          choose({ difficulty: action.difficulty });
          break;
        case 'begin-fight':
          (document.activeElement as HTMLElement | null)?.blur();
          // Fight screen turns the remote handler off, so Enter / a raised
          // hand reaches the kit and starts the round.
          setUi({ screen: 'fight', match: null, message: t(lang(), 'raiseHand') });
          say('intro');
          break;
        case 'tutorial':
          tutorialActive = true;
          setUi({
            screen: 'tutorial',
            tutorialStep: 0,
            tutorialGesture: GESTURE_ORDER[0] ?? null,
          });
          break;
        case 'tutorial-skip':
          tutorialActive = false;
          setUi({ screen: 'select', tutorialGesture: null });
          break;
        case 'training-start':
          (document.activeElement as HTMLElement | null)?.blur();
          setUi({ screen: 'training', message: t(lang(), 'raiseHand') });
          break;
        case 'pause':
          if (match && match.phase === 'fighting') {
            match = pauseMatch(match, now);
            setUi({ screen: 'pause', match });
          }
          break;
        case 'resume':
          if (match && match.phase === 'paused') {
            match = resumeMatch(match, now);
            setUi({ screen: 'fight', match });
          }
          break;
        case 'rematch':
          setUi({ screen: 'select', message: t(lang(), 'raiseHand') });
          break;
        case 'home':
          match = null;
          tutorialActive = false;
          setUi({ screen: exhibition.on ? 'attract' : 'home', match: null, message: '', cue: '' });
          buildFighters();
          break;
        case 'settings':
          setUi({ screen: 'settings' });
          break;
        case 'setting': {
          const patch: Record<string, unknown> = { [action.key]: action.value };
          const { difficulty } = ui;
          if (action.key === 'language') chooseLanguage(action.value === 'ta' ? 'ta' : 'en');
          else choose(patch as never);
          syncSaveToUi();
          setUi({ difficulty });
          if (action.key === 'seated') engine = createGestureEngine({ seated: ui.seated });
          if (action.key === 'reducedFlash') {
            effects.dispose();
            effects = createEffects(game.scene, { lowDetail, reducedFlash: ui.reducedFlash });
          }
          break;
        }
        case 'reset-progress':
          if (hall) break; // not a visitor's to clear
          save = resetSave();
          persist();
          syncSaveToUi();
          break;
      }
    };

    // ---- Round flow --------------------------------------------------
    /** Training is over and its result is on the screen. */
    let ended: number | null = null;
    let pausedMs = 0;
    /** When the last frame was drawn: what lies between two frames far apart was no play. */
    let framedAt = performance.now();
    game.onRoundStart(() => {
      const now = performance.now();
      lastInputMs = now;
      ended = null;
      pausedMs = 0;
      if (mode === 'training' || ui.screen === 'training') startTraining(now);
      else if (!tutorialActive) startMatch(now);
    });
    game.onRoundEnd(() => {
      const fighting = ui.screen === 'fight' || ui.screen === 'pause';
      const left = fighting && !!match && match.phase !== 'match-end';
      const trained = ended !== null;
      game.report({
        mode: trained ? 'training' : mode,
        level: levelOf(playedAt),
        ended: trained ? 'practice' : left || !match ? 'left' : 'done',
        score: game.score,
        stats: trained
          ? { hits: trainingHits }
          : {
              won: +(match?.winner === 'player'),
              hits: match?.player.hitsLanded ?? 0,
              blocked: match?.player.hitsBlocked ?? 0,
              perfectDodges: match?.player.perfectDodges ?? 0,
              bestCombo: match?.player.bestCombo ?? 0,
              xp: left ? 0 : earned,
            },
      });
      earned = 0;
      if (left) {
        // Kit ended the round (walked away): record nothing, back home.
        setUi({ screen: exhibition.on ? 'attract' : 'home', match: null, cue: '' });
        match = null;
      }
    });
    game.onPlayerChange(({ previous }) => {
      if (previous === null) return;
      // Somebody else: no unfinished match, no choices and no results of the last player.
      match = null;
      tutorialActive = false;
      trainingEndsAt = 0;
      visitor = defaultSave().settings;
      if (hall) {
        mode = 'quick';
        setUi({ mode, playerFighter: 'agni', rivalFighter: 'cyber' });
      }
      syncSaveToUi();
      engine = createGestureEngine({ seated: ui.seated });
      setUi({ screen: hall ? 'attract' : 'home', match: null, message: '', cue: '' });
      buildFighters();
    });

    // ---- Music -------------------------------------------------------
    // Synthesised per-arena loop through the kit band. Restarted only when
    // the arena or the (quantised) music volume changes; energy follows
    // the screen so parts join for the fight. Volume 0 stops the band.
    const syncMusic = () => {
      if (!soundsReady) return;
      const volumeStep = Math.round(ui.musicVolume * 20);
      if (ui.arena !== musicArena || volumeStep !== musicVolumeStep) {
        musicArena = ui.arena;
        musicVolumeStep = volumeStep;
        game.band.play(volumeStep === 0 ? null : audioMod.warriorSong(ui.arena, ui.musicVolume));
      }
      const energy =
        ui.screen === 'fight'
          ? 0.9
          : ui.screen === 'training'
            ? 0.55
            : ui.screen === 'pause'
              ? 0.25
              : ui.screen === 'attract'
                ? 0.45
                : 0.35;
      if (energy !== musicEnergy) {
        musicEnergy = energy;
        game.band.energy = energy;
      }
    };

    // ---- Quality tier ------------------------------------------------
    // The stage sweep re-gates frustum/occlusion on tier change by itself;
    // the built dressing (arena/fighters/effects detail) follows when the
    // tier crosses the low-detail boundary, rebuilt on a menu screen so a
    // fight is never disturbed. High tier keeps its shipped look.
    const syncDetailTier = () => {
      const wanted = game.stage.isLowDetail();
      if (wanted === lowDetail) return;
      // Menu screens only: never disturb a fight, pause pose or results.
      if (
        ui.screen !== 'attract' &&
        ui.screen !== 'home' &&
        ui.screen !== 'select' &&
        ui.screen !== 'settings'
      )
        return;
      lowDetail = wanted;
      buildArena(ui.arena);
      buildFighters();
      effects.dispose();
      effects = createEffects(game.scene, { lowDetail, reducedFlash: ui.reducedFlash });
    };

    // ---- Frame loop --------------------------------------------------
    /**
     * The match runs on the page's clock. While the page stood still, or the kit waits for the
     * player, that time is taken out again: nobody comes back to a round that ran out meanwhile.
     */
    const waitWithPlayer = (now: number, dtMs: number) => {
      const gap = now - framedAt;
      const stood = gap > STOOD_STILL_MS ? gap : 0;
      if (stood && match?.phase === 'fighting')
        match = resumeMatch(pauseMatch(match, framedAt), now);
      framedAt = now;
      const waiting = game.phase === 'paused' || game.phase === 'countdown';
      if (trainingEndsAt > 0) trainingEndsAt += stood || (waiting ? dtMs : 0);
      pausedMs = game.cameraControls && game.phase === 'paused' ? pausedMs + dtMs : 0;
      if (pausedMs > ABANDON_MS) {
        pausedMs = 0;
        game.finish();
      }
      // The kit paused the match, so the kit lets it go on: nobody has to press a button.
      if (kitPaused && game.phase === 'playing') {
        kitPaused = false;
        if (['pause', 'fight'].includes(ui.screen) && match?.phase === 'paused') {
          match = resumeMatch(match, now);
          setUi({ screen: 'fight', match, trackingLost: false });
        }
      }
    };
    let kitPaused = false;
    game.onAnyFrame((dtMs, player) => {
      const now = performance.now();
      waitWithPlayer(now, dtMs);
      syncMusic();
      syncDetailTier();
      arena.update(now, dtMs);
      effects.update(now, dtMs);
      playerRig?.update(now, dtMs);
      rivalRig?.update(now, dtMs);

      // Attract mode for venues: idle home screen becomes the attract
      // loop, stepping through a deterministic pose cycle (previously the
      // same pose was re-triggered every frame, freezing the envelope).
      if (
        exhibition.on &&
        (ui.screen === 'home' || ui.screen === 'attract') &&
        now - lastInputMs > ATTRACT_AFTER_MS
      ) {
        if (ui.screen !== 'attract') {
          setUi({ screen: 'attract' });
          arena.setCrowdEnergy(0.6);
          attractNextMs = 0;
        }
        if (now >= attractNextMs) {
          attractNextMs = now + ATTRACT_STEP_MS;
          playerRig?.setAction(ATTRACT_POSES[attractStep % ATTRACT_POSES.length]!, now);
          rivalRig?.setAction(ATTRACT_POSES[(attractStep + 1) % ATTRACT_POSES.length]!, now);
          attractStep += 1;
        }
      }

      // Nobody is hit while the kit counts down.
      if (game.phase === 'countdown' && ui.screen === 'fight' && match?.phase === 'fighting') {
        kitPaused = true;
        match = pauseMatch(match, now);
        setUi({ match });
      }
      if (game.phase === 'paused' && ui.screen === 'fight' && match?.phase === 'fighting') {
        kitPaused = true;
        match = pauseMatch(match, now);
        setUi({ screen: 'pause', match, trackingLost: true });
      }

      // Gesture engine from camera joints (keyboard arrives via onMove).
      if (
        game.cameraControls &&
        (ui.screen === 'fight' || tutorialActive || ui.screen === 'training')
      ) {
        const frame = frameOf(player, now);
        for (const event of engine.push(frame)) playerGesture(event.kind, now);
        if (match && match.phase === 'fighting') {
          match = setGuard(match, 'player', engine.isGuarding(), now);
          match = setCharge(match, 'player', engine.isCharging(), now);
        }
        const lost = !engine.isTracked();
        if (lost !== ui.trackingLost) setUi({ trackingLost: lost });
        if (lost && match && match.phase === 'fighting') {
          match = pauseMatch(match, now);
          setUi({ match, cue: t(lang(), 'standBack') });
        } else if (
          !lost &&
          match?.phase === 'paused' &&
          ui.screen === 'fight' &&
          game.phase === 'playing'
        ) {
          match = resumeMatch(match, now);
          setUi({ match, cue: '' });
        }
      }

      if (ui.screen === 'training' && trainingEndsAt > 0 && now >= trainingEndsAt) {
        const score = ui.trainingScore;
        setUi({
          screen: 'results',
          message: `${t(lang(), 'modeTraining')} · ${trainingGrade(score)}`,
          subtitle: `${score}`,
          tutorialGesture: null,
        });
        trainingEndsAt = 0;
        ended = score;
        game.addScore(score);
        game.finish();
      }

      if (!match || ui.screen !== 'fight') return;
      if (match.phase === 'fighting') {
        const decision = aiDecide(ai, match, now, rng);
        ai = decision.ai;
        if (decision.telegraph && decision.telegraphGesture) {
          match = markTelegraph(match, 'rival', decision.telegraphGesture, now);
          const cue =
            decision.telegraphGesture === 'power' ? t(lang(), 'cueDuck') : t(lang(), 'cueBlock');
          setUi({ cue });
          cueUntilMs = now + 700;
          rivalRig?.setAction('charge', now);
        }
        if (decision.gesture) {
          match = applyGesture(match, 'rival', decision.gesture, now);
          rivalRig?.setAction(gestureAction(decision.gesture), now);
          if (decision.gesture === 'power') {
            waveFrom.x = 1.8;
            waveFrom.y = FLOOR_Y + 2.2;
            waveFrom.z = 0;
            waveTo.x = -2.6;
            waveTo.y = FLOOR_Y + 2.2;
            waveTo.z = 0;
            effects.powerWave(waveFrom, waveTo, fighterById(ui.rivalFighter).element);
            game.playSound(`power-${fighterById(ui.rivalFighter).element}`, {
              volume: ui.sfxVolume,
            });
          }
        }
        match = setGuard(match, 'rival', match.rival.action === 'guard', now);
      }
      const before = match;
      match = tick(match, now);
      // React to new combat events: sounds, effects, Moti, crowd.
      // Index-walked, no sliced copy per frame.
      const freshCount = match.events.length - lastEventCount;
      for (let i = lastEventCount; i < match.events.length; i++) {
        const event = match.events[i]!;
        if (event.kind === 'hit') {
          game.playSound('punch', { volume: ui.sfxVolume });
          burstAt.x = event.side === 'player' ? 2.6 : -2.6;
          burstAt.y = FLOOR_Y + 2.4;
          burstAt.z = 0;
          effects.burst(
            burstAt,
            fighterById(event.side === 'player' ? ui.playerFighter : ui.rivalFighter).colours.glow,
            0.8,
          );
          (event.side === 'player' ? rivalRig : playerRig)?.setAction('hit', now);
          arena.setCrowdEnergy(0.85);
          if (event.side === 'player') say('rivalHit', 'praise');
        } else if (event.kind === 'blocked') {
          game.playSound('block', { volume: ui.sfxVolume });
          (event.side === 'player' ? rivalRig : playerRig)?.setAction('blocked', now);
        } else if (event.kind === 'perfect-dodge') {
          setUi({ cue: t(lang(), 'perfectDodge') });
          cueUntilMs = now + 900;
          if (event.side === 'player') say('perfectDodge', 'praise');
        } else if (event.kind === 'dodged') {
          game.playSound('dodge-whoosh', { volume: ui.sfxVolume });
        } else if (event.kind === 'round-end') {
          game.playSound('bell', { volume: ui.sfxVolume });
          messageUntilMs = now + 1800;
          setUi({
            message: t(lang(), 'round', { n: Math.min(match.round, 3) }),
          });
          say('roundStart', 'must');
        }
      }
      lastEventCount = match.events.length;
      if (ui.cue && now > cueUntilMs) setUi({ cue: '' });
      if (ui.message && messageUntilMs && now > messageUntilMs && ui.screen === 'fight') {
        messageUntilMs = 0;
        setUi({ message: '' });
      }
      playerRig?.setHealthFraction(match.player.health / 100);
      rivalRig?.setHealthFraction(match.rival.health / 100);
      // The sim returns a fresh state most frames; pushing it into the
      // reactive HUD every frame re-rendered the bars at frame rate.
      // Sync at once on events/phase/combo change, else at HUD_SYNC_MS
      // (the HUD's own ticker drives the round clock; bars transition).
      if (
        freshCount > 0 ||
        match.phase !== before.phase ||
        match.player.combo !== ui.combo ||
        now - lastHudSyncMs >= HUD_SYNC_MS
      ) {
        lastHudSyncMs = now;
        setUi({ match, combo: match.player.combo });
      }
      if (match.phase === 'match-end') finishMatch(now);
    });

    // Recommended difficulty for returning players who never chose one.
    if (
      save.stats.matches >= 3 &&
      !exhibition.on &&
      (game.style.level ?? 'adaptive') === 'adaptive'
    ) {
      const rec = recommendDifficulty({
        matches: save.stats.matches,
        wins: save.career.wins,
        losses: save.career.losses,
        accuracy: save.stats.accuracy,
        defence: save.stats.defence,
      });
      setUi({ difficulty: rec });
    }
    const stopLanguage = watch(language, syncSaveToUi, { flush: 'sync' });
    return () => {
      stopLanguage();
      ui.onAction = null;
      game.band.play(null);
      arena.dispose();
      effects.dispose();
      playerRig?.dispose();
      rivalRig?.dispose();
    };
  },
});

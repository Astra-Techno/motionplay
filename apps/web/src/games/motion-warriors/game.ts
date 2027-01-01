/**
 * Motion Warriors: one-to-one fighting against the computer, with the
 * player's whole body. Punch, guard, dodge, duck, charge and unleash.
 *
 * Flow: the kit owns camera/pairing, raise-a-hand start, 3-2-1, pause and
 * the result card. This game owns its screens (home, select, tutorial,
 * training, settings) in the overlay before and between kit rounds; one
 * kit round is one best-of-three match (or one training session). Camera
 * video never leaves the device; only gestures reach the combat sim.
 */
import {
  createMoti,
  defineGame,
  exhibition,
  readClips,
  sharedVoice,
} from '@mp/game-kit';
import type { BodyState, Game } from '@mp/game-kit';
import WarriorHUD from './WarriorHUD.vue';
import { ui, setUi, GESTURE_ORDER } from './ui';
import type { UiAction } from './ui';
import {
  ARENAS,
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
import { createFighter, type FighterRig } from './fighters';
import { createArena, FLOOR_Y, type MotionArena } from './arena';
import { createEffects, type MotionEffects } from './effects';
import { warriorSfxUrls } from './audio';
import { motiLine, motiLineKey, t, warriorVoiceLines, type MotiKind } from './i18n';
import {
  loadSave,
  recordMatch,
  recordVenueSession,
  resetSave,
  storeSave,
  updateSettings,
  type WarriorSave,
} from './persistence';
import {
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

export default defineGame({
  overlay: WarriorHUD,
  compactHud: true,
  setup(game: Game) {
    const lowDetail = game.stage.isLowDetail();
    game.stage.usePerspective();
    void game.loadSounds(warriorSfxUrls());

    let save: WarriorSave = loadSave();
    if (exhibition.on) save = recordVenueSession(save);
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
    let seed = 1;
    let motiSeed = 0;
    let cueUntilMs = 0;
    let messageUntilMs = 0;

    const lang = () => ui.language;
    const say = (kind: MotiKind, level: 'praise' | 'call' | 'must' = 'call') => {
      motiSeed += 1;
      setUi({ subtitle: motiLine(lang(), kind, motiSeed) });
      moti.say(motiLineKey(kind, motiSeed), { level });
    };
    const syncSaveToUi = () => {
      const unlocks = unlocksForXp(save.career.xp);
      setUi({
        language: save.settings.language,
        difficulty: save.settings.difficulty,
        seated: save.settings.seated,
        reducedFlash: save.settings.reducedFlash,
        reducedMotion: save.settings.reducedMotion,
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
    syncSaveToUi();
    buildFighters();
    setUi({ screen: exhibition.on ? 'attract' : 'home', match: null, message: '', cue: '' });

    const pickRival = (): FighterId => {
      const others = FIGHTERS.map((f) => f.id).filter((id) => id !== ui.playerFighter);
      return others[Math.floor(game.random() * others.length)] ?? 'cyber';
    };

    const startMatch = (now: number) => {
      if (mode === 'career') {
        // Career ladder: rival and difficulty climb with rank.
        const rank = rankForXp(save.career.xp).index;
        const ladder: FighterId[] = ['cyber', 'agni', 'titan', 'cyber', 'titan', 'titan'];
        const diffs: Difficulty[] = ['kids', 'beginner', 'normal', 'hard', 'master', 'master'];
        setUi({ rivalFighter: ladder[Math.min(rank, ladder.length - 1)] });
        if (!exhibition.on) setUi({ difficulty: diffs[Math.min(rank, diffs.length - 1)] });
      } else if (ui.rivalFighter === ui.playerFighter) {
        setUi({ rivalFighter: pickRival() });
      }
      buildFighters();
      seed += 1;
      ai = createAi(ui.difficulty, seed * 7919);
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
      save = recordMatch(save, {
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
        xpEarned: xpForMatch(result),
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
    const frameOf = (player: BodyState, now: number): GestureFrame => {
      const j = player.joints;
      const joint = (name: keyof NonNullable<BodyState['joints']>) =>
        j ? { x: j[name].x, y: j[name].y, visible: j[name].visible } : null;
      return {
        timestampMs: now,
        joints: {
          nose: joint('nose'),
          leftShoulder: joint('leftShoulder'),
          rightShoulder: joint('rightShoulder'),
          leftWrist: joint('leftWrist'),
          rightWrist: joint('rightWrist'),
          leftHip: joint('leftHip'),
          rightHip: joint('rightHip'),
        },
        arms: player.arms,
        lean: player.lean,
        sideways: player.sideways,
        drop: player.drop,
        dodging: player.dodging,
        ducking: player.ducking,
        bothRaised: player.bothRaised ?? false,
        confidence: player.confidence ?? (j ? 0.9 : 0),
        tracked: j !== null && player.hint === 'ok',
      };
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
        effects.powerWave(
          { x: -1.8, y: FLOOR_Y + 2.2, z: 0 },
          { x: 2.6, y: FLOOR_Y + 2.2, z: 0 },
          fighterById(ui.playerFighter).element,
        );
        game.playSound(`power-${fighterById(ui.playerFighter).element}`, {
          volume: ui.sfxVolume,
        });
      }
    };

    const gestureAction = (g: GestureKind): FighterAction => g;

    const advanceTutorial = (now: number) => {
      const step = ui.tutorialStep + 1;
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
      if (move.type === 'punch') playerGesture(move.hand === 'left' ? 'punch-left' : 'punch-right', now);
      else if (move.type === 'dodge') playerGesture(move.side === 'left' ? 'dodge-left' : 'dodge-right', now);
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
          save = updateSettings(save, { difficulty: action.difficulty });
          persist();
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
          save = updateSettings(save, patch as never);
          persist();
          syncSaveToUi();
          if (action.key === 'seated') engine = createGestureEngine({ seated: ui.seated });
          if (action.key === 'reducedFlash') {
            effects.dispose();
            effects = createEffects(game.scene, { lowDetail, reducedFlash: ui.reducedFlash });
          }
          break;
        }
        case 'reset-progress':
          save = resetSave();
          persist();
          syncSaveToUi();
          break;
      }
    };

    // ---- Round flow --------------------------------------------------
    game.onRoundStart(() => {
      const now = performance.now();
      lastInputMs = now;
      if (mode === 'training' || ui.screen === 'training') startTraining(now);
      else if (!tutorialActive) startMatch(now);
    });
    game.onRoundEnd(() => {
      if (ui.screen === 'fight' && match && match.phase !== 'match-end') {
        // Kit ended the round (walked away): record nothing, back home.
        setUi({ screen: exhibition.on ? 'attract' : 'home', match: null, cue: '' });
        match = null;
      }
    });

    // ---- Frame loop --------------------------------------------------
    game.onAnyFrame((dtMs, player) => {
      const now = performance.now();
      arena.update(now, dtMs);
      effects.update(now, dtMs);
      playerRig?.update(now, dtMs);
      rivalRig?.update(now, dtMs);

      // Attract mode for venues: idle home screen becomes the attract loop.
      if (
        exhibition.on &&
        (ui.screen === 'home' || ui.screen === 'attract') &&
        now - lastInputMs > ATTRACT_AFTER_MS
      ) {
        setUi({ screen: 'attract' });
        arena.setCrowdEnergy(0.6);
        playerRig?.setAction('punch-left', now);
        rivalRig?.setAction('guard', now);
      }

      if (game.phase === 'paused' && ui.screen === 'fight' && match?.phase === 'fighting') {
        match = pauseMatch(match, now);
        setUi({ screen: 'pause', match, trackingLost: true });
      }

      // Gesture engine from camera joints (keyboard arrives via onMove).
      if (game.cameraControls && (ui.screen === 'fight' || tutorialActive || ui.screen === 'training')) {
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
        } else if (!lost && match && match.phase === 'paused' && ui.screen === 'fight') {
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
        game.addScore(score);
        game.finish();
      }

      if (!match || ui.screen !== 'fight') return;
      if (match.phase === 'fighting') {
        const decision = aiDecide(ai, match, now, () => game.random());
        ai = decision.ai;
        if (decision.telegraph && decision.telegraphGesture) {
          match = markTelegraph(match, 'rival', decision.telegraphGesture, now);
          const cue =
            decision.telegraphGesture === 'power'
              ? t(lang(), 'cueDuck')
              : t(lang(), 'cueBlock');
          setUi({ cue });
          cueUntilMs = now + 700;
          rivalRig?.setAction('charge', now);
        }
        if (decision.gesture) {
          match = applyGesture(match, 'rival', decision.gesture, now);
          rivalRig?.setAction(gestureAction(decision.gesture), now);
          if (decision.gesture === 'power') {
            effects.powerWave(
              { x: 1.8, y: FLOOR_Y + 2.2, z: 0 },
              { x: -2.6, y: FLOOR_Y + 2.2, z: 0 },
              fighterById(ui.rivalFighter).element,
            );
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
      const fresh = match.events.slice(lastEventCount);
      lastEventCount = match.events.length;
      for (const event of fresh) {
        if (event.kind === 'hit') {
          game.playSound('punch', { volume: ui.sfxVolume });
          const x = event.side === 'player' ? 2.6 : -2.6;
          effects.burst(
            { x, y: FLOOR_Y + 2.4, z: 0 },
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
      if (ui.cue && now > cueUntilMs) setUi({ cue: '' });
      if (ui.message && messageUntilMs && now > messageUntilMs && ui.screen === 'fight') {
        messageUntilMs = 0;
        setUi({ message: '' });
      }
      playerRig?.setHealthFraction(match.player.health / 100);
      rivalRig?.setHealthFraction(match.rival.health / 100);
      if (match !== before || fresh.length > 0) {
        setUi({ match, combo: match.player.combo });
      } else {
        // Timer needs a repaint even when nothing else changed.
        setUi({ match });
      }
      if (match.phase === 'match-end') finishMatch(now);
    });

    // Recommended difficulty for returning players who never chose one.
    if (save.stats.matches >= 3 && !exhibition.on) {
      const rec = recommendDifficulty({
        matches: save.stats.matches,
        wins: save.career.wins,
        losses: save.career.losses,
        accuracy: save.stats.accuracy,
        defence: save.stats.defence,
      });
      setUi({ difficulty: rec });
    }
    void ARENAS;

    return () => {
      ui.onAction = null;
      arena.dispose();
      effects.dispose();
      playerRig?.dispose();
      rivalRig?.dispose();
    };
  },
});

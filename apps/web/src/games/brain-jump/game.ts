import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { defineGame, exhibition, mouthOpen, sharedVoice, voiceSettings } from '@mp/game-kit';
import faceUrl from '../dance-twin/art/face.png';
import knitUrl from '../dance-twin/art/knit.png';
import twinUrl from '../dance-twin/art/twin.bin?url';
import type { Look } from '../dance-twin/twin/look';
import { parseTwin } from '../dance-twin/twin/model';
import { createTwin } from '../dance-twin/twin/twin';
import BrainHUD from './BrainHUD.vue';
import { Chooser, HandChooser, tuned, type Lane } from './choose';
import { Deck, nameOf, perRound, remembers, type RoundPlan } from './content';
import { noteRound } from './class';
import { Follow, fitOf } from './fit';
import { fontsReady } from './font';
import { forgetVisitor, hud, letVisitorsChoose, levelNow, settings, wishes } from './hud';
import { Lesson, longLook } from './lesson';
import { Moti, type Act } from './moti';
import { chimeWav } from './optimise';
import { createYard, laneX, standAt } from './stage';
import { createSpeaker, voiceClips } from './voice';
import { linesOf } from './words';

/** Moti's own metres to the stage's units. */
const size = 2.45;
/** Beside the title and the results, and larger there. */
const aside = { x: 2.45, size: 3.5 };
/** Yellow jumper, short black hair. */
const motiLook: Look = { style: 'short', hair: 0, skin: 1, outfit: 1 };
/** Results stay this long after the player has gone; a round nobody comes back to ends (s). */
const restAfter = 12;
const giveUpAfter = 40;
/** Moti greets somebody new only after nobody was there for this long (s). */
const helloAgain = 8;
const lanes = [-1, 0, 1] as const;
/** On the slates while nobody plays. */
const samples = [{ text: '3' }, { shape: 'circle' }, { text: 'அ' }] as const;

async function load(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Moti could not be loaded (${response.status})`);
  return response.arrayBuffer();
}

export default defineGame({
  compactHud: true,
  overlay: BrainHUD,
  scoreName: (n) => (n === 1 ? 'answer' : 'answers'),
  async setup(game) {
    // Synthesised bell and keys (optimise.ts): no .wav fetch, same notes.
    void game.loadSounds({ bjBell: chimeWav('bell'), bjKeys: chimeWav('keys') });
    const body = game.cameraControls === true;
    const model = parseTwin(await load(twinUrl));
    const face = new Texture(faceUrl, game.scene);
    face.wrapU = face.wrapV = Texture.CLAMP_ADDRESSMODE;
    const yard = createYard(game.stage);
    void fontsReady().then(() => yard.repaint());
    const twin = createTwin(game.scene, model, { face, knit: new Texture(knitUrl, game.scene) });
    twin.wear(motiLook);
    twin.root.rotation.y = Math.PI; // towards the child

    const speaker = createSpeaker({
      ...sharedVoice(),
      clips: voiceClips,
      language: () => settings.language,
      muted: () => game.muted || voiceSettings.volume === 0,
    });
    /** Shows a line, and says it or what stands for it. */
    const say = (key: string, ...spoken: string[]) => {
      hud.line = key;
      void speaker.say(...(spoken.length ? spoken : [key]));
    };
    /**
     * The questions, the hints and the answers are always said: they are the game. The rest follows
     * the setting for all games ("Moti talks"); its words stand on the screen all the same.
     */
    const chatty = (helps = false): boolean =>
      voiceSettings.talk !== 'off' && (helps || voiceSettings.talk !== 'little');
    const chime = (notes: readonly number[], sound = 'bjBell', volume = 0.5) =>
      notes.forEach((semitones, i) =>
        setTimeout(() => game.playSound(sound, { volume, rate: 2 ** (semitones / 12) }), i * 110),
      );

    /** What to say once more: with a question also what Moti showed before it. */
    const again = (): string[] => {
      const { tell, ask } = linesOf(lesson.asked.question);
      return tell && hud.line === ask ? [tell, ask] : [hud.line];
    };

    const deck = new Deck(game.random);
    letVisitorsChoose(exhibition.on);
    /** How the child does, over the rounds; the next child starts anew. */
    const follow = new Follow();
    /** How hard the questions of this round were picked. */
    let fit = fitOf(game.style.level, follow);
    const sitting = () => settings.sit || game.style.seated;
    function newLesson(): Lesson {
      fit = fitOf(game.style.level, follow);
      const plan: RoundPlan = { ...settings, without: [...settings.without], fit };
      const round = deck.round(plan);
      const coming = (at: number) => {
        const now = fitOf(game.style.level, follow);
        if (now === fit) return;
        fit = now;
        // The questions still to come, each from its own topic.
        for (let i = at; i < round.length; i++) round[i] = deck.instead(round, i, { ...plan, fit });
      };
      return new Lesson(round, game.random, coming, longLook(game.style));
    }
    let lesson = newLesson();
    const chooser = new Chooser();
    const hands = new HandChooser();
    /** Sitting, a line may need other words. */
    const forNow = (key: string) => (body && sitting() ? `${key}_sit` : key);
    const restHands = () => {
      chooser.rest();
      hands.rest();
      const near = game.style.biggerTargets ? 'small' : settings.reach;
      chooser.tune = hands.tune = tuned(near, settings.hold);
    };
    const moti = new Moti();
    /** Where the keys have sent Moti; with a camera the child's own place counts. */
    let keyLane: Lane = 0;
    let lane: Lane = 0;
    let x: number = aside.x;
    let big: number = aside.size;
    let joy = 0;
    let gone = 0;
    /** Seconds since Moti last said hello. */
    let quiet = 99;
    let phase = game.phase;
    Object.assign(hud, { rested: false, marks: [], line: 'hello', step: 'practice', hold: 0 });

    function answer(at: Lane) {
      if (!lesson.answer(at)) {
        // A board that means nothing now: a soft sound, so the child knows the hand was seen.
        game.playSound('bjKeys', { volume: 0.25, rate: 0.7 });
        return;
      }
      moti.raise();
      const last = lesson.results.at(-1);
      if (lesson.step === 'right' && last) follow.note(last);
    }
    game.onPlayerChange(() => {
      follow.forget();
      forgetVisitor();
      keyLane = 0;
    });
    wishes.answer = () => {
      if (game.phase === 'playing' && !body) answer(lane);
    };
    wishes.repeat = () => {
      if (game.phase === 'playing' && hud.line) void speaker.say(...again());
    };
    wishes.skip = () => {
      if (game.phase === 'playing') lesson.skip();
    };

    game.onRoundStart(() => {
      lesson = newLesson();
      reported = false;
      hud.sit = sitting();
      restHands();
      keyLane = lane = chooser.lane = hands.lane = 0;
      gone = 0;
      speaker.stop();
      Object.assign(hud, { marks: [], line: forNow('practice'), step: 'practice', at: 0, hold: 0 });
      Object.assign(hud, {
        rested: false,
        of: settings.length,
        again: [],
        firstTry: 0,
        hinted: false,
      });
    });
    game.onMove((move) => {
      if (!body) {
        if (move.type === 'dodge')
          keyLane = Math.max(-1, Math.min(1, keyLane + (move.side === 'left' ? -1 : 1))) as Lane;
        else if (move.type === 'jump') answer(lane);
      } else if (move.type === 'jump' && settings.jump && !sitting() && !game.style.noJump)
        chooser.jumped(game.player.sideways);
    });

    function happened(what: ReturnType<Lesson['advance']>[number]) {
      const { question } = lesson.asked;
      const words = linesOf(question);
      switch (what) {
        case 'practice':
          say(forNow('practice'));
          break;
        case 'ready':
          joy = 1.4;
          chime([0, 4, 7]);
          hud.line = 'ready';
          if (chatty()) void speaker.say('ready');
          else speaker.stop();
          break;
        case 'tell':
          hud.question = question;
          chime([0, 7], 'bjKeys', 0.35);
          say(words.tell!);
          break;
        case 'ask':
          restHands();
          hud.question = question;
          hud.boards = lesson.asked.boards.map((i) => nameOf(question.answers[i]!));
          chime([0, 5], 'bjKeys', 0.35);
          say(words.ask);
          break;
        case 'right':
          joy = 2.4;
          game.addScore(1);
          yard.petals(laneX[lesson.rightLane + 1]!);
          chime([0, 4, 7, 12]);
          say(words.yes, ...(words.tell ? ['yes', words.tell] : []));
          break;
        case 'wrong':
          chime([4, 2], 'bjKeys', 0.4);
          say(`hint_${question.topic}`);
          break;
        case 'show':
          chime([4, 2], 'bjKeys', 0.4);
          say(forNow('show'));
          break;
        case 'nudge':
          if (lesson.step === 'practice') say(forNow('practice'));
          else void speaker.say(forNow('nudge'), words.tell ?? words.ask);
          break;
        case 'done':
          game.finish();
          break;
      }
    }

    game.onFrame((ms, player) => {
      const dt = ms / 1000;
      lesson.advance(dt, speaker.talking).forEach(happened);
      if (body) {
        const seen = player.hint === 'ok';
        const { timestampMs, raised } = player;
        const now = hud.sit
          ? hands.advance(dt, { timestampMs, raised, both: player.bothRaised === true, seen })
          : chooser.advance(dt, {
              timestampMs,
              sideways: player.sideways,
              raised,
              airborne: player.airborne,
              seen,
            });
        lane = now.lane;
        hud.hold = lesson.open ? now.hold : 0;
        if (now.answered) answer(now.lane);
      } else lane = keyLane;
      hud.lane = lane;
      hud.step = lesson.step;
      hud.at = lesson.at;
      hud.hinted = lesson.hinted;
      if (hud.marks.length !== lesson.results.length)
        hud.marks = lesson.results.map((r) =>
          r.skipped ? 'skipped' : r.tries === 1 ? 'first' : 'helped',
        );
    });
    let reported = false;
    function tellReport(over: boolean) {
      if (reported) return;
      reported = true;
      const { results } = lesson;
      const helped = results.filter((r) => r.tries > 1 && !r.skipped).length;
      game.report({
        mode: settings.pick,
        level: levelNow(game.style.level),
        ended: over ? 'done' : 'left',
        score: lesson.firstTry,
        stats: {
          questions: lesson.round.length,
          answered: results.filter((r) => !r.skipped).length,
          firstTry: lesson.firstTry,
          helped,
          skipped: results.filter((r) => r.skipped).length,
        },
      });
    }
    game.onRoundEnd(() => {
      const over = lesson.step === 'done';
      tellReport(over);
      noteRound(lesson.results);
      hud.hold = 0;
      hud.firstTry = lesson.firstTry;
      hud.again = lesson.results
        .filter((r) => r.tries > 1 || r.skipped)
        .map((r) => lesson.round.find((a) => a.question.id === r.id)!.question);
      gone = 0;
      if (!over) {
        hud.rested = true; // nobody came back
        return;
      }
      joy = 4;
      yard.petals(aside.x, true);
      game.playSound('win', { volume: 0.55 });
      hud.line = lesson.round.length === perRound ? 'done' : 'done_ten';
      void speaker.say(...(chatty() ? [hud.line, 'next'] : [hud.line]));
    });

    game.onAnyFrame((ms, player) => {
      const dt = ms / 1000;
      if (game.phase === 'ready' || game.phase === 'finished') hud.sit = sitting();
      const seen = body && player.hint === 'ok';
      if (game.phase !== phase) {
        if (game.phase === 'paused') {
          restHands();
          if (chatty(true)) void speaker.say('away');
          else speaker.stop();
        } else if (phase === 'paused') speaker.stop();
        // Back in the round: the question once more.
        if (game.phase === 'playing' && hud.line && lesson.step !== 'practice')
          void speaker.say(...again());
        phase = game.phase;
        gone = 0;
      }
      hud.voice = speaker.canSpeak(settings.language);
      if (phase === 'paused' && (gone += dt) > giveUpAfter) game.finish();
      if (phase === 'finished' && !hud.rested) {
        gone = seen || !body ? 0 : gone + dt;
        if (gone > restAfter) hud.rested = true;
      }
      if (phase === 'ready' || (phase === 'finished' && hud.rested)) {
        // Somebody steps in front of the camera: Moti says hello, once.
        if (seen && quiet > helloAgain && chatty()) void speaker.say('hello');
        quiet = seen ? 0 : quiet + dt;
      } else quiet = 0;

      const front = phase === 'ready' || phase === 'finished';
      const open = lesson.open || phase === 'countdown';
      const act: Act = front
        ? phase === 'finished' && !hud.rested
          ? 'cheer'
          : seen
            ? 'copy'
            : 'wave'
        : phase === 'paused'
          ? 'here'
          : lesson.step === 'ask' || lesson.step === 'tell'
            ? 'point'
            : lesson.step === 'right' || lesson.step === 'ready'
              ? 'cheer'
              : lesson.step === 'wrong'
                ? lesson.showing
                  ? 'here'
                  : 'think'
                : 'copy';
      const now = moti.advance(dt, act, body ? player : null);
      // Moti stands at the board, and still shows the child's own small steps.
      const own = body && open ? Math.max(-1, Math.min(1, player.sideways - lane * 0.9)) * 0.7 : 0;
      const goal = front ? aside.x : laneX[lane + 1]! + own;
      x += (goal - x) * (1 - Math.exp(-dt * 7));
      big += ((front ? aside.size : size) - big) * (1 - Math.exp(-dt * 5));
      joy = Math.max(0, joy - dt);
      twin.root.scaling.setAll(big);
      twin.root.position.set(x, standAt, front ? 0 : 0.1);
      const talk = mouthOpen();
      twin.update({
        ...(talk !== null ? { talk } : {}),
        dt,
        pose: now.pose,
        jump: now.jump,
        squat: now.squat,
        x: x / big,
        turn: Math.PI,
        ...(joy > 0 ? { joy: 1 } : act === 'think' ? { joy: 0.15 } : {}),
      });

      const asked = lesson.asked;
      const practice = lesson.step === 'practice' || lesson.step === 'ready';
      const telling = lesson.step === 'tell';
      const memory = remembers(asked.question);
      /** All three are shown before the question, and for a moment after a wrong answer. */
      const allShown = memory && (telling || lesson.step === 'wrong');
      /** Turned over: only what was already tried, and the right one once found, can be seen. */
      const turned = (at: Lane) =>
        memory &&
        !allShown &&
        lesson.step !== 'right' &&
        !lesson.ruledOut.includes(at) &&
        !(lesson.showing && at === lesson.rightLane);
      yard.update({
        dt,
        front,
        moti: { x, lift: now.jump * big, size: big },
        lane: front ? null : lane,
        hold: hud.hold,
        boards: lanes.map((at) => {
          const right = practice ? at === lesson.star : at === lesson.rightLane;
          const answered = lesson.step === 'right' || lesson.step === 'ready';
          return {
            face: front
              ? samples[at + 1]!
              : practice
                ? { practice: at === lesson.star }
                : turned(at)
                  ? { text: '?' }
                  : telling && !memory
                    ? at === 0
                      ? asked.question.answers[asked.question.right]!
                      : null
                    : asked.question.answers[asked.boards[at + 1]!]!,
            look: front
              ? ('plain' as const)
              : telling && !memory
                ? at === 0
                  ? ('chosen' as const)
                  : ('plain' as const)
                : answered
                  ? right
                    ? ('right' as const)
                    : ('plain' as const)
                  : lesson.ruledOut.includes(at) && !practice
                    ? ('out' as const)
                    : lane === at && lesson.step === 'choose'
                      ? ('chosen' as const)
                      : ('plain' as const),
            /** Calls the child over: the practice star, or the answer after two tries. */
            calling: !front && right && lesson.open && (practice || lesson.showing),
          };
        }),
        turning: lesson.step === 'ask' || telling,
      });
    });
    return () => {
      speaker.stop();
      letVisitorsChoose(false);
      wishes.answer = wishes.repeat = wishes.skip = () => {};
      twin.dispose();
    };
  },
});

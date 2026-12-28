/**
 * The Brain Jump yard with a teacher's own questions: the game's own stage, Moti, boards and rules
 * for answering, used as they are. What Moti says stays text here, since nobody recorded it.
 */
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { createSounds } from '@mp/game-kit/internal/game/sounds';
import { createStage } from '@mp/game-kit/internal/stage/createStage';
import type { BodyState } from '@mp/motion-core';
import bellUrl from '@games/dance-twin/art/band/bell.wav';
import faceUrl from '@games/dance-twin/art/face.png';
import knitUrl from '@games/dance-twin/art/knit.png';
import twinUrl from '@games/dance-twin/art/twin.bin?url';
import { parseTwin } from '@games/dance-twin/twin/model';
import { createTwin } from '@games/dance-twin/twin/twin';
import { Chooser, type Lane } from '@games/brain-jump/choose';
import type { Asked } from '@games/brain-jump/content';
import { fontsReady } from '@games/brain-jump/font';
import { Lesson, type Happening, type Step } from '@games/brain-jump/lesson';
import { Moti } from '@games/brain-jump/moti';
import { createYard, laneX, standAt } from '@games/brain-jump/stage';

const size = 2.45;
const lanes = [-1, 0, 1] as const;

export interface ClassNow {
  readonly step: Step;
  readonly at: number;
  readonly hold: number;
  readonly showing: boolean;
  readonly hinted: boolean;
  readonly firstTry: number;
}
export interface ClassStage {
  /** Plays these questions; with `player` null the boards are tapped. */
  play(round: readonly Asked[], player: (() => BodyState | null) | null): void;
  tap(lane: Lane): void;
  /** Called by a press: an iPhone gives sound only then. */
  wake(): void;
  readonly now: ClassNow | null;
  dispose(): void;
}

export async function createClassStage(canvas: HTMLCanvasElement): Promise<ClassStage> {
  const stage = await createStage(canvas, {
    initialTier: 'low',
    forceWebGL: true,
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    shareWithTracker: true,
  });
  const { scene } = stage;
  const watcher = new ResizeObserver(() => stage.resize());
  watcher.observe(canvas);
  const timers = new Set<ReturnType<typeof setTimeout>>();
  stage.setLoading(true);
  const sounds = createSounds();
  const end = () => {
    watcher.disconnect();
    timers.forEach(clearTimeout);
    sounds.dispose();
    stage.dispose();
  };
  try {
    const answer = await fetch(twinUrl);
    if (!answer.ok) throw new Error('Moti: ' + answer.status);
    const model = parseTwin(await answer.arrayBuffer());
    void sounds.load({ bell: bellUrl });
    const face = new Texture(faceUrl, scene);
    face.wrapU = face.wrapV = Texture.CLAMP_ADDRESSMODE;
    const yard = createYard(stage);
    void fontsReady().then(() => yard.repaint());
    const twin = createTwin(scene, model, { face, knit: new Texture(knitUrl, scene) });
    twin.wear({ style: 'short', hair: 0, skin: 1, outfit: 1 });
    twin.root.rotation.y = Math.PI;
    twin.root.scaling.setAll(size);
    stage.setLoading(false);

    const moti = new Moti();
    const chooser = new Chooser();
    let lesson: Lesson | null = null;
    let player: (() => BodyState | null) | null = null;
    let lane: Lane = 0;
    let hold = 0;
    let x = 0;
    let joy = 0;
    const chime = (notes: readonly number[]) =>
      notes.forEach((n, i) => {
        const timer = setTimeout(() => {
          timers.delete(timer);
          sounds.play('bell', { volume: 0.5, rate: 2 ** (n / 12) });
        }, i * 110);
        timers.add(timer);
      });
    const happened: Partial<Record<Happening, () => void>> = {
      ready: () => ((joy = 1.4), chime([0, 4, 7])),
      ask: () => (chooser.rest(), chime([0, 5])),
      right: () => {
        joy = 2.4;
        yard.petals(laneX[lesson!.rightLane + 1]!);
        chime([0, 4, 7, 12]);
      },
      wrong: () => chime([4, 2]),
      show: () => chime([4, 2]),
      done: () => {
        joy = 4;
        yard.petals(0, true);
        sounds.play('win', { volume: 0.55 });
      },
    };
    stage.onFrame((ms) => {
      const dt = Math.min(ms, 100) / 1000;
      const seen = player?.() ?? null;
      if (lesson) {
        for (const h of lesson.advance(dt, false)) happened[h]?.();
        if (seen) {
          const now = chooser.advance(dt, {
            timestampMs: seen.timestampMs,
            sideways: seen.sideways,
            raised: seen.raised,
            airborne: seen.airborne,
            seen: seen.hint === 'ok',
          });
          lane = now.lane;
          hold = lesson.open ? now.hold : 0;
          if (now.answered && lesson.answer(now.lane)) moti.raise();
        }
      }
      const step = lesson?.step ?? 'practice';
      const now = moti.advance(
        dt,
        step === 'ask'
          ? 'point'
          : step === 'right' || step === 'ready' || step === 'done'
            ? 'cheer'
            : step === 'wrong'
              ? 'think'
              : 'copy',
        seen,
      );
      x += (laneX[lane + 1]! - x) * (1 - Math.exp(-dt * 7));
      joy = Math.max(0, joy - dt);
      twin.root.position.set(x, standAt, 0.1);
      twin.update({
        dt,
        pose: now.pose,
        jump: now.jump,
        squat: now.squat,
        x: x / size,
        turn: Math.PI,
        ...(joy > 0 ? { joy: 1 } : {}),
      });
      const practice = step === 'practice' || step === 'ready';
      yard.update({
        dt,
        front: false,
        moti: { x, lift: now.jump * size, size },
        lane,
        hold,
        turning: step === 'ask',
        boards: lanes.map((at) => {
          const right = practice ? at === lesson?.star : at === lesson?.rightLane;
          const answered = step === 'right' || step === 'ready' || step === 'done';
          const asked = lesson?.asked;
          return {
            face: !asked
              ? null
              : practice
                ? { practice: right }
                : asked.question.answers[asked.boards[at + 1]!]!,
            look: answered
              ? right
                ? ('right' as const)
                : ('plain' as const)
              : !practice && lesson?.ruledOut.includes(at)
                ? ('out' as const)
                : lane === at && step === 'choose' && seen
                  ? ('chosen' as const)
                  : ('plain' as const),
            calling: right && Boolean(lesson?.open) && (practice || Boolean(lesson?.showing)),
          };
        }),
      });
    });
    return {
      play(round, by) {
        lesson = new Lesson(round, Math.random);
        player = by;
        lane = 0;
        hold = 0;
        chooser.rest();
        // Tapping needs no practice with the star.
        if (!by) lesson.skip();
      },
      tap(at) {
        if (!lesson?.open) return;
        lane = at;
        if (lesson.answer(at)) moti.raise();
      },
      get now() {
        return (
          lesson && {
            step: lesson.step,
            at: lesson.at,
            hold,
            showing: lesson.showing,
            hinted: lesson.hinted,
            firstTry: lesson.firstTry,
          }
        );
      },
      // Asking for a sound wakes the others; this one does not exist.
      wake: () => sounds.play(''),
      dispose() {
        twin.dispose();
        end();
      },
    };
  } catch (err) {
    end();
    throw err;
  }
}

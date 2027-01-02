// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp, h, shallowRef } from 'vue';
import {
  CalibrationReader,
  TRACKING_PROFILES,
  type BodyDetection,
  type CalibrationAdvice,
  type CalibrationReport,
  type DetectionFrame,
  type PlayerCalibration,
} from '@mp/motion-core';
import { TRACK_PROFILES, trackRequestSchema } from '../../packages/shared/src/index';
import { SAY_GAP_MS, AdviceGuide, marksOf } from '../../packages/game-kit/src/calibration/guide';
import {
  forgetSpeed,
  noteSpeed,
  profileNow,
  setTracking,
  trackingSettings,
} from '../../packages/game-kit/src/calibration/settings';
import { keepCalibration, keptCalibration } from '../../packages/game-kit/src/calibration/store';
import {
  CALIBRATION_KEY,
  type CalibrationView,
} from '../../packages/game-kit/src/calibration/useCalibration';
import CalibrationGuide from '../../packages/game-kit/src/calibration/CalibrationGuide.vue';
import { adviceWords, guideLines } from '../../packages/game-kit/src/calibration/words';
import { chooseLanguage } from '../../packages/game-kit/src/i18n';
import { resetPlayer } from '../../packages/game-kit/src/player/store';
import {
  DiagnosticsCollector,
  exportDiagnostics,
  lastDiagnostics,
  provideDiagnostics,
  type DiagnosticsSample,
} from '../../packages/game-kit/src/diag/collector';
import {
  createNativePipeline,
  type NativeLink,
  type NativeMessage,
} from '../../packages/game-kit/src/input/nativeApp';
import type { DiagnosticsView } from '../../packages/game-kit/src/input/diagnostics';

const base = new CalibrationReader().report();
const report = (advice: CalibrationAdvice): CalibrationReport => ({
  ...base,
  advice,
  ready: advice === 'ready',
});

describe('the instruction on the screen', () => {
  const play = (steps: readonly (readonly [CalibrationAdvice, number])[]) => {
    const g = new AdviceGuide();
    const shown: string[] = [];
    const said: string[] = [];
    let t = 0;
    for (const [advice, ms] of steps)
      for (const until = t + ms; t < until; t += 100) {
        const say = g.update(report(advice), t);
        if (say) said.push(say);
        if (shown.at(-1) !== g.advice) shown.push(g.advice!);
      }
    return { shown, said };
  };
  it('says nothing to somebody who stands ready at once', () => {
    expect(
      play([
        ['hands', 700],
        ['ready', 3000],
      ]),
    ).toEqual({
      shown: ['hands', 'ready'],
      said: [],
    });
  });
  it('is said once it has stood for a while, and answered when it helped', () => {
    expect(
      play([
        ['back', 4000],
        ['ready', 2000],
      ]),
    ).toEqual({
      shown: ['back', 'ready'],
      said: ['back', 'ready'],
    });
  });
  it('does not change for every flicker', () => {
    const steps = Array.from({ length: 20 }, (_, i) => [i % 2 ? 'closer' : 'back', 300] as const);
    expect(play(steps).shown).toEqual(['back']);
  });
  it('is not said again and again', () => {
    const { said } = play([
      ['back', 3000],
      ['centre', 3000],
      ['back', 3000],
    ]);
    expect(said).toEqual(['back', 'centre']);
    expect(SAY_GAP_MS).toBeGreaterThan(9000);
  });
});

describe('the calibration screen', () => {
  const show = (view: CalibrationView, plain = false) => {
    const el = document.createElement('div');
    const app = createApp({ render: () => h(CalibrationGuide, { plain }) });
    app.provide(CALIBRATION_KEY, shallowRef(view));
    app.mount(el);
    return el;
  };
  it('has every instruction in English and Tamil, and Moti has the same words', () => {
    for (const language of ['en', 'ta'] as const) {
      chooseLanguage(language);
      for (const advice of Object.keys(adviceWords) as CalibrationAdvice[]) {
        const el = show({ report: report(advice), advice, warmUp: null });
        expect(el.querySelector('[data-testid="calibration-advice"]')!.textContent).toBe(
          adviceWords[advice][language],
        );
        expect(guideLines[advice][language]).toBe(adviceWords[advice][language]);
      }
    }
    chooseLanguage('en');
  });
  it('fills what the camera sees, and shows only that over a game’s own preview', () => {
    const r = { ...report('back'), parts: { ...base.parts, torso: 1, leftLeg: 0.5 } };
    const el = show({ report: r, advice: 'back', warmUp: null }, true);
    const opacity = (part: string) => el.querySelector<SVGElement>(`.fill.${part}`)!.style.opacity;
    expect([opacity('torso'), opacity('leftLeg'), opacity('head')]).toEqual(['1', '0.5', '0']);
    expect(el.querySelector('.advice')).toBeNull();
    expect(el.querySelectorAll('.marks li')).toHaveLength(4);
  });
  it('makes four marks out of all the numbers, the worst of each', () => {
    const r: CalibrationReport = {
      ...base,
      items: {
        ...base.items,
        body: { value: 1, level: 'ok', advice: null },
        height: { value: 0.2, level: 'bad', advice: 'closer' },
        light: { value: 0.15, level: 'warn', advice: 'light' },
      },
    };
    expect(marksOf(r).map((m) => m.level)).toEqual(['ok', 'bad', 'warn', 'ok']);
  });
});

describe('what is kept of a player', () => {
  const c: PlayerCalibration = {
    playerId: 'p1',
    pose: null,
    range: { side: null, rise: null, drop: null },
    seated: true,
    arms: 1,
  };
  it('is there for the next game with the same camera, and gone with the player', () => {
    keepCalibration(c, 'webcam');
    keepCalibration(null, 'webcam');
    expect(keptCalibration('webcam')).toBe(c);
    expect(keptCalibration('phone')).toBeNull();
    expect(JSON.stringify(localStorage)).not.toContain('p1');
    resetPlayer('change_player');
    expect(keptCalibration('webcam')).toBeNull();
  });
});

describe('the profile setting', () => {
  beforeEach(() => {
    forgetSpeed();
    setTracking({ profile: 'auto' });
  });
  const slow = (from: number, to: number) => {
    let p = profileNow();
    for (let t = from; t <= to; t += 250) p = noteSpeed({ readingsPerSecond: 7, modelMs: 120 }, t);
    return p;
  };
  it('goes by the speed when it is automatic, and the next game starts with that', () => {
    expect(profileNow()).toBe('balanced');
    expect(slow(0, 8000)).toBe('low_device');
    expect(profileNow()).toBe('low_device');
  });
  it('stays as chosen', () => {
    setTracking({ profile: 'high_accuracy' });
    expect(slow(0, 8000)).toBe('high_accuracy');
    expect(trackingSettings.profile).toBe('high_accuracy');
  });
  it('has the same names everywhere, and a phone may get none', () => {
    expect([...TRACK_PROFILES]).toEqual([...TRACKING_PROFILES]);
    const v = trackRequestSchema.shape.v.value;
    const ask = { v, type: 'track_request', task: 'body' };
    expect(trackRequestSchema.safeParse(ask).success).toBe(true);
    expect(trackRequestSchema.safeParse({ ...ask, profile: 'low_latency' }).success).toBe(true);
    expect(trackRequestSchema.safeParse({ ...ask, profile: 'turbo' }).success).toBe(false);
  });
});

describe('the readings of the app', () => {
  it('that were held up on the way are left out, and counted', () => {
    let now = 0;
    let send!: (m: NativeMessage, at: number) => void;
    const link: NativeLink = {
      send: () => undefined,
      subscribe: (l) => ((send = l), () => undefined),
    };
    const p = createNativePipeline(link, {
      now: () => now,
      timeOrigin: 1e12,
      setTimer: () => null,
      clearTimer: () => undefined,
      reportEveryMs: 0,
    });
    void p.start();
    const frames: DetectionFrame<BodyDetection>[] = [];
    p.subscribe((f) => frames.push(f));
    let seq = 0;
    const pose = (delay: number) => {
      now += 40;
      send({ t: 'pose', seq: seq++, cap: 1e12 + now - delay, ms: 30, w: 4, h: 3, p: [] }, now);
    };
    for (let i = 0; i < 20; i++) pose(90);
    pose(700);
    pose(660);
    expect(frames).toHaveLength(20);
    expect(p.getNativeStats()).toMatchObject({ staleFrames: 2 });
    expect(p.quietMs()).toBe(0); // the camera itself is well
    pose(95);
    expect(frames).toHaveLength(21);
  });
});

describe('the diagnostics', () => {
  const diag = {
    engine: 'webgl2',
    fps: 60,
    tier: 'high',
    cameraHz: 30,
    processedHz: 24,
    inferenceMs: 20,
    dropped: 3,
    dropReasons: 'busy 3',
  } as unknown as DiagnosticsView;
  const sample: DiagnosticsSample = {
    diag,
    health: null,
    link: {
      cameraFps: 30,
      roundTripMs: 20,
      route: 'direct',
      interruptions: 2,
      readingAgeMs: 10,
      jitterMs: 4,
      staleReadings: 5,
      light: 0.42,
    },
    confidence: 0.9,
    profile: 'balanced',
    memoryBytes: 64 * 1048576,
    captureMs: 980,
    arrivalMs: 50,
  };
  it('have every number the operator needs', () => {
    const c = new DiagnosticsCollector();
    for (let i = 0; i < 100; i++) c.frame(i < 90 ? 16 : 40);
    c.frame(60_000); // the page slept
    expect(c.sample(sample, 1000)).toEqual({
      cameraFps: 30,
      readingsPerSecond: 24,
      inferenceMs: 20,
      renderFps: 60,
      frameMsAvg: 18.4,
      frameMsP95: 40,
      roundTripMs: 20,
      latencyEstimateMs: 75,
      confidence: 90,
      dropped: 3,
      late: 5,
      interruptions: 2,
      memoryMb: 64,
      profile: 'balanced',
      tier: 'high',
      light: 42,
      readingAgeMs: 20,
    });
  });
  it('add up the delay of a phone with its own clock, and never make one up', () => {
    const c = new DiagnosticsCollector();
    const unknown = { ...sample, captureMs: null, arrivalMs: null };
    expect(c.sample(unknown, 0).latencyEstimateMs).toBe(Math.round(500 / 30 + 20 + 10 + 25));
    expect(c.sample({ ...unknown, link: null }, 0).latencyEstimateMs).toBeNull();
    expect(c.sample({ ...sample, memoryBytes: null }, 0).memoryMb).toBeNull();
  });
  it('go out as JSON with the range over the session', () => {
    const c = new DiagnosticsCollector();
    c.sample(sample, 0);
    c.sample({ ...sample, diag: { ...diag, processedHz: 12 } }, 5000);
    c.sample({ ...sample, diag: { ...diag, processedHz: 0 } }, 10_000); // the camera is away
    provideDiagnostics(() => c.exportDiagnostics({ game: 'g', source: 'webcam' }));
    const out = JSON.parse(JSON.stringify(exportDiagnostics())) as Record<string, unknown>;
    expect(out).toMatchObject({
      version: 1,
      game: 'g',
      seconds: 10,
      session: { readingsPerSecond: { min: 12, avg: 18, max: 24 } },
    });
    provideDiagnostics(null);
    expect(exportDiagnostics()).toBeNull();
    // On a TV the desk opens in the game's place, and is where they are saved.
    expect(lastDiagnostics()).toMatchObject({ game: 'g', seconds: 10 });
  });
});

<script setup lang="ts">
/** Runs any game of the app: camera, rounds, messages, score and diagnostics around the game's own scene. */
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  shallowRef,
  watch,
} from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import {
  WarmUp,
  parseDelegateMode,
  type BodyEvent,
  type BodyPlacement,
  type BodySide,
  type BodyState,
  type CalibrationReport,
  type PlayerLockView,
} from '@mp/motion-core';
import { inLanguage, inWords, language, t, type TextKey } from '../i18n';
import { createStage, currentGraphics, type Stage } from '../stage';
import { isTvBrowser } from '../stage/graphics';
import { describeHint, describePhase, describeTrouble } from '../body/moves';
import PositionGuide from '../body/PositionGuide.vue';
import { PLACEMENT_KEY } from '../composables/usePlacement';
import { CAMERA_HELP_KEY, noCameraHelp, type CameraHelp } from '../composables/useCameraHelp';
import CameraHelpView from '../body/CameraHelp.vue';
import CalibrationGuide from '../calibration/CalibrationGuide.vue';
import { AdviceGuide } from '../calibration/guide';
import { noteSpeed, profileNow, trackingSettings } from '../calibration/settings';
import { keepCalibration, keptCalibration } from '../calibration/store';
import { CALIBRATION_KEY, type CalibrationView } from '../calibration/useCalibration';
import { guideLines, warmUpButton } from '../calibration/words';
import DiagnosticsPanel from '../diag/DiagnosticsPanel.vue';
import { provideDiagnostics } from '../diag/collector';
import { TrackerShare } from '../stage/trackerShare';
import { createBodyCamera, type BodyCamera } from '../input/bodyCamera';
import { WebcamTrackingError, parseTrackers } from '../input/webcamTracking';
import { NoPhoneConnectionError } from '../input/createFrameProvider';
import {
  TROUBLE_WORDS,
  cameraTrouble,
  stopsPlay,
  type CameraTrouble,
} from '../input/cameraTrouble';
import type { CameraStatus } from '../input/cameraRecovery';
import { KeyboardBody, KEY_HELP } from '../input/keyboardBody';
import {
  getNativeLink,
  isNativeApp,
  requestNativePhoto,
  type PhoneLinkMessage,
} from '../input/nativeApp';
import PhoneCameraPanel from './PhoneCameraPanel.vue';
import PhoneJoinAsk from './PhoneJoinAsk.vue';
import { withOptions } from './gameLinks';
import { buildAgain, builtWell } from './rebuild';
import { PHOTO_KEY, cropToJpeg, headBox } from '../body/photo';
import { gameRoute, keyboardOffered, setupRoute, sourceHere } from '../input/cameraSource';
import {
  buildDiagnostics,
  trackerRateForQuality,
  type DiagnosticsView,
} from '../input/diagnostics';
import { useQrDataUrl } from '../composables/useQrDataUrl';
import { usePhoneLink } from '../composables/usePhoneLink';
import { useTvRemoteKeys } from '../composables/useTvRemoteKeys';
import { useShow } from '../composables/useShow';
import { nothingFocused, onScreen } from '../composables/remoteFocus';
import ExhibitionLayer from '../exhibition/ExhibitionLayer.vue';
import { nextGame } from '../exhibition/settings';
import { exhibition } from '../exhibition/store';
import { visitorsOnly } from '../venue/lock';
import { studio as studioSettings } from '../venue/store';
import { noteLately } from '../feedback/lately';
import { gameNotes, gameOpened, type Controls } from '../account/hooks';
import { notePlayed } from '../game/recent';
import { calmMoment } from '../venue/clock';
import { SAFE_START } from '../venue/safety';
import StudioLayer from '../venue/StudioLayer.vue';
import { showRotation } from '../venue/studioMode';
import { getVoice } from '../input/voice';
import { stopClips } from '../voice/clip';
import { hushAll } from '../voice/hush';
import { createMoti } from '../voice/moti';
import { speakingNow } from '../voice/speaking';
import type { CameraPicture } from '../studio/backdrop';
import { createStudio } from '../studio/studio';
import {
  showTrackingTest,
  trackingTestShown,
  useTrackingTest,
} from '../composables/useTrackingTest';
import { createBodyLog, feetVisible } from '../diag/bodyLog';
import { diagLog, isRemoteLogOn } from '../diag/remoteLog';
import { useAppInfo } from '../game/registry';
import { useCompanion } from '../companion/useCompanion';
import { noteReport } from '../game/report';
import RoundNews from '../progress/RoundNews.vue';
import { loadGoals } from '../progress/live';
import { GameRuntime, NO_BODY } from '../game/runtime';
import {
  keepPlayer,
  keptPlayer,
  newPlayerId,
  onPlayerReset,
  resetPlayer,
  type PlayerResetReason,
} from '../player/store';
import { PLAY_LEVELS, playStyle } from '../player/style';
import { playerWords, type PlayerLine } from '../player/words';
import '../player/player.css';
import '../hands/game.css';
import { handsGame, pressedByHand, usedCamera, type HandsGame } from '../hands/live';
import { handsAllowed } from '../hands/settings';
import { handsWords } from '../hands/words';
import { createSounds } from '../game/sounds';
import { commands, dispatchCommand, type CommandId } from '../commands';
import { assistantWords } from '../assistant/words';
import { talkToMoti } from '../assistant/live';
import { voiceOn } from '../assistant/settings';
import { levelName, w } from '../profiles/words';
import type { Game, GameDefinition, PanelRow } from '../game/types';

const route = useRoute();
const router = useRouter();
const { games } = useAppInfo();
const entry = games.find((g) => g.id === route.params['id'])!; // checked by the router
const source =
  sourceHere(route.query['source']) ?? (entry.titleMenu && keyboardOffered() ? 'keyboard' : null);
const overlay = shallowRef<GameDefinition['overlay']>();
/** This game continues by itself when the player is back, and shows its own pause screen. */
const autoResume = entry.autoResume === true && source !== 'keyboard';
const previewTarget = shallowRef<HTMLElement | null>(null);
function mountPreview(el: HTMLElement | null): void {
  previewTarget.value = el;
}
const keyboard = source === 'keyboard' ? new KeyboardBody(onMove) : null;
/** Inside the Android app, which tracks the camera itself. */
const inApp = isNativeApp();
// Nobody listens to these notes while there are no accounts.
const openedAt = performance.now();
gameOpened(entry.id);
/** A phone is the camera: of this page, or of the TV's app. */
const controls = (): Controls =>
  source === 'keyboard'
    ? 'keyboard'
    : source === 'phone' || phoneLink.value?.state === 'connected'
      ? 'phone'
      : 'camera';
const phone = usePhoneLink(source === 'phone');
const phoneLive = phone.live;
const phoneVideo = phone.video;
const phoneDown = phone.down;
const serverDown = phone.serverDown;
const phoneAsks = phone.joinAsk;
const reconnectQr = useQrDataUrl(() => (phoneDown.value ? phone.reconnectUrl.value : null), 240);
/** In the app on a device with no camera (a TV): a phone running the app can be the camera. */
const phoneLink = shallowRef<PhoneLinkMessage | null>(null);
const needPhone = ref(false);
let stopLinkWatch: (() => void) | null = null;

const canvas = ref<HTMLCanvasElement | null>(null);
/** Hidden-but-rendered home for the camera video so the browser keeps delivering frames. */
const cameraSink = ref<HTMLElement | null>(null);
/** The camera starts beside the game's scene, not after it: both take their time on a phone. */
const cameraState = ref<'starting' | 'running' | 'error'>('starting');
/** The game's code is here and its scene is built. */
const built = ref(false);
/** The 3D view or the game itself failed. */
const broken = ref(false);
const state = computed(() =>
  broken.value ? 'error' : !built.value ? 'loading' : cameraState.value,
);
const errorText = ref('');
/** Why the game itself is not there; the camera's own trouble is `errorText`. */
const brokenText = ref<TextKey>('error.game');
/** False when the 3D view or the game itself failed: starting the camera again would not help. */
const canRetry = computed(() => built.value && !broken.value);
const hint = ref<BodyState['hint']>('no_body');
/**
 * What the screens say. Measuring takes less than a second and a raised hand counts meanwhile, so
 * somebody who has just been found is asked to raise it at once. "Hold still" comes only when it
 * takes longer than that.
 */
const shownHint = ref<BodyState['hint']>('no_body');
const QUIET_MEASURE_MS = 1200;
let measuringSince: number | null = null;
function setHint(now: BodyState['hint']): void {
  hint.value = now;
  if (now !== 'stand_still') measuringSince = null;
  else measuringSince ??= performance.now();
  const quiet =
    measuringSince !== null &&
    performance.now() - measuringSince < QUIET_MEASURE_MS &&
    (round.value.phase === 'ready' || round.value.phase === 'finished');
  shownHint.value = quiet ? 'ok' : now;
}
/** The game's picture stays on top until its scene can be drawn whole. */
const covered = ref(true);
const readyProgress = ref(0);
const scoreLabel = shallowRef<GameDefinition['scoreName']>();
const cardOnLeft = ref(false);
const compactHud = ref(false);
const controlsOpen = ref(false);
const score = ref(0);
const scoreName = computed(() => {
  const label = scoreLabel.value;
  return typeof label === 'function' ? label(score.value) : (label ?? t('round.points'));
});
const panel = shallowRef<readonly PanelRow[]>([]);
const highlight = ref('');
const message = ref('');
const sounds = createSounds();
const muted = ref(sounds.muted);
const diag = ref<DiagnosticsView | null>(null);
/** How many people the camera sees and whether it is locked on the player (diagnostics). */
const people = shallowRef<PlayerLockView | null>(null);
const round = ref(new GameRuntime({}).getView());
/** Null in games that decide their own end. */
const secondsLeft = computed(() =>
  Number.isFinite(round.value.remainingMs) ? Math.ceil(round.value.remainingMs / 1000) : null,
);
/** The big message; hidden while the player must first be seen, or while playing. */
const prompt = computed(() =>
  state.value === 'running' &&
  !phoneDown.value &&
  shownHint.value === 'ok' &&
  !menuPaused.value && // the menu says it: "Go on"
  !(autoResume && round.value.phase === 'paused')
    ? describePhase(round.value.phase, keyboard !== null)
    : null,
);
/** The game is still on its way: nothing could begin again, make a sound or have a player. */
const notYet = computed(
  () => !compactHud.value && (state.value === 'loading' || state.value === 'starting'),
);
const inRound = computed(() => ['countdown', 'playing', 'paused'].includes(round.value.phase));
/** The round waits for its player while somebody is in view who is not surely them. */
const missingPlayer = computed(
  () =>
    round.value.phase === 'paused' &&
    hint.value === 'no_body' &&
    people.value?.locked &&
    people.value.certainty !== 'sure' &&
    people.value.people > 0,
);
/** The hints about who the player is. */
const playerLine = computed((): PlayerLine | null => {
  if (shownHint.value === 'move_to_middle') return playerWords.toMiddle;
  if (!missingPlayer.value) return null;
  if (people.value?.finding)
    return people.value.finding === 'looking' ? playerWords.looking : playerWords.raiseHand;
  return people.value?.people === 1 ? playerWords.comeBack : playerWords.stepAside;
});
/** What keeps the moves from coming, once the game has its camera. */
const trouble = ref<CameraTrouble | null>(null);
function findTrouble(): void {
  const c = camera;
  if (!c || state.value !== 'running') {
    trouble.value = null;
    return;
  }
  const link = phone.stats();
  trouble.value = cameraTrouble({
    cameraLost: c.getCameraStatus().state === 'lost',
    readingAgeMs: c.linkStats().readingAgeMs,
    readingsPerSecond: c.getStatsSnapshot().stats.trackingHz,
    phone: link && {
      live: phoneLive.value,
      quietMs: link.quietMs,
      camera: link.phoneCamera,
      serverUp: link.serverUp,
    },
  });
}
/** Said in the middle of the screen; the lost phone has its own card with the QR code. */
const stopped = computed(() =>
  stopsPlay(trouble.value) && !phoneDown.value ? TROUBLE_WORDS[trouble.value!] : null,
);
/** Worth a line between rounds, but the game goes on. */
const notice = computed(
  () =>
    inLanguage(cameraProblem.value) ||
    (trouble.value && !stopsPlay(trouble.value) ? inWords(TROUBLE_WORDS[trouble.value]) : ''),
);
/** The camera went or came back by itself. The round waits, and keeps its score. */
function onCameraStatus(c: BodyCamera, s: CameraStatus): void {
  if (camera !== c) return;
  diagLog('camera_status', { ...s });
  findTrouble();
  if (s.state === 'lost') {
    gameNotes.cameraGone(entry.id);
    if (runtime && ['countdown', 'playing'].includes(runtime.getView().phase)) {
      runtime.pause();
      showRound(runtime.getView());
    }
    return;
  }
  attachVideo(c); // a new picture element
  viewOn = false; // the app forgets the wish for its picture with a new start
}
const hintText = computed(() => {
  if (state.value !== 'running' || phoneDown.value) return '';
  if (stopped.value) return inWords(stopped.value);
  if (phoneLink.value?.state === 'lost') return t('phone.stopped');
  if (missingPlayer.value && playerLine.value) return inWords(playerLine.value);
  if (autoResume && overlay.value && round.value.phase === 'paused') return '';
  return describeHint(shownHint.value);
});
const changeLine = computed(() =>
  changeAsked.value ? playerWords.changeSure : playerWords.changePlayer,
);
/** The games' own screens know five hints: this one is "nobody in the middle" to them. */
const overlayHint = computed(() =>
  shownHint.value === 'move_to_middle' ? 'no_body' : shownHint.value,
);

/** The bar and the reason beside every "hold still". */
const help = shallowRef<CameraHelp>(noCameraHelp);
provide(CAMERA_HELP_KEY, help);
/** The camera's own rate, the light, the heat and the Wi-Fi, as far as this device can tell. */
const test = useTrackingTest(source === 'webcam');
const cameraProblem = test.problem;
const report = test.report;
provideDiagnostics(() =>
  test.collector.exportDiagnostics({ game: entry.id, source: source ?? 'none' }),
);
let stopTest: (() => void) | null = null;
/** The app says so: a phone on its back films the ceiling. */
const flat = ref(false);

/**
 * The camera looks for the player, or measures them: the figure that fills, and one instruction. It
 * waits for nothing. A game with hand-controlled screens of its own finds its visitors itself.
 */
const guide = new AdviceGuide();
const calibration = shallowRef<CalibrationView | null>(null);
provide(CALIBRATION_KEY, calibration);
/** "Ready to play!" is there to be read, while the player plays on. */
const READY_SHOWN_MS = 1200;
/** A few lost readings are no reason to show it again. */
const GUIDE_AFTER_MS = 600;
const guideOn = ref(false);
let guideWanted: number | null = null;
let readySince: number | null = null;
const warmUp = shallowRef<WarmUp | null>(null);
let warmT: number | null = null;
/** Moti says an instruction when nobody else has spoken for a moment. */
const QUIET_BEFORE_MS = 2500;
let spokeAt = -Infinity;
watch(speakingNow, () => (spokeAt = performance.now()), { flush: 'sync' });
const moti = createMoti({
  lines: guideLines,
  clips: { en: {}, ta: {} },
  muted: () => sounds.muted,
  ownWords: () => true, // they stand on the screen already
});
function updateGuide(body: BodyState): void {
  const now = performance.now();
  const { phase } = round.value;
  const between = phase === 'ready' || phase === 'paused';
  const quiet = held.value || phoneDown.value || entry.handMenu === true || studioCovers.value;
  if (!camera || quiet || state.value !== 'running' || !between) {
    guideOn.value = false;
    guideWanted = readySince = null;
    guide.clear();
    if (warmUp.value) warmUp.value = null;
    // A game hears of its player's calibration also while it is played.
    if (camera && state.value === 'running') setCalibration(null);
    return;
  }
  const report = setCalibration(now);
  const wanted = shownHint.value !== 'ok' || warmUp.value !== null;
  if (wanted) {
    guideWanted ??= now;
    readySince = null;
    const first = phase === 'ready' && body.hint !== 'ok';
    if (warmUp.value || first || now - guideWanted >= GUIDE_AFTER_MS) guideOn.value = true;
  } else {
    guideWanted = null;
    // Found, and measured in this moment: the figure fills up, then it says that all is well.
    if (body.hint === 'stand_still') return;
    readySince ??= now;
    if (now - readySince >= READY_SHOWN_MS || !report?.ready) guideOn.value = false;
  }
}
function setCalibration(now: number | null): CalibrationReport | null {
  if (!camera) return null;
  const report = camera.getCalibration(test.health(performance.now())?.dark === true);
  const say = now === null ? null : guide.update(report, now);
  calibration.value = {
    report,
    advice: guide.advice ?? report.advice,
    warmUp: warmUp.value?.view() ?? null,
  };
  const silent = held.value || menuPaused.value || startHeld.value || warmUp.value !== null;
  if (say && guideOn.value && !silent && performance.now() - spokeAt > QUIET_BEFORE_MS)
    moti.say(say, { level: 'praise' });
  return report;
}
/** Asked for in the menu, on the title screen: six seconds that fit the moves to the player. */
function toggleWarmUp(event: MouseEvent): void {
  letGo(event);
  warmUp.value = warmUp.value ? null : new WarmUp(bodyState().seated === true);
  warmT = null;
  if (!warmUp.value) return;
  const { step } = warmUp.value.view();
  if (step) moti.say(`warm_${step}`, { level: 'call' });
  controlsOpen.value = false;
  if (event.detail === 0) void nextTick(leaveMenu);
}
function runWarmUp(body: BodyState): void {
  const w = warmUp.value;
  if (!w) return;
  const dt = warmT === null ? 0 : Math.min(500, body.timestampMs - warmT);
  warmT = body.timestampMs;
  const before = w.view().step;
  const { step } = w.update(body, dt);
  if (step && step !== before) moti.say(`warm_${step}`, { level: 'call' });
  if (step) return;
  camera?.teachRange(w.range());
  warmUp.value = null;
  diagLog('warm_up', { ...w.range() });
}
function updateHelp(body: BodyState): void {
  const linked = phoneLink.value?.state !== 'lost' && !phoneDown.value && !stopped.value; // else that is the reason
  const on = !keyboard && linked && state.value === 'running' && shownHint.value !== 'ok';
  const progress = on && body.hint === 'stand_still' ? body.readyProgress : null;
  // The large instruction beside it says these better.
  const said = guideOn.value && !previewTarget.value;
  const own = said && (body.trouble === 'hidden' || body.trouble === 'slow') ? null : body.trouble;
  const trouble = flat.value ? 'flat' : (own ?? null);
  // The device knows better why it is slow than the readings do.
  const known = trouble === null || trouble === 'slow' ? cameraProblem.value : '';
  const reason = on ? known || describeTrouble(trouble) : '';
  if (help.value.progress !== progress || help.value.reason !== reason)
    help.value = progress === null && !reason ? noCameraHelp : { progress, reason };
}
/** The start gesture and Enter mean nothing: the studio is open. */
const startHeld = ref(false);
/** The app sends small camera pictures while a start or pause screen shows them. */
const appView = shallowRef<{ data: string; mirror: boolean } | null>(null);
const hasPicture = computed(() => (inApp ? appView.value !== null : true));
const setupPicture = computed(
  () =>
    !previewTarget.value &&
    !studioCovers.value &&
    hasPicture.value &&
    source === 'webcam' &&
    !startHeld.value &&
    state.value === 'running' &&
    (round.value.phase === 'ready' || round.value.phase === 'paused') &&
    shownHint.value !== 'ok',
);
let viewOn = false;
let stopAppWatch: (() => void) | null = null;
function watchApp(): void {
  const link = inApp && source === 'webcam' ? getNativeLink() : null;
  stopAppWatch =
    link?.subscribe((m) => {
      if (m.t === 'flat') flat.value = m.on;
      else if (m.t === 'view' && studioView) void showInStudio(m);
      else if (m.t === 'view' && viewOn) appView.value = m;
    }) ?? null;
}
function wantView(on: boolean): void {
  if (studioView || !inApp || source !== 'webcam' || on === viewOn) return;
  viewOn = on;
  getNativeLink()?.send({ t: 'view', on });
  if (!on) appView.value = null;
}

/** The studio shows the camera's picture behind the figures. */
let studioView = false;
let studioPicture: CameraPicture | null = null;
let pictures = 0;
async function showInStudio(m: { data: string; mirror: boolean }): Promise<void> {
  const image = new Image();
  image.src = m.data;
  try {
    await image.decode();
  } catch {
    return; // one bad picture: the next one comes soon
  }
  const { naturalWidth: width, naturalHeight: height } = image;
  if (studioView) studioPicture = { image, width, height, mirror: m.mirror, stamp: ++pictures };
}
function wantStudioPictures(on: boolean): void {
  if (on === studioView) return;
  wantView(false);
  studioView = on;
  studioPicture = null;
  if (!inApp || source !== 'webcam') return;
  // Following the dancer goes first: a phone that reads slowly sends fewer and smaller pictures.
  const slow = (diag.value?.processedHz ?? 0) < 12;
  const wanted = slow ? { side: 540, every: 120 } : { side: 720, every: 66 };
  getNativeLink()?.send({ t: 'view', on, ...(on ? wanted : {}) });
}
/** What the camera sees now: the app's newest picture, or the page's own video. */
function cameraPicture(): CameraPicture | null {
  if (inApp) return studioPicture;
  const video = camera?.getVideoElement();
  if (!video || video.readyState < 2) return null;
  const stamp = video.currentTime;
  return { image: video, width: video.videoWidth, height: video.videoHeight, mirror: true, stamp };
}

/** A phone that follows the player itself sends no picture: then there is none to show. */
function seesPicture(): boolean {
  if (inApp) return source === 'webcam' && phoneLink.value?.state !== 'connected';
  return source === 'webcam' || cameraPicture() !== null;
}

const feetHidden = ref(false);
/** Where the player stands in the camera picture (camera play), for the guide and the overlay. */
const placement = shallowRef<BodyPlacement | null>(null);
provide(PLACEMENT_KEY, placement);

/** The player's head and shoulders from the camera picture already in use, kept in the page. */
async function takePhoto(): Promise<string | null> {
  const p = placement.value;
  const box = p && !keyboard ? headBox(p) : null;
  if (!box) return null;
  try {
    const link = inApp ? getNativeLink() : null;
    if (link) {
      const data = await requestNativePhoto(link);
      if (!data) return null;
      const img = new Image();
      img.src = data;
      await img.decode();
      return cropToJpeg(img, img.naturalWidth, img.naturalHeight, box);
    }
    const video = camera?.getVideoElement();
    if (!video || !video.videoWidth) return null;
    return cropToJpeg(video, video.videoWidth, video.videoHeight, box);
  } catch {
    return null;
  }
}
provide(PHOTO_KEY, takePhoto);
/** The position strip shows while a round runs, or waits for the player to come back. */
const positionGuide = computed(() =>
  entry.positionGuide &&
  !keyboard &&
  state.value === 'running' &&
  !phoneDown.value &&
  !(prompt.value && round.value.phase === 'paused') && // the pause card lies there
  ['countdown', 'playing', 'paused'].includes(round.value.phase)
    ? entry.positionGuide
    : null,
);
const recording = ref(false);
/** Offered on the title screen only: it never stands between two rounds of a show. */
const canWarmUp = computed(
  () =>
    !keyboard &&
    !show.on &&
    !entry.handMenu &&
    state.value === 'running' &&
    round.value.phase === 'ready' &&
    (hint.value === 'ok' || warmUp.value !== null),
);

/** Exhibition mode: a hall, a queue and nobody at the remote. */
const show = useShow(entry, {
  phase: () => round.value.phase,
  muted: () => sounds.muted,
  open: openGame,
  hold,
  goOn: () => {
    hold(false);
    if (round.value.phase === 'paused') start();
  },
  rebuild: () => buildAgain(),
});
/** Commercial Studio Mode: the paid session and its screens; null anywhere else. */
const venue = show.studio;
const showView = show.view;
const showBest = show.best;
const showPlace = show.place;
const held = show.held;
const turn = nextGame(showRotation(games.map((g) => g.id)), entry.id);
/** Another game with the same camera; a session keeps its time and its player. */
function openGame(id: string): void {
  if (source) void router.replace(withOptions(gameRoute(id, source), route.query));
}
function nextInShow(): void {
  if (turn !== entry.id) openGame(turn);
}
/** In a studio that lets anybody try a game, while nobody has a session. */
const walkUp = computed(
  () => venue !== null && exhibition.freePlay && venue.view.value.stage === 'idle',
);
/**
 * A studio's own screen covers the game, or nobody may play it now: the game's words and buttons,
 * which ask for a raised hand, step back. Its picture goes on.
 */
const studioCovers = computed(
  () => venue !== null && venue.view.value.stage !== 'play' && !walkUp.value,
);
/** The next visitor finds the game as if it had just been opened. */
const freshStart = (): void => resetPlayer('next_visitor');
/** This session's player is gone: the round ends, and whoever comes is measured as somebody new. */
const stopPlayerWatch = onPlayerReset((reason: PlayerResetReason) => {
  if (reason === 'nobody_here') return; // found out while this game was opening
  changeAsked.value = false;
  menuDone();
  controlsOpen.value = false;
  camera?.changePlayer();
  diagLog('player_change', { game: entry.id, phase: round.value.phase, reason });
  if (!runtime) return;
  runtime.reset();
  showRound(runtime.getView());
});
/** The sound is off: nothing is heard, and what comes next is only shown. */
function quietVoice(): void {
  getVoice().cancel();
  stopClips();
}
/** Nobody speaks on: the game stands still, or nobody is there to hear it. */
function hushVoice(): void {
  hushAll();
  quietVoice();
}
/** A button of the menu that closes it behind itself. */
function hudDo(act: () => void): void {
  menuDone();
  controlsOpen.value = false;
  act();
}
/** The organiser stops everything at once, and lets it go on. */
function hold(on: boolean): void {
  held.value = on;
  if (on) {
    // The screen that says so has the buttons now, not the menu under it.
    menuDone();
    controlsOpen.value = false;
    hushVoice();
  }
  sounds.setHeld(on || menuPaused.value);
  // A round that was running waits for its player, and counts down before it goes on.
  runtime?.pause();
  if (runtime) showRound(runtime.getView());
}
/**
 * The open menu stops a round in camera play: that is how a hand on the phone, or a remote, pauses
 * the game. Closing it goes on, after 3-2-1, as soon as the player is seen.
 */
const menuPaused = ref(false);
/** Moti fills the silences around a round (docs/commercial-edition/MOTI_COMPANION.md). */
useCompanion({
  entry,
  studio: venue !== null,
  muted: () => sounds.muted,
  seen: () =>
    state.value === 'running' && !held.value && !menuPaused.value
      ? {
          phase: round.value.phase,
          here: keyboard !== null || hint.value !== 'no_body',
          cameraLost: phoneDown.value || stopped.value !== null,
          goodbye: show.on && show.view.value.mode === 'goodbye',
        }
      : null,
});
/** "Change player" was pressed once in a running round, which it would end. */
const changeAsked = ref(false);
watch(controlsOpen, (open) => {
  changeAsked.value = false;
  if (keyboard || !runtime) return;
  if (!open) {
    if (menuPaused.value) goOn();
  } else if (!held.value && ['countdown', 'playing'].includes(runtime.getView().phase)) {
    menuPaused.value = true;
    sounds.setHeld(true);
    hushVoice();
    runtime.pause();
    showRound(runtime.getView());
  }
});
function menuDone(): void {
  if (!menuPaused.value) return;
  menuPaused.value = false;
  sounds.setHeld(held.value);
}

// ---- Worked with a hand in the air (hands/HandsLayer.vue draws the cursor and presses).
/** Hands may choose on this game's screens between rounds: the buttons there are large. */
const handsOn = computed(
  () => handsAllowed.value && source !== null && source !== 'keyboard' && !entry.handMenu,
);
/** In a hall and in a studio a visitor has no pause: it would stop the clock they pay for. */
const pauseSign = entry.pauseSign !== false && !show.on;
/** A hand, or the arms crossed, opened the menu: it fills the screen with large buttons. */
const board = ref(false);
watch(controlsOpen, (open) => void (open || (board.value = false)));
watch(
  () => round.value.phase,
  (phase) => {
    // A raised hand started the round over the open menu.
    if (board.value && phase === 'countdown') controlsOpen.value = false;
  },
);
/** What ends a running round is held twice. */
const ends = computed(() => (inRound.value ? 'confirm' : undefined));
const BOARD_GAMES = 4;
const otherGames = computed(() =>
  show.on ? [] : games.filter((g) => g.id !== entry.id).slice(0, BOARD_GAMES),
);
const hands: HandsGame = {
  body: () => bodyState(),
  sure: () => !playerInDoubt(bodyState()),
  playerId: () => playerId,
  arm: () => calibration.value?.report.items.arms.value ?? null,
  phase: () => round.value.phase,
  stopped: () => (held.value && !venue) || !built.value,
  ownHands: entry.handMenu === true,
  pauseSign,
  pause(): void {
    if (round.value.phase !== 'playing') return;
    dispatchCommand('PAUSE_GAME', {}, 'gesture');
    // The menu has hushed whoever spoke: a moment later Moti can listen, without a button.
    if (voiceOn.value && menuPaused.value && getVoice().canListen()) setTimeout(talkToMoti, 250);
  },
};
/** Every way to the same thing: a button here, a key, a hand, a word (commands/ids.ts). */
function stopRound(): boolean {
  if (!runtime || held.value || !['countdown', 'playing'].includes(round.value.phase)) return false;
  if (keyboard) {
    runtime.pause();
    showRound(runtime.getView());
    return true;
  }
  board.value = !show.on;
  controlsOpen.value = true;
  return true;
}
/** Back to the game's title: nothing of the round is left. */
function toTitle(): boolean {
  if (!runtime || held.value || venue) return false;
  menuDone();
  controlsOpen.value = false;
  runtime.reset();
  showRound(runtime.getView());
  return true;
}
/** As a press on the game's own "Play", which may ask something first; else the round begins. */
function begin(): boolean {
  if (held.value || state.value !== 'running' || !runtime) return false;
  if (!['ready', 'finished'].includes(round.value.phase)) return false;
  menuDone();
  controlsOpen.value = false;
  const own = [...(page.value?.querySelectorAll<HTMLElement>('[data-primary]') ?? [])].find(
    (el) => onScreen(el) && !hud.value?.contains(el),
  );
  if (own) own.click();
  else start();
  return true;
}
function setMuted(to: boolean): boolean {
  if (muted.value === to) return false;
  sounds.setMuted(to);
  muted.value = sounds.muted;
  if (to) quietVoice();
  return true;
}
const stopCommands = commands.register(
  {
    PAUSE_GAME: stopRound,
    RESUME_GAME() {
      if (venue || (!menuPaused.value && !held.value && round.value.phase !== 'paused'))
        return false;
      goOn();
    },
    START_GAME: begin,
    RESTART_GAME: () => toTitle() && begin(),
    END_GAME: () => inRound.value && toTitle(),
    CHANGE_PLAYER() {
      if (keyboard || show.on) return false;
      resetPlayer('change_player');
    },
    RECALIBRATE() {
      if (keyboard || !camera || !toTitle()) return false;
      camera.recentre();
    },
    OPEN_CAMERA_SETUP() {
      if (keyboard || show.on) return false;
      // Somebody who lost the camera wants it back, not another page.
      if (cameraState.value === 'starting') return false;
      if (!phoneDown.value) void startCamera();
    },
    MUTE_AUDIO: () => setMuted(true),
    UNMUTE_AUDIO: () => setMuted(false),
    SHOW_SCORE: () => ({
      en: `${score.value} ${typeof scoreLabel.value === 'function' ? scoreLabel.value(score.value) : (scoreLabel.value ?? 'points')}`,
      ta: `உங்கள் மதிப்பெண் ${score.value}`,
    }),
    SHOW_HELP: () => void stopRound(),
    SHOW_INSTRUCTIONS() {
      stopRound();
      return { en: entry.description, ta: entry.descriptionTa ?? entry.description };
    },
  },
  () => inRound.value,
);
/** A button of this page that is also a command. */
function press(command: CommandId, event?: MouseEvent): void {
  if (event) letGo(event);
  dispatchCommand(command, {}, event && event.detail === 0 ? 'remote' : 'touch');
}
/** On the large menu: the next of the levels this game knows, from the next round on. */
const levels = computed(() => PLAY_LEVELS.filter((l) => entry.levels?.includes(l)));
function nextLevel(event: MouseEvent): void {
  letGo(event);
  const at = levels.value.indexOf(playStyle.level ?? 'normal');
  const level = levels.value[(at + 1) % levels.value.length]!;
  dispatchCommand('SET_DIFFICULTY', { level }, 'touch');
}
/** From the menu, the pause card or the organiser's screen, without a raised hand. */
function goOn(): void {
  const open = menuPaused.value;
  if (held.value) hold(false);
  menuDone();
  controlsOpen.value = false;
  // The organiser may have stopped an empty title screen: that starts nothing.
  if (open || round.value.phase === 'paused') start();
}
/** A button asks for the round to begin, or to go on. */
function start(): void {
  if (!startHeld.value && !show.startClosed(round.value.phase)) runtime?.requestStart();
}
function nextVisitor(): void {
  if (held.value) hold(false);
  show.restart();
  freshStart();
}
/** An unattended game tries its camera again by itself. */
const RETRY_CAMERA_MS = 15_000;
let failedAt: number | null = null;
/** A game that failed makes room for the next one; one that never comes does too, much later. */
const MOVE_ON_MS = 10_000;
const LOADING_MOST_MS = 90_000;
let notBuiltSince = performance.now();
function moveOn(now: number): void {
  if (now - notBuiltSince < (broken.value ? MOVE_ON_MS : LOADING_MOST_MS)) return;
  notBuiltSince = now;
  if (turn !== entry.id) nextInShow();
  else buildAgain(); // the only game of this show
}
function runShow(body: BodyState): void {
  const now = performance.now();
  if (!built.value || broken.value) {
    venue?.update({ ...sightOf(body), noCamera: broken.value }, studioStep(now));
    return moveOn(now);
  }
  if (venue) runStudio(body, now);
  const action = show.update(
    {
      phase: round.value.phase,
      present: body.hint !== 'no_body',
      starting: round.value.hold > 0 || (body.hint === 'stand_still' && body.readyProgress > 0.2),
      blind: state.value !== 'running',
      mayEnd: !Number.isFinite(round.value.remainingMs) && calmMoment(body),
    },
    now,
  );
  if (action === 'next_game') nextInShow();
  else if (action === 'fresh_start') freshStart();
  else if (action === 'end_round') runtime?.finish();
  if (state.value !== 'error' || !canRetry.value || needPhone.value) failedAt = null;
  else if (failedAt === null) failedAt = now;
  else if (now - failedAt > RETRY_CAMERA_MS) {
    failedAt = null;
    void startCamera();
  }
}

// ---- A paid session: what it sees of this page, and what it asks for.
let studioAt: number | null = null;
function studioStep(now: number): number {
  const dt = studioAt === null ? 0 : now - studioAt;
  studioAt = now;
  return dt;
}
/** Still loading is no trouble: a camera that was there and is gone is. */
const cameraGone = computed(
  () => cameraState.value === 'error' || stopped.value !== null || phoneDown.value,
);
function sightOf(body: BodyState) {
  return {
    body,
    seen: body.hint === 'ok' && !playerInDoubt(body),
    people: people.value?.people ?? 0,
    noCamera: cameraGone.value,
    menuOpen: menuPaused.value,
    mayEnd: !Number.isFinite(round.value.remainingMs) && calmMoment(body),
    guided: guideOn.value,
  };
}
function runStudio(body: BodyState, now: number): void {
  if (!venue) return;
  const action = venue.update(sightOf(body), studioStep(now));
  if (action === 'end_round') runtime?.finish();
  venue.live({
    camera: {
      state: cameraGone.value
        ? 'lost'
        : cameraState.value === 'running'
          ? 'ok'
          : cameraState.value === 'starting'
            ? 'starting'
            : 'off',
      line: cameraGone.value ? hintText.value || inLanguage(errorText.value) : '',
    },
    game: { id: entry.id, name: entry.title, phase: round.value.phase },
    warnings: cameraProblem.value ? [inLanguage(cameraProblem.value)] : [],
  });
}

let stage: Stage | null = null;
let runtime: GameRuntime | null = null;
let cleanUp: (() => void) | null = null;
let closeStudio: (() => void) | null = null;
let camera: BodyCamera | null = null;
/** Who the camera follows; the game hears of it once it is there. */
let playerId: string | null = null;
/** Picked by the game before or after the camera starts. */
let battingSide: BodySide | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let removeHook: (() => void) | null = null;
let scripted: Partial<BodyState> | null = null; // dev tests only
let disposed = false;

const share = new TrackerShare();
const bodyLog = createBodyLog();
function bodyState(): BodyState {
  const s = keyboard?.getState() ?? camera?.getState() ?? NO_BODY;
  return scripted ? { ...s, ...scripted } : s;
}

// --- remote diagnostics (only when the server runs with DIAG_LOG): numbers and moves, no video ---
watch(
  () => round.value.phase,
  (phase) =>
    diagLog('round', { game: entry.id, phase, round: round.value.round, score: score.value }),
);
watch([state, phoneLive, hint], ([st, live, h]) =>
  diagLog('body_state', { state: st, phoneLive: live, hint: h, error: errorText.value }),
);

/**
 * From the countdown until the round ends the camera follows only the player who started it:
 * people walking past or stepping in are ignored, and a hidden player is waited for. On the title
 * and end screens someone else can take over (raise a hand, or step in once the player has left).
 */
function applyPlayerLock(): void {
  if (inRound.value) camera?.lockPlayer();
  else camera?.unlockPlayer();
}
watch(
  () => round.value.phase,
  (phase) => {
    stage?.setInRound(['countdown', 'playing', 'paused'].includes(phase));
    applyPlayerLock();
    if (camera) diagLog('player_lock', { ...camera.getPlayerLock(), phase: round.value.phase });
  },
);

function onMove(e: BodyEvent): void {
  if (round.value.phase === 'playing' && (trackingInterrupted || playerInDoubt(bodyState())))
    return;
  diagLog('move', { ...e, phase: round.value.phase });
  runtime?.move(e);
}

let trackingInterrupted = false;
/**
 * In every game: while it is not sure that the camera follows the player, or they are measured
 * again, the round stands still. No score, no time and no move counts, and after about a second it
 * shows as paused. One missed reading is no doubt: the lock knows how long that may take.
 */
function playerInDoubt(body: BodyState): boolean {
  return playerAway() || (!keyboard && !scripted && !!lockNow()?.locked && body.hint !== 'ok');
}
function playerAway(): boolean {
  return !keyboard && !scripted && lockNow()?.wait === true;
}
const lockNow = (): PlayerLockView | undefined => camera?.getPlayerLock();

/** Who the player is goes on to the next game, in the memory of this page only. */
function remember(): void {
  if (!camera || !source) return;
  const inView = camera.getPlayerLock().people > 0;
  keepPlayer(camera.exportPlayer(), source, inView, performance.now());
  keepCalibration(camera.exportCalibration(), source);
}

function errorMessage(err: unknown): string {
  switch (err instanceof WebcamTrackingError ? err.code : 'unknown') {
    case 'permission_denied':
      return 'The camera is blocked. Allow camera access in your browser, then press Try again.';
    case 'no_camera':
      return 'No camera found. Plug in a webcam, then press Try again.';
    case 'insecure_context':
      return 'The camera needs a secure (HTTPS) page.';
    case 'connection_failed':
      return 'Nothing arrived from the phone. Keep the camera page open on the phone, then press Try again. Phones that cannot track by themselves send video, which needs the same Wi-Fi as this computer.';
    case 'model_load_failed':
      return 'The body-tracking model could not be loaded. Check your connection and try again.';
    default:
      return 'Body tracking could not start. Please try again.';
  }
}

async function startCamera(): Promise<void> {
  if (!source) return;
  if (source === 'keyboard') {
    setHint('ok');
    cameraState.value = 'running';
    return;
  }
  remember(); // a camera that starts again in the middle of a round still knows its player
  camera?.stop();
  const trackers = parseTrackers(route.query['trackers']);
  let c: BodyCamera;
  try {
    c = createBodyCamera(source, {
      positionSteering: entry.positionSteering === true,
      protectPlayer: entry.protectPlayer === true,
      batting: entry.batting === true,
      realBat: !show.on || exhibition.allowBat,
      dancing: entry.dancing === true,
      crowd: entry.crowd === true || show.on, // a hall is full of people who only watch
      newPlayerId,
      profile: profileNow(),
      posture: trackingSettings.posture,
      unattended: show.on,
      delegate: parseDelegateMode(route.query['delegate']),
      ...(trackers ? { trackers } : {}),
    });
  } catch (err) {
    if (err instanceof NoPhoneConnectionError) {
      void router.replace(setupRoute(entry.id));
      return;
    }
    errorText.value = errorMessage(err);
    cameraState.value = 'error';
    return;
  }
  phone.watch();
  camera = c;
  const askedAt = performance.now();
  c.setBattingSide(battingSide);
  const known = keptPlayer(source, performance.now());
  if (known) c.restorePlayer(known);
  const measured = known && keptCalibration(source);
  if (measured) c.restoreCalibration(measured);
  applyPlayerLock();
  cameraState.value = 'starting';
  c.subscribeCameraStatus((s) => onCameraStatus(c, s));
  c.subscribe((frame) => {
    playerId = frame.playerId ?? playerId;
    // The model sometimes sees a body in the test camera's picture: not the made-up player's.
    if (!scripted) runtime?.setPlayer(playerId);
    setHint(scripted?.hint ?? frame.state.hint);
    readyProgress.value = frame.state.readyProgress;
    runWarmUp(frame.state);
    if (guideOn.value) updateGuide(bodyState());
    updateHelp(bodyState());
    test.note(frame);
    bodyLog.note(frame.state);
    frame.events.forEach(onMove);
  });
  try {
    await c.start();
    if (disposed || camera !== c) return;
    attachVideo(c);
    cameraState.value = 'running';
    usedCamera.value = source;
    gameNotes.camera(entry.id, controls(), performance.now() - askedAt, null);
  } catch (err) {
    if (disposed || camera !== c) return;
    errorText.value = errorMessage(err);
    const why = err instanceof WebcamTrackingError ? err.code : 'unknown';
    gameNotes.camera(entry.id, controls(), performance.now() - askedAt, why);
    // A TV may also claim a camera it does not have, or somebody said no to it: a phone still can.
    if (inApp && (why === 'no_camera' || isTvBrowser(navigator.userAgent))) offerPhone();
    cameraState.value = 'error';
  }
}

/** The app tells this page where its phone camera link stands. */
function watchPhoneLink(): void {
  const link = inApp && source === 'webcam' ? getNativeLink() : null;
  if (!link || stopLinkWatch) return;
  stopLinkWatch = link.subscribe((m) => {
    if (m.t !== 'link') return;
    const before = phoneLink.value?.state;
    phoneLink.value = m;
    diagLog('phone_link', { state: m.state });
    // The phone just joined while the TV waits for a camera: start the game with it.
    if (
      m.state === 'connected' &&
      before !== 'connected' &&
      needPhone.value &&
      cameraState.value === 'error'
    )
      void startCamera();
  });
  link.send({ t: 'linkState' });
}

/** No camera on this device: show the QR code and wait for a phone. */
function offerPhone(): void {
  const link = getNativeLink();
  if (!link) return;
  watchPhoneLink();
  needPhone.value = true;
  link.send({ t: 'linkStart' });
}

function attachVideo(c: BodyCamera): void {
  const video = c.getVideoElement();
  const sink = cameraSink.value;
  if (!video || !sink || video.parentElement === sink) return;
  video.setAttribute('aria-hidden', 'true');
  video.muted = true;
  video.playsInline = true;
  sink.replaceChildren(video);
  if (video.paused) void video.play().catch(() => undefined);
}

/** Back in view this long, a paused player goes on by themselves. */
const AUTO_RESUME_MS = 1200;
function updateHud(): void {
  if (!stage || !built.value) return;
  recording.value = isRemoteLogOn();
  const body = bodyState();
  feetHidden.value = body.joints !== null && !body.seated && !feetVisible(body);
  if (!keyboard) setHint(body.hint); // also changes when results stop arriving
  findTrouble();
  updateGuide(body);
  updateHelp(body);
  wantView(
    state.value === 'running' &&
      !['countdown', 'playing'].includes(round.value.phase) &&
      (shownHint.value !== 'ok' || previewTarget.value !== null),
  );
  if (camera) {
    const snap = camera.getStatsSnapshot();
    people.value = camera.getPlayerLock();
    remember();
    const running = state.value === 'running';
    // Only this device's own camera shares its chip with the picture; a TV's phone does not.
    const own = snap.stats.native;
    if (running && own && own.delegate !== 'phone') {
      const waiting = !['countdown', 'playing'].includes(round.value.phase);
      const most = share.update(
        { hz: snap.stats.trackingHz, delayMs: own.delayP50Ms },
        waiting,
        performance.now(),
      );
      if (most !== null) {
        stage.giveWay(most);
        // The app loads its model again for this: never in the middle of a round. Nor in a hall,
        // where people stand about: there the player must be told apart from them first of all.
        if (waiting && !show.on) camera.followOne();
      }
    }
    stage.setTrackingHz(trackerRateForQuality(snap, running));
    diag.value = buildDiagnostics({
      snap,
      engine: stage.engineKind,
      fps: stage.getFps(),
      quality: stage.getQualityInfo(),
      camera: running,
    });
    // "Automatic" gets lighter for a model that is too slow for this device, and back.
    if (running) {
      const speed = { readingsPerSecond: snap.stats.trackingHz, modelMs: snap.stats.inferenceMs };
      const before = camera.getProfile();
      const profile = noteSpeed(speed, performance.now());
      if (profile !== before) {
        camera.setProfile(profile);
        diagLog('profile', { profile, ...speed });
      }
    }
    test.update(
      diag.value,
      body,
      { link: camera.linkStats(), profile: camera.getProfile() },
      performance.now(),
    );
  }
  bodyLog.write(body, () => ({
    game: entry.id,
    source,
    state: state.value,
    ...(diag.value ?? {}),
  }));
}

/** Pressed with a pointer (or in keyboard play) a button must not keep the focus: Enter plays. */
function letGo(e: MouseEvent): void {
  if (e.detail > 0 || keyboard) (e.currentTarget as HTMLElement).blur();
}

function toggleSound(event?: MouseEvent): void {
  press(muted.value ? 'UNMUTE_AUDIO' : 'MUTE_AUDIO', event);
}

/** 3-2-1-go, and the music of the phase. */
function playPhase(view: typeof round.value): void {
  if (view.phase === 'countdown' && view.count !== round.value.count) sounds.play('tick');
  if (view.phase === 'playing' && round.value.phase === 'countdown') sounds.play('go');
  sounds.setPhase(view.phase);
}

function showRound(view: typeof round.value): void {
  if (!runtime) return;
  playPhase(view);
  if (view.phase !== round.value.phase) {
    show.phaseChanged(view.phase, round.value.phase, runtime.score);
    if (view.phase === 'playing' && !show.on) notePlayed(entry.id);
    const { phase } = round.value;
    const alone = hint.value === 'no_body';
    const { score, level } = runtime;
    gameNotes.phase(entry.id, view.phase, phase, score, alone, controls(), diag.value, level);
  }
  round.value = view;
  score.value = runtime.score;
  panel.value = runtime.panel;
  highlight.value = runtime.highlight;
  message.value = runtime.message;
}

/**
 * "Find me again": the round stays as it is. Somebody who looks like the player is followed at
 * once; anybody else is asked to raise a hand. Then it goes on after 3-2-1.
 */
function findPlayer(event: MouseEvent): void {
  if (!camera || !inRound.value) return;
  letGo(event);
  camera.findPlayer();
  people.value = camera.getPlayerLock();
  diagLog('player_find', { game: entry.id, phase: round.value.phase });
  const fromMenu = controlsOpen.value;
  goOn();
  if (fromMenu && event.detail === 0) void nextTick(leaveMenu);
}

/** "Change player": somebody else plays. A round that is running ends, so that is asked first. */
function changePlayer(event: MouseEvent): void {
  if (inRound.value && !changeAsked.value) {
    changeAsked.value = true;
    return;
  }
  letGo(event);
  resetPlayer('change_player');
  if (event.detail === 0) void nextTick(leaveMenu);
}

function recentre(event: MouseEvent): void {
  letGo(event);
  menuDone();
  controlsOpen.value = false;
  camera?.recentre();
  if (!runtime) return;
  runtime.reset();
  showRound(runtime.getView());
  // With a remote the menu closes, and the ring is back on the game's own main button.
  if (event.detail === 0 && !keyboard) void nextTick(leaveMenu);
}

/** Loads the game's own code and lets it build its scene. */
async function startGame(s: Stage): Promise<void> {
  s.setLoading(true);
  const definition: GameDefinition = await entry.load();
  if (disposed) return; // somebody left while the code was on its way
  const r = new GameRuntime(definition, {
    seed: Date.now(),
    onError(err) {
      console.error(`[game] ${entry.id}`, err);
      gameNotes.error('game', 'in_play');
    },
    instantKeyboard: !!keyboard && entry.instantKeyboard,
    ...(autoResume || (entry.protectPlayer && !keyboard) ? { autoResumeMs: AUTO_RESUME_MS } : {}),
    ...(entry.handMenu ? { calm: true } : {}),
    onReport: (report) => noteReport({ ...report, game: entry.id }),
  });
  const studio = createStudio({
    scene: s.scene,
    canvas: canvas.value!,
    sounds,
    hasCamera: seesPicture,
    wantPictures: wantStudioPictures,
    picture: cameraPicture,
    speed: () => ({ fps: diag.value?.fps ?? 30, trackingHz: diag.value?.processedHz ?? 0 }),
    holdStart: (on) => (startHeld.value = on),
  });
  closeStudio = studio.dispose;
  const game: Game = {
    cameraControls: source === 'webcam' || source === 'phone',
    scene: s.scene,
    stage: s,
    get score() {
      return r.score;
    },
    get player() {
      return r.player;
    },
    get calibration() {
      return calibration.value?.report ?? null;
    },
    get phase() {
      return r.getView().phase;
    },
    get remainingMs() {
      return r.getView().remainingMs;
    },
    get health() {
      const d = diag.value;
      return d && { fps: d.fps, readingsPerSecond: d.processedHz, modelMs: d.inferenceMs };
    },
    onRoundStart: r.onRoundStart,
    onRoundEnd: r.onRoundEnd,
    onPlayerChange: r.onPlayerChange,
    onFrame: r.onFrame,
    onAnyFrame: r.onAnyFrame,
    onMove: r.onMove,
    onAnyMove: r.onAnyMove,
    addScore: r.addScore,
    finish: r.finish,
    report: r.report,
    style: playStyle,
    setBattingSide(side) {
      battingSide = side;
      camera?.setBattingSide(side);
    },
    hall: {
      setRules: show.setRules,
      next() {
        // In a paid session the same visitor goes on until their time is up.
        if (!held.value && !venue?.busy) nextVisitor();
      },
    },
    get muted() {
      return sounds.muted;
    },
    random: r.random,
    setLevel: r.setLevel,
    setPanel: r.setPanel,
    showMessage: r.showMessage,
    playSound: sounds.play,
    loadSounds: sounds.load,
    setMusic: sounds.setMusic,
    setMusicVolume: sounds.setMusicVolume,
    band: sounds.band,
    studio,
  };
  const done = await definition.setup(game);
  if (disposed) {
    done?.();
    return;
  }
  cleanUp = done ?? null;
  if (!show.on) void loadGoals(games);
  overlay.value = definition.overlay;
  cardOnLeft.value = definition.cardOnLeft ?? false;
  compactHud.value = definition.compactHud ?? false;
  scoreLabel.value = definition.scoreName;
  runtime = r;
  r.setPlayer(playerId);
  s.setLoading(false);
  s.onFrame((dtMs) => {
    test.collector.frame(dtMs);
    // A shader compilation stall shouldn't consume a whole simulated start gesture.
    keyboard?.update(Math.min(dtMs, 100));
    const body = bodyState();
    if (!keyboard && body.placement !== placement.value) placement.value = body.placement;
    if (held.value || menuPaused.value) return;
    const noStart =
      show.startClosed(r.getView().phase) ||
      ((startHeld.value || warmUp.value !== null || entry.handMenu === true) &&
        r.getView().phase !== 'playing');
    trackingInterrupted = r.getView().phase === 'playing' && playerInDoubt(body);
    const input =
      r.getView().phase === 'paused' && playerAway()
        ? { ...body, hint: 'no_body' as const, raised: null }
        : noStart
          ? { ...body, raised: null }
          : body;
    showRound(r.tick(input, dtMs, trackingInterrupted));
    const now = round.value;
    const playing =
      now.phase === 'playing' && !trackingInterrupted && body.hint === 'ok' && !cameraGone.value;
    show.played(now, dtMs, playing);
  });
}

function onKey(e: KeyboardEvent): void {
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  if (e.code === 'KeyM' && !e.repeat) return toggleSound();
  if (show.on && !e.repeat && showKey(e)) return e.preventDefault();
  if (menuKey(e)) return e.preventDefault();
  if (keyboard) {
    if (startHeld.value && (e.code === 'Enter' || e.code === 'Space')) return;
    if (isControl(e.target) || !keyboard.press(e.code, round.value.phase)) return;
    e.preventDefault(); // no page scrolling
    return;
  }
  if (!e.repeat && (e.key === 'd' || e.key === 'D')) showTrackingTest(!trackingTestShown.value);
}

/** The organiser's keys; a remote's Play/Pause stops everything too. */
function showKey(e: KeyboardEvent): boolean {
  if (venue) return studioKey(e);
  // Where staff have PINs the letters are theirs alone; a stop from the remote is for everybody.
  if (visitorsOnly.value && e.code.startsWith('Key')) return false;
  if (e.code === 'KeyP' || e.key === 'MediaPlayPause' || e.key === 'MediaPause') {
    if (held.value) goOn();
    else hold(true);
  } else if (e.code === 'KeyR') nextVisitor();
  else if (e.code === 'KeyN') nextInShow();
  else return false;
  return true;
}

/** In a studio the next visitor comes from the desk. What was stopped there goes on there. */
function studioKey(e: KeyboardEvent): boolean {
  const letter = e.code === 'KeyP' && !visitorsOnly.value;
  if (!letter && e.key !== 'MediaPlayPause' && e.key !== 'MediaPause') return false;
  if (venue!.view.value.stopped === 'no') venue!.pause();
  else venue!.resume();
  return true;
}

const page = ref<HTMLElement | null>(null);
const hud = ref<HTMLElement | null>(null);
const hudToggle = ref<HTMLButtonElement | null>(null);
/** A button in one of this page's own messages ("Try again", "Find me again", "Go on"). */
const offered = (): HTMLElement | undefined =>
  [
    ...(page.value?.querySelectorAll<HTMLElement>(
      '.banner button, .phone-panel button, .round button',
    ) ?? []),
  ].find(onScreen);
/**
 * A TV remote in camera play. Whenever nothing is chosen and the game's own screen does not take
 * the key, any arrow or OK goes to the button of a message on the screen, else to the game's menu:
 * no key is ever without an answer. Between rounds the game's own screen has the arrows, and passes
 * on an Up from its first row. In the menu Down and Up walk, and it closes behind its last button.
 */
function menuKey(e: KeyboardEvent): boolean {
  const at = document.activeElement;
  if (held.value) return heldKey(e);
  const inMenu = hud.value?.contains(at) === true || at === hudToggle.value;
  if (!inMenu) {
    const arrow = e.key.startsWith('Arrow');
    if (keyboard || (!arrow && e.key !== 'Enter' && e.key !== 'Select')) return false;
    const message = offered();
    const onMessage = message !== undefined && message === at;
    if (!nothingFocused() && !(onMessage && arrow)) return false;
    const next = onMessage ? menuStart() : (message ?? menuStart());
    next?.focus({ preventScroll: true });
    return next !== null;
  }
  if (e.key === 'Escape') {
    leaveMenu();
    return true;
  }
  const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
  if (step < 0 && e.key !== 'ArrowUp' && e.key !== 'ArrowLeft') return false;
  const items = menuItems();
  const next = items[items.indexOf(at as HTMLElement) + step];
  if (next) next.focus({ preventScroll: true });
  else if (step > 0) leaveMenu();
  return true;
}
/** The organiser's screen lies over everything: the remote stays on its buttons. */
function heldKey(e: KeyboardEvent): boolean {
  if (venue) return false; // its own screen has the remote
  const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
  const buttons = [...(page.value?.querySelectorAll<HTMLElement>('.held button') ?? [])];
  const at = buttons.indexOf(document.activeElement as HTMLElement);
  if (step === undefined && !(at < 0 && (e.key === 'Enter' || e.key === 'Select'))) return false;
  const next = at < 0 ? 0 : Math.max(0, Math.min(buttons.length - 1, at + (step ?? 0)));
  buttons[next]?.focus({ preventScroll: true });
  return true;
}
const menuItems = (): HTMLElement[] =>
  [
    ...(hudToggle.value ? [hudToggle.value] : []),
    ...(hud.value?.querySelectorAll<HTMLElement>('a, button') ?? []),
  ].filter(onScreen);
/** The menu's own button; without one the menu is always open. */
const menuStart = (): HTMLElement | null => hudToggle.value ?? menuItems()[0] ?? null;
function leaveMenu(): void {
  controlsOpen.value = false;
  (document.activeElement as HTMLElement | null)?.blur();
  const next = offered() ?? document.querySelector<HTMLElement>('[data-primary]');
  next?.focus({ preventScroll: true });
}
/** A message with a button takes the remote at once: OK is then all it needs. */
watch(
  () => [
    state.value === 'error',
    trouble.value === 'camera_stopped',
    missingPlayer.value,
    round.value.phase === 'paused' && prompt.value !== null,
  ],
  () => {
    if (!keyboard && nothingFocused()) offered()?.focus({ preventScroll: true });
  },
  { flush: 'post' },
);
/** TV Back with no menu/panel open opens the game menu (Home lives there); Back again closes it. */
useTvRemoteKeys({
  onBack: () => {
    if (held.value) return true; // the organiser's screen stays
    const at = document.activeElement;
    if (hud.value?.contains(at) === true || at === hudToggle.value) return false;
    controlsOpen.value = true;
    void nextTick(() => menuStart()?.focus({ preventScroll: true }));
    return true;
  },
});
function toggleMenu(e: MouseEvent): void {
  board.value = pressedByHand();
  controlsOpen.value = !controlsOpen.value;
  if (e.detail > 0) (e.currentTarget as HTMLElement).blur();
}
/** Nothing speaks on while the app is in the background. */
function onHidden(): void {
  if (document.hidden) hushVoice();
}

/** A focused button or link keeps its own keys. */
const isControl = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('a, button') !== null;
const onKeyUp = (e: KeyboardEvent): void => keyboard?.release(e.code);
const onBlur = (): void => keyboard?.leave(round.value.phase);

/** The scene shows after this long even when something in it is still on its way. */
const COVER_MOST_MS = 2500;
/** No game: no camera either. */
function fail(text: TextKey): void {
  if (disposed) return;
  tellBusy(false);
  camera?.stop();
  camera = null;
  brokenText.value = text;
  notBuiltSince = performance.now();
  broken.value = true;
}
/** The app compares its two ways to follow a body only once this page has built its scene. */
function tellBusy(on: boolean): void {
  if (inApp && source === 'webcam') getNativeLink()?.send({ t: 'busy', on });
}

onMounted(async () => {
  const el = canvas.value;
  if (!el) return;
  if (!source) {
    void router.replace(setupRoute(entry.id)); // entered without choosing a camera
    return;
  }
  // Before the scene is there: the sound can be switched off while the game still loads.
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onHidden);
  if (source !== 'keyboard') handsGame.value = hands;
  watchPhoneLink();
  watchApp();
  stopTest = test.listen(inApp && source === 'webcam' ? getNativeLink() : null);
  tellBusy(true);
  void startCamera();
  // Before the scene is there: a show goes on when a game or its picture never comes.
  timer = setInterval(() => {
    updateHud();
    if (show.on) runShow(bodyState());
  }, 250);
  try {
    const graphics = currentGraphics(route.query['graphics']);
    const s = await createStage(el, {
      initialTier: graphics.initialTier,
      lockTier: graphics.locked,
      antialias: graphics.antialias,
      ultra: graphics.ultra,
      inApp: getNativeLink() !== null,
      shareWithTracker: entry.positionSteering === true && !keyboard,
      forceWebGL: route.query['renderer'] === 'webgl' || entry.ownPicture === true,
      ownPicture: entry.ownPicture === true,
      reducedMotion:
        playStyle.calmEffects || window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    if (disposed) {
      s.dispose();
      return;
    }
    stage = s;
  } catch (err) {
    console.error('[game] stage failed', err);
    if (!disposed) gameNotes.error('stage', 'not_started');
    fail('error.view');
    return;
  }
  try {
    await startGame(stage);
  } catch (err) {
    console.error(`[game] ${entry.id} failed to start`, err);
    if (!disposed) gameNotes.error('game', 'not_started');
    fail('error.game');
    return;
  }
  if (disposed) return;
  built.value = true;
  builtWell();
  gameNotes.loaded(entry.id, performance.now() - openedAt);
  tellBusy(false);
  void stage.whenDrawn(COVER_MOST_MS).then(() => (covered.value = false));
  if (import.meta.env.DEV && route.query['e2e'] === '1') {
    void import('../dev/gameHook').then(({ installBodyHook }) => {
      if (disposed) return;
      removeHook = installBodyHook({
        get state() {
          return state.value;
        },
        get body() {
          return bodyState();
        },
        get score() {
          return score.value;
        },
        get diagnostics() {
          return diag.value;
        },
        get session() {
          return round.value;
        },
        setBody(body) {
          scripted = body;
        },
        move(move) {
          onMove({ ...move, sequence: 0, timestampMs: performance.now() });
        },
      });
    });
  }
});

onBeforeUnmount(() => {
  disposed = true;
  if (handsGame.value === hands) handsGame.value = null;
  stopCommands();
  runtime?.leave();
  venue?.dispose();
  gameNotes.left(entry.id, score.value);
  if (source) noteLately(entry.id, controls(), diag.value);
  window.removeEventListener('keydown', onKey);
  window.removeEventListener('keyup', onKeyUp);
  window.removeEventListener('blur', onBlur);
  document.removeEventListener('visibilitychange', onHidden);
  if (timer) clearInterval(timer);
  removeHook?.();
  stopLinkWatch?.();
  wantView(false);
  stopAppWatch?.();
  stopTest?.();
  if (!built.value) tellBusy(false);
  phone.stop();
  stopPlayerWatch();
  provideDiagnostics(null);
  moti.dispose();
  remember();
  camera?.stop();
  // The phone stays connected for the next game; "Change camera" ends it.
  cleanUp?.();
  closeStudio?.();
  sounds.dispose();
  stage?.dispose();
  stage = null;
});
</script>

<template>
  <main
    ref="page"
    class="playground"
    data-testid="playground"
    :data-game="entry.id"
    :data-session="round.phase"
    :class="{
      'in-show': show.on,
      'in-studio': venue !== null,
      'hands-on': handsOn,
      'menu-paused': menuPaused,
    }"
    :lang="language"
    :data-source="source ?? 'none'"
    :data-phone="source === 'phone' ? (phoneLive ? 'live' : 'down') : undefined"
    :data-phone-video="source === 'phone' ? phoneVideo : undefined"
  >
    <canvas
      ref="canvas"
      class="stage-canvas"
      data-testid="stage-canvas"
      :aria-label="entry.title"
    ></canvas>
    <Transition name="game-cover">
      <div v-if="covered && state !== 'error'" class="game-cover" aria-hidden="true">
        <!-- The small one is on the menu's shelf already, so there is a picture from the start. -->
        <img v-if="entry.coverSmall" :src="entry.coverSmall" decoding="sync" alt="" />
        <img v-if="entry.cover" :src="entry.cover" decoding="sync" alt="" />
      </div>
    </Transition>
    <component
      :is="overlay"
      v-if="overlay && state === 'running' && !phoneDown && !stopped && !studioCovers"
      class="game-screen"
      :source="source"
      :phase="round.phase"
      :remaining="round.remainingMs"
      :hint="overlayHint"
      :progress="readyProgress"
      :feet-hidden="feetHidden"
      :panel="panel"
      :message="message"
      :score="score"
      :people="people?.people ?? 0"
      @start="start"
      @recalibrate="recentre"
      @preview="mountPreview"
      @leave="router.push('/')"
    />
    <PositionGuide
      v-if="positionGuide"
      :placement="placement"
      :lane-edge="positionGuide.laneEdge"
    />
    <button
      v-if="compactHud"
      ref="hudToggle"
      class="hud-toggle"
      type="button"
      :aria-label="t('menu.controls')"
      :aria-expanded="controlsOpen"
      @click="toggleMenu"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          :d="controlsOpen ? 'M5 5L19 19 M5 19L19 5' : 'M4 6H20 M4 12H20 M4 18H20'"
          fill="none"
          stroke="currentColor"
          stroke-width="3"
          stroke-linecap="round"
        />
      </svg>
    </button>
    <div
      ref="hud"
      class="hud"
      :class="{
        collapsed: compactHud && !controlsOpen,
        early: state === 'loading' && !keyboard,
        board: board && controlsOpen,
      }"
    >
      <h2 v-if="board" class="board-title">{{ inRound ? t('round.paused') : entry.title }}</h2>
      <button
        v-if="menuPaused && !held"
        class="small-button go-on"
        type="button"
        data-testid="menu-go-on"
        @click="press('RESUME_GAME', $event)"
      >
        {{ t('menu.goOn') }}
      </button>
      <template v-if="venue">
        <button
          class="small-button stop not-on-board"
          type="button"
          data-hands="off"
          data-testid="show-hold"
          @click="hudDo(venue.pause)"
        >
          {{ t('menu.pauseAll') }}
        </button>
        <button
          class="small-button stop not-on-board"
          type="button"
          data-hands="off"
          data-testid="studio-stop"
          @click="hudDo(venue.emergency)"
        >
          {{ t('studio.emergency') }}
        </button>
        <button
          v-if="venue.view.value.stage === 'play' && !venue.view.value.closing"
          class="small-button"
          type="button"
          data-testid="studio-other-menu"
          @click="hudDo(venue.otherGame)"
        >
          {{ t('studio.other') }}
        </button>
      </template>
      <template v-else-if="show.on">
        <button
          class="small-button stop not-on-board"
          type="button"
          data-hands="off"
          data-testid="show-hold"
          @click="hold(true)"
        >
          {{ t('menu.pauseAll') }}
        </button>
        <button
          v-if="!visitorsOnly"
          class="small-button not-on-board"
          type="button"
          data-hands="off"
          data-testid="show-next-visitor"
          @click="nextVisitor"
        >
          {{ t('menu.nextVisitor') }}
        </button>
        <button
          v-if="turn !== entry.id && !visitorsOnly"
          class="small-button not-on-board"
          type="button"
          data-hands="off"
          data-testid="show-next-game"
          @click="nextInShow"
        >
          {{ t('menu.nextGame') }}
        </button>
        <RouterLink
          v-if="!visitorsOnly"
          class="small-button not-on-board"
          data-hands="off"
          to="/exhibition"
          >{{ t('menu.exhibition') }}</RouterLink
        >
      </template>
      <RouterLink
        v-if="!visitorsOnly"
        class="small-button"
        :class="{ 'not-on-board': show.on }"
        to="/"
        data-testid="back-button"
        :data-hands="show.on ? 'off' : ends"
        >{{ t('menu.home') }}</RouterLink
      >
      <RouterLink
        v-if="!visitorsOnly"
        class="small-button not-on-board"
        data-hands="off"
        :to="inApp ? '/settings#camera' : setupRoute(entry.id, true)"
        data-testid="change-camera"
        >{{
          t(
            keyboard
              ? 'menu.changeControls'
              : inApp && !phoneLink
                ? 'menu.settings'
                : 'menu.changeCamera',
          )
        }}</RouterLink
      >
      <RouterLink
        v-if="studioSettings.on || visitorsOnly"
        class="small-button not-on-board"
        data-hands="off"
        :to="{ name: 'desk', query: { back: route.fullPath } }"
        data-testid="staff-link"
        >{{ t('menu.staff') }}</RouterLink
      >
      <button
        v-if="!notYet"
        class="small-button"
        type="button"
        data-testid="recentre"
        :data-hands="ends"
        @click="recentre"
      >
        {{ t('menu.again') }}
      </button>
      <button
        v-if="!notYet"
        class="small-button"
        type="button"
        data-testid="sound-button"
        :aria-pressed="!muted"
        @click="toggleSound"
      >
        {{ t(muted ? 'menu.soundOff' : 'menu.soundOn') }}
      </button>
      <button
        v-if="!keyboard && inRound"
        class="small-button player-button"
        type="button"
        data-testid="menu-find-player"
        @click="findPlayer"
      >
        {{ inWords(playerWords.findMe) }}
      </button>
      <button
        v-if="!keyboard && !show.on && !notYet"
        class="small-button player-button"
        type="button"
        data-testid="change-player"
        :data-asked="changeAsked"
        @click="changePlayer"
      >
        {{ inWords(changeLine) }}
      </button>
      <button
        v-if="!keyboard && !notYet"
        class="small-button not-on-board"
        type="button"
        data-hands="off"
        data-testid="tracking-test-button"
        :aria-pressed="trackingTestShown"
        @click="showTrackingTest(!trackingTestShown)"
      >
        {{ t(trackingTestShown ? 'menu.numbersOff' : 'menu.numbers') }}
      </button>
      <button
        v-if="canWarmUp"
        class="small-button player-button"
        type="button"
        data-testid="warm-up"
        :aria-pressed="warmUp !== null"
        @click="toggleWarmUp"
      >
        {{ inWords(warmUp ? warmUpButton.stop : warmUpButton.start) }}
      </button>
      <button
        v-if="voiceOn"
        class="small-button player-button"
        type="button"
        data-testid="menu-talk"
        @click="talkToMoti"
      >
        {{ inWords(assistantWords.talk) }}
      </button>
      <button
        v-if="board && !show.on && levels.length > 1"
        class="small-button"
        type="button"
        data-testid="menu-level"
        @click="nextLevel"
      >
        {{ w('howHard') }}: {{ levelName(playStyle.level) }}
      </button>
      <div v-if="board && otherGames.length" class="other-games" data-testid="board-games">
        <span>{{ inWords(handsWords.games) }}</span>
        <button
          v-for="g in otherGames"
          :key="g.id"
          type="button"
          :aria-label="g.title"
          :data-testid="`board-${g.id}`"
          :data-hands="ends"
          @click="openGame(g.id)"
        >
          <img v-if="g.coverSmall ?? g.cover" :src="g.coverSmall ?? g.cover" alt="" />
          <strong>{{ g.title }}</strong>
        </button>
      </div>
      <span v-if="recording" class="recording" data-testid="recording">Test is being recorded</span>
    </div>
    <DiagnosticsPanel
      v-if="!keyboard && trackingTestShown && state === 'running' && report && diag"
      :report="report"
      :diag="diag"
      :people="people"
    />
    <Teleport :to="previewTarget || 'body'" :disabled="!previewTarget">
      <CalibrationGuide
        v-if="!stopped && (guideOn || (previewTarget && round.phase === 'ready'))"
        :class="{ corner: !previewTarget, 'on-picture': setupPicture }"
        :plain="previewTarget !== null"
      />
    </Teleport>
    <p
      v-if="
        notice &&
        !controlsOpen &&
        shownHint === 'ok' &&
        !['countdown', 'playing'].includes(round.phase)
      "
      class="camera-notice"
      data-testid="camera-notice"
      role="status"
    >
      {{ notice }}
    </p>
    <p v-if="round.phase === 'playing'" class="round-time" data-testid="round-time">
      <span class="time-value">{{ secondsLeft }}</span>
      <small data-testid="score">{{ score }} {{ scoreName }}</small>
    </p>
    <p
      v-if="speakingNow?.text"
      class="subtitle"
      data-testid="subtitle"
      :lang="speakingNow.language"
      aria-live="off"
    >
      {{ speakingNow.text }}
    </p>
    <p v-if="message && round.phase === 'playing'" class="game-message" data-testid="message">
      {{ message }}
    </p>
    <RoundNews :game="entry.id" :finished="round.phase === 'finished'" />
    <section
      v-if="prompt && (!overlay || round.phase === 'countdown' || round.phase === 'paused')"
      class="round"
      :class="{ left: cardOnLeft && round.phase !== 'countdown' }"
      :data-phase="round.phase"
      data-testid="round"
      role="status"
    >
      <template v-if="round.phase === 'countdown'">
        <p class="round-count" data-testid="round-count">{{ round.count }}</p>
        <p v-if="handsOn && pauseSign" class="round-tip" data-testid="pause-tip">
          {{ inWords(handsWords.crossHint) }}
        </p>
      </template>
      <template v-else>
        <h1>{{ round.phase === 'ready' ? entry.title : prompt.title }}</h1>
        <p v-if="round.phase === 'ready'" class="round-how">{{ entry.description }}</p>
        <p v-if="round.phase === 'finished'" class="round-score" data-testid="round-score">
          {{ score }} {{ scoreName }}
        </p>
        <svg v-if="!keyboard" class="round-ring" viewBox="0 0 120 120" aria-hidden="true">
          <circle class="track" cx="60" cy="60" r="52" />
          <circle
            class="fill"
            cx="60"
            cy="60"
            r="52"
            pathLength="1"
            :stroke-dashoffset="1 - round.hold"
          />
          <!-- A figure with one arm up. -->
          <circle class="head" cx="60" cy="44" r="9" />
          <path class="pose" d="M60 58v22M60 80l-10 18M60 80l10 18M60 60l-15 14M60 60l16-12 3-22" />
        </svg>
        <p>{{ prompt.action }}</p>
        <button
          v-if="!keyboard && round.phase === 'paused'"
          class="small-button"
          type="button"
          data-testid="go-on"
          @click="goOn"
        >
          {{ t('menu.goOn') }}
        </button>
        <dl v-if="keyboard && round.phase !== 'finished'" class="key-help" data-testid="key-help">
          <div v-for="[keys, what] in KEY_HELP" :key="what">
            <dt>{{ keys }}</dt>
            <dd>{{ what }}</dd>
          </div>
        </dl>
      </template>
    </section>
    <ul v-if="panel.length && !overlay" class="body-moves" data-testid="moves">
      <li
        v-for="row in panel"
        :key="row.key"
        :data-row="row.key"
        :class="{ last: highlight === row.key }"
      >
        <progress
          v-if="compactHud && row.key === 'progress'"
          :value="Number(row.value)"
          max="100"
          :aria-label="row.label"
        ></progress>
        <span>{{ row.label }}</span>
        <strong :data-testid="`count-${row.key}`">{{ row.value }}</strong>
      </li>
    </ul>
    <Teleport :to="previewTarget || 'body'" :disabled="!previewTarget">
      <div
        ref="cameraSink"
        :class="{
          'embedded-preview': !!previewTarget,
          'setup-preview': setupPicture,
        }"
        class="camera-sink"
        aria-hidden="true"
      >
        <img v-if="appView" :src="appView.data" :class="{ mirror: appView.mirror }" alt="" />
      </div>
    </Teleport>
    <section v-if="phoneDown" class="rescan" data-testid="phone-down" role="status">
      <p v-if="serverDown" data-testid="server-down">{{ inWords(TROUBLE_WORDS.network) }}</p>
      <p v-else>{{ t('phone.lost') }}</p>
      <img
        v-if="reconnectQr"
        :src="reconnectQr"
        width="240"
        height="240"
        alt="QR code to reconnect the phone camera"
        data-testid="reconnect-qr"
      />
      <p class="rescan-note">{{ t('phone.rescan') }}</p>
    </section>
    <PhoneJoinAsk v-if="phoneAsks" @allow="phone.allowPhone" @refuse="phone.refusePhone" />
    <p
      v-if="state === 'loading' || state === 'starting'"
      class="banner"
      data-testid="status-allow"
      role="status"
    >
      {{
        t(
          keyboard
            ? 'start.loading'
            : source === 'phone'
              ? 'start.phone'
              : inApp
                ? 'start.camera'
                : 'start.allow',
        )
      }}
      <span v-if="!keyboard && !venue" class="safe-line" data-testid="safe-line">{{
        SAFE_START.map(inWords).join(' ')
      }}</span>
    </p>
    <PhoneCameraPanel
      v-if="state === 'error' && needPhone"
      :link="phoneLink"
      @retry="startCamera"
    />
    <p v-else-if="state === 'error'" class="banner error" data-testid="status-error" role="alert">
      {{ broken ? t(brokenText) : inLanguage(errorText) }}
      <template v-if="broken && show.on">{{ t('error.nextGame') }}</template>
      <button
        v-if="canRetry || broken"
        class="small-button"
        data-testid="retry-button"
        @click="broken ? buildAgain() : startCamera()"
      >
        {{ t('menu.retry') }}
      </button>
    </p>
    <p
      v-else-if="state === 'running' && stopped"
      class="banner middle"
      data-testid="camera-trouble"
      :data-trouble="trouble"
      role="alert"
    >
      {{ inWords(stopped) }}
      <button
        v-if="trouble === 'camera_stopped'"
        class="small-button"
        type="button"
        data-testid="retry-camera"
        @click="camera?.retryCamera()"
      >
        {{ t('menu.retry') }}
      </button>
    </p>
    <p
      v-else-if="hintText && !(overlay && round.phase === 'ready')"
      class="banner"
      data-testid="body-hint"
      :data-hint="shownHint"
      role="status"
    >
      {{ hintText }}
      <button
        v-if="missingPlayer"
        class="small-button player-button"
        type="button"
        data-testid="find-player"
        @click="findPlayer"
      >
        {{ inWords(playerWords.findMe) }}
      </button>
      <CameraHelpView />
    </p>
    <p
      v-else-if="
        state === 'running' && !keyboard && feetHidden && round.phase !== 'playing' && !overlay
      "
      class="banner"
      data-testid="feet-hint"
      role="status"
    >
      {{ t('hint.feet') }}
    </p>
    <StudioLayer
      v-if="venue"
      :studio="venue"
      :entry="entry"
      :phase="round.phase"
      :present="hint !== 'no_body'"
      :hint="state === 'running' ? hintText : ''"
      :keyboard="keyboard !== null"
      :walk-up="walkUp"
      :empty="showView.mode === 'attract' && (!walkUp || hint === 'no_body')"
    />
    <ExhibitionLayer
      v-if="show.on && (!venue || walkUp)"
      :view="showView"
      :phase="round.phase"
      :present="hint !== 'no_body'"
      :hint="state === 'running' ? hintText : ''"
      :held="held && !venue"
      :best="showBest"
      :place="showPlace"
      :score="show.lastScore.value"
      :score-name="scoreName"
      :keyboard="keyboard !== null"
      :hand-menu="entry.handMenu === true"
      @go-on="goOn"
      @next-visitor="nextVisitor"
    />
  </main>
</template>

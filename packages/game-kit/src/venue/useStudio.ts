/**
 * A game page in Commercial Studio Mode: connects the paid session (`studioPlay.ts`) to the desk,
 * the clock, Moti and the screens. The session itself outlives the page.
 */
import { computed, ref, shallowRef } from 'vue';
import type { BodyState, SessionPhase } from '@mp/motion-core';
import { exhibition } from '../exhibition/store';
import { useAppInfo } from '../game/registry';
import { lastRoundReport, onRoundReport, type RoundReport } from '../game/report';
import type { GameEntry } from '../game/types';
import { playStyle } from '../player/style';
import { resetPlayer } from '../player/store';
import { createMoti } from '../voice/moti';
import { speakingNow } from '../voice/speaking';
import { boardRows, boardsOf, noteBoard, type BoardOf, type BoardPlaces } from './boards';
import { comfort, leaveComfort, suitsWishes, takeComfort, type Comforts } from './comfort';
import { desk, type StationLive } from './controller';
import { HandPick } from './handPick';
import { momentsOf, noteMoment, type Moment } from './moments';
import { studioClock } from './playClock';
import { isBirthday, studioClips, studioLines, type StudioLine } from './studioLines';
import { StudioPlay, type StudioAction, type StudioStage } from './studioPlay';
import type { DeskCommand, WaitReason } from './types';

let shared: StudioPlay | null = null;
/** The paid session of this station, whatever page is open. */
const studioPlay = (): StudioPlay =>
  (shared ??= new StudioPlay(studioClock(), (event) => desk().note(event)));

/** A game whose score is no contest: nobody is first at painting. */
const counts = (game: GameEntry | undefined): boolean => game?.category !== 'relaxation';

/**
 * The list a round belongs to. A game made easier is another game: its scores stand on their own
 * list, beside the one of its level.
 */
export const listOf = (r: Pick<RoundReport, 'game' | 'mode' | 'level'>): BoardOf => {
  const { noJump, noSquat, seated, slower } = playStyle;
  const easier = noJump || noSquat || seated || slower;
  return { game: r.game, mode: r.mode, level: easier ? `${r.level}+comfort` : r.level };
};

/** What the page can do for a session. */
export interface StudioPage {
  readonly phase: () => SessionPhase;
  readonly muted: () => boolean;
  /** To this game's own page, with the same camera. */
  readonly open: (game: string) => void;
  /** Stops everything at once, or lets it go on. */
  readonly hold: (on: boolean) => void;
  /** Goes on after 3-2-1, without a raised hand. */
  readonly goOn: () => void;
  /** Builds the page again: the same game, as if just opened. */
  readonly rebuild: () => void;
}

/** What the page sees, a few times a second. */
export interface StudioSight {
  readonly body: Pick<BodyState, 'hint' | 'raised'>;
  /** In view, and surely the player. */
  readonly seen: boolean;
  readonly people: number;
  readonly noCamera: boolean;
  readonly menuOpen: boolean;
  readonly mayEnd: boolean;
  /** Another voice or a large instruction is already helping them. */
  readonly guided: boolean;
}

export interface StudioScreen {
  readonly stage: StudioStage;
  /** Stopped at the desk, on this screen, or by an emergency. */
  readonly stopped: 'no' | 'paused' | 'emergency';
  /** The pause was made on this screen, so it may be ended here. */
  readonly ownPause: boolean;
  readonly alias: string;
  readonly greeting: string;
  readonly budgetMs: number | null;
  /** Whole seconds; null without an end, or without a session. */
  readonly secondsLeft: number | null;
  readonly closing: boolean;
  readonly waiting: WaitReason | null;
  /** The desk can still give this session more time. */
  readonly canGoOn: boolean;
  /** The next in the queue; null while nobody waits. */
  readonly next: { readonly alias: string } | null;
  readonly moments: readonly Moment[];
  readonly card: number;
  readonly hold: number;
  /** Too many people stand around the player. */
  readonly crowded: boolean;
}

const TWO_MINUTES = 120;
/** Somebody beside the player for so long is a watcher who came too near. */
const CROWD_MS = 4000;
const CROWD_AGAIN_MS = 90_000;
/** A line that waits for another voice is dropped after this long. */
const LINE_WAITS_MS = 9000;
const LOST_LINE_MS = 5000;

export function useStudio(entry: GameEntry, page: StudioPage) {
  const { games } = useAppInfo();
  const station = desk();
  const play = studioPlay();
  const pick = new HandPick();
  const moti = createMoti<StudioLine>({
    lines: studioLines,
    clips: studioClips,
    muted: page.muted,
    // These stand on the screen already, larger.
    ownWords: (key) => ['safety', 'choose', 'thank_you'].includes(key),
  });

  /** The games of this studio that suit this visitor. */
  const offered = computed(() =>
    games.filter(
      (g) =>
        (!station.settings.games.length || station.settings.games.includes(g.id)) &&
        suitsWishes(g, comfort),
    ),
  );
  const cards = computed(() => offered.value);
  const emergency = computed(() => station.state.value.emergency);
  const ownPause = ref(false);
  const crowded = ref(false);
  const moments = shallowRef<readonly Moment[]>([]);
  const places = shallowRef<BoardPlaces>({ day: null, week: null });
  const beat = ref(0);
  let stopped = false;
  /** "Go on" was pressed here, and the desk has not written it down yet. */
  let goingOn = false;
  let alarm = false;
  let crowdMs = 0;
  let crowdSaid = -Infinity;
  let lostMs = 0;
  let lostSaid = false;
  let twoMinutes = false;
  let lastRound = false;
  let liveAt = -Infinity;
  let disposed = false;

  // ---- Moti: one line after another, and never over a game's own voice.
  let line: { readonly key: StudioLine; readonly must: boolean; until: number } | null = null;
  function say(key: StudioLine, must = false): void {
    line = { key, must, until: performance.now() + LINE_WAITS_MS };
    speak();
  }
  function speak(): void {
    if (!line || stopped) return;
    const late = performance.now() > line.until;
    if (speakingNow.value && !late) return;
    if (!late || line.must) moti.say(line.key, { level: line.must ? 'must' : 'call' });
    line = null;
  }

  // ---- The desk.
  function sync(): void {
    if (disposed) return;
    const { state } = station;
    const held = state.value.pausedBy.includes('operator');
    if (!held || state.value.emergency) goingOn = false;
    const now = state.value.emergency || (held && !goingOn);
    const wasEmergency = alarm;
    alarm = state.value.emergency;
    const before = play.stage;
    const change = play.sync({ session: station.session(), stopped: now });
    if (now !== stopped) {
      stopped = now;
      liveAt = -Infinity; // the dashboard shows it at once
      if (now) {
        line = null;
        moti.hush();
      }
      page.hold(now);
      // After an emergency a raised hand says that they are ready; after a pause nobody need ask.
      if (!now && !wasEmergency) page.goOn();
      if (!now) ownPause.value = false;
    }
    switch (change) {
      case 'begins':
      case 'goes_on':
        if (change === 'begins') resetPlayer('next_visitor'); // whoever tried the game before
        takeComfort(play.current!.id);
        moments.value = momentsOf(play.current!.id);
        places.value = { day: null, week: null };
        twoMinutes = lastRound = false;
        if (change === 'begins') greet();
        break;
      case 'more_time':
        takeComfort(play.current!.id);
        moments.value = momentsOf(play.current!.id);
        twoMinutes = (play.remainingMs ?? Infinity) <= TWO_MINUTES * 1000;
        lastRound = false;
        say('more_time');
        break;
      case 'over':
        over();
        break;
      case 'none':
    }
    if (before !== play.stage) stageChanged(before);
    beat.value++;
  }
  function greet(): void {
    const { greeting } = play.current!;
    moti.say(greeting ? (isBirthday(greeting) ? 'birthday' : 'event') : 'welcome', {
      level: 'must',
    });
    say('safety', true);
  }
  /** Nothing of this visitor is left for the next one. */
  function over(): void {
    leaveComfort();
    resetPlayer('session_end');
    line = null;
  }
  function stageChanged(before: StudioStage): void {
    if (play.stage === 'choose') {
      pick.restart(
        Math.max(
          0,
          cards.value.findIndex((g) => g.id === entry.id),
        ),
      );
      say('choose');
    } else if (play.stage === 'done') say('thank_you', true);
    // Nothing to choose: straight into the one game there is.
    const only = cards.value.length === 1 ? cards.value[0]! : null;
    if (play.stage === 'play' && before === 'welcome' && only && only.id !== entry.id)
      page.open(only.id);
    beat.value++;
  }
  function obey(command: DeskCommand): void {
    switch (command.do) {
      case 'change_game':
        play.chosen();
        if (command.game !== entry.id) page.open(command.game);
        break;
      case 'change_player':
        resetPlayer('change_player');
        if (play.current) takeComfort(play.current.id);
        places.value = { day: null, week: null };
        say('next_player');
        break;
      case 'reset_station':
        line = null;
        moti.hush();
        resetPlayer('next_visitor');
        if (play.current) takeComfort(play.current.id);
        page.rebuild();
        break;
      default:
    }
    beat.value++;
  }
  const stopDesk = station.onChange((what, command) => {
    if (what === 'command' && command) obey(command);
    sync();
  });

  // ---- Rounds: told to the desk, and to the boards when they count.
  const stopReports = onRoundReport((report) => {
    const session = play.current;
    places.value = { day: null, week: null };
    const contest = counts(games.find((g) => g.id === report.game));
    station.note({
      kind: 'round_played',
      sessionId: session?.id ?? null,
      game: report.game,
      mode: report.mode,
      level: report.level,
      score: report.score,
      seconds: Math.round(report.seconds),
      ended: report.ended,
      alias: session?.alias ?? '',
    });
    if (!session) return;
    // A demonstration at the desk is played for fun: it takes nobody's place.
    if (!session.demo && contest)
      places.value = noteBoard({ ...report, ...listOf(report) }, session.alias, Date.now());
    moments.value = noteMoment(
      session.id,
      contest ? report : { ...report, score: 0 },
      places.value,
    );
  });

  /** A few times a second. Answers what the page must do. */
  function update(sight: StudioSight, dtMs: number): StudioAction {
    const before = play.stage;
    const phase = page.phase();
    const action = play.update({ phase, ...sight }, dtMs, cards.value.length > 1);
    if (play.stage === 'choose' && before === 'choose' && !stopped) {
      const hand = sight.body.hint === 'no_body' ? null : sight.body.raised !== null;
      const taken = pick.update({ cards: cards.value.length, hand }, dtMs);
      const game = taken === null ? undefined : cards.value[taken];
      if (game) choose(game.id);
    }
    if (action === 'next_visitor') {
      over();
      say('next_player');
    }
    watchTime();
    watchPeople(sight, dtMs);
    watchPlayer(sight, dtMs);
    speak();
    if (before !== play.stage) stageChanged(before);
    beat.value++;
    return action;
  }
  function watchTime(): void {
    const left = play.remainingMs;
    if (play.stage !== 'play' || left === null) return;
    const playing = page.phase() === 'playing';
    const { budgetMs } = play.current!;
    if (play.closing) {
      if (!lastRound && playing) say('last_round', true);
      lastRound = twoMinutes = true;
    } else if (!twoMinutes && left <= TWO_MINUTES * 1000) {
      twoMinutes = true;
      // A session of three minutes has hardly begun then.
      if ((budgetMs ?? 0) >= 4 * 60_000) say('two_minutes', true);
    }
  }
  function watchPeople(sight: StudioSight, dtMs: number): void {
    crowdMs = sight.people > 1 && page.phase() === 'playing' ? crowdMs + dtMs : 0;
    crowded.value = crowdMs >= CROWD_MS;
    const now = performance.now();
    if (!crowded.value || now - crowdSaid < CROWD_AGAIN_MS) return;
    crowdSaid = now;
    say('stand_back', true);
  }
  function watchPlayer(sight: StudioSight, dtMs: number): void {
    const lost = play.stage === 'play' && page.phase() === 'paused' && !sight.menuOpen && !stopped;
    if (lost && !sight.noCamera) {
      lostMs += dtMs;
      if (lostMs >= LOST_LINE_MS && !lostSaid) {
        lostSaid = true;
        if (!sight.guided) say('lost');
      }
      return;
    }
    if (lostSaid && page.phase() === 'playing') say('found');
    if (page.phase() !== 'countdown') lostSaid = false;
    lostMs = 0;
  }

  // ---- What the players, and whoever holds the remote, can do.
  function choose(game: string): void {
    play.chosen();
    beat.value++;
    if (game !== entry.id) page.open(game);
    else if (calmNow !== playStyle.calmEffects) page.rebuild(); // the picture is built for one of them
  }
  const calmNow = playStyle.calmEffects;
  function pause(): void {
    const { current } = play;
    if (stopped) return;
    ownPause.value = true;
    liveAt = -Infinity;
    if (current) station.note({ kind: 'session_paused', sessionId: current.id, why: 'operator' });
    page.hold(true);
    beat.value++;
  }
  function resume(): void {
    const { current } = play;
    if (!ownPause.value || emergency.value) return;
    ownPause.value = false;
    if (current) station.note({ kind: 'session_resumed', sessionId: current.id, why: 'operator' });
    goingOn = current !== null;
    stopped = false;
    play.sync({ session: station.session(), stopped: false });
    page.goOn();
    beat.value++;
  }

  const view = computed<StudioScreen>(() => {
    void beat.value;
    const { current } = play;
    const left = play.remainingMs;
    const next = station.state.value.queue[0];
    return {
      stage: play.stage,
      stopped: emergency.value ? 'emergency' : stopped || ownPause.value ? 'paused' : 'no',
      ownPause: ownPause.value,
      alias: current?.alias ?? '',
      greeting: current?.greeting ?? '',
      budgetMs: current?.budgetMs ?? null,
      secondsLeft: left === null ? null : Math.ceil(left / 1000),
      closing: play.closing,
      waiting: play.waiting,
      canGoOn: play.canGoOn,
      next: station.settings.queueOn && next ? { alias: next.alias } : null,
      moments: moments.value,
      card: pick.index,
      hold: pick.hold,
      crowded: crowded.value,
    };
  });
  /** The list the strip and the slides show: the one of the last round, else the one played last. */
  function board(): BoardOf | null {
    if (!station.settings.leaderboardOn || !counts(entry)) return null;
    const last = lastRoundReport();
    if (last?.game === entry.id && play.current && places.value.day !== null) return listOf(last);
    const now = Date.now();
    return boardsOf(entry.id, 'day', now)[0] ?? boardsOf(entry.id, 'week', now)[0] ?? null;
  }

  void station.ready.then(sync);

  return {
    view,
    cards,
    places,
    board,
    rows: (of: BoardOf, span: 'day' | 'week') => boardRows(of, span, Date.now()),
    update,
    played: (dtMs: number, playing: boolean): void => play.played(dtMs, playing),
    /** A session is here, or its thank-you: the walk-up show rests. */
    get busy(): boolean {
      return play.stage !== 'idle';
    },
    /** Nobody can begin a round now. */
    startClosed(phase: SessionPhase): boolean {
      if (stopped || ownPause.value || emergency.value) return true;
      if (play.stage === 'idle') return !exhibition.freePlay && !play.current;
      if (play.stage !== 'play') return true;
      return play.closing && (phase === 'ready' || phase === 'finished');
    },
    choose,
    /** "Another game" in the menu or under a result. */
    otherGame(): void {
      const before = play.stage;
      play.choose();
      if (before !== play.stage) stageChanged(before);
    },
    move: (index: number): void => {
      pick.move(index);
      beat.value++;
    },
    /** They have read the welcome. */
    begin(): void {
      if (play.stage !== 'welcome') return;
      play.welcomed(cards.value.length > 1);
      stageChanged('welcome');
    },
    pause,
    resume,
    emergency: (): void => void station.run({ do: 'emergency' }, null),
    /** The desk's dashboard, about once a second. */
    live(now: Omit<StationLive, 'sessionId' | 'playedMs' | 'waiting'>): void {
      const t = performance.now();
      if (t - liveAt < 1000) return;
      liveAt = t;
      const { current, waiting } = play;
      station.live({
        ...now,
        sessionId: current?.id ?? null,
        playedMs: play.billed(),
        waiting: waiting ? [waiting] : [],
      });
    },
    /** The page goes away, after its round was told to be over. */
    dispose(): void {
      disposed = true;
      play.leave();
      station.live(null);
      stopDesk();
      stopReports();
      moti.dispose();
    },
  };
}
export type StudioShow = ReturnType<typeof useStudio>;
export type { Comforts };

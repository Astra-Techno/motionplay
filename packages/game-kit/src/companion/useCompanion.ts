/**
 * Moti as a host in every game, without the games knowing: he fills silences and never talks over
 * anybody. One line in GamePage. A studio has its own lines and its own announcer (venue/).
 */
import { onBeforeUnmount } from 'vue';
import { exhibition } from '../exhibition/store';
import { onRoundReport } from '../game/report';
import type { GameEntry } from '../game/types';
import { counted, oneOf } from '../progress/book';
import { goalsHere, roundNews } from '../progress/live';
import { bookOf } from '../progress/store';
import { isBirthday } from '../venue/studioLines';
import { asFiller, fillsSilence, lastWordAt } from '../voice/hush';
import { createMoti } from '../voice/moti';
import { companionClips, companionLines, type CompanionLine } from './lines';
import { MANNERS, MomentChooser } from './moments';
import { RoundMoments, type Seen } from './rounds';

const LOOK_MS = 400;

/** The same cards for the whole page, so that the next game does not begin with the same line. */
export const chooser = new MomentChooser(Math.random);

export function createCompanion(muted: () => boolean, ownWords = false) {
  const moti = createMoti<CompanionLine>({
    lines: companionLines,
    clips: companionClips,
    muted,
    ownWords: () => ownWords,
  });
  const stop = fillsSilence(() => moti.hush());
  return {
    /** True when it is heard or shown. */
    say: (line: CompanionLine, level: 'praise' | 'call' | 'must'): boolean =>
      asFiller(() => moti.say(line, { level })),
    hush: () => moti.hush(),
    dispose(): void {
      stop();
      moti.dispose();
    },
  };
}

export function useCompanion(o: {
  readonly entry: GameEntry;
  /** What the page sees now; null while nobody should speak (menu open, held, loading). */
  readonly seen: () => Seen | null;
  readonly muted: () => boolean;
  /** A studio session or its show runs here. */
  readonly studio: boolean;
}): void {
  if (o.studio) return;
  const { id, category = 'gaming' } = o.entry;
  const book = bookOf();
  const newRounds = (): RoundMoments =>
    new RoundMoments({
      quietRounds: category === 'learning' || category === 'relaxation',
      firstTime:
        goalsHere() && counted(book, id, 'n.rounds') + counted(book, id, 'n.practice') === 0,
      birthday: exhibition.on && isBirthday(exhibition.eventName),
    });
  let rounds = newRounds();
  const companion = createCompanion(o.muted);
  const stopReports = onRoundReport((r) => {
    if (r.game !== id) return;
    // The goals hear of it in the same moment; what they made of it is there a tick later.
    queueMicrotask(() => {
      const news = roundNews.value?.game === id ? oneOf(roundNews.value.news) : null;
      rounds.ended(r.ended, news, performance.now());
    });
  });
  let thanked = false;
  const timer = setInterval(() => {
    const seen = document.hidden ? null : o.seen();
    if (!seen) return;
    // After the thank-you somebody else comes: all of it is new to them.
    if (thanked && !seen.goodbye) {
      chooser.clear();
      rounds = newRounds();
    }
    thanked = seen.goodbye;
    const now = performance.now();
    const due = rounds.see(seen, now);
    if (!due) return;
    const verdict = chooser.judge(due.moment, due.since, now, lastWordAt());
    if (verdict === 'wait') return;
    if (verdict === 'say') companion.say(chooser.take(due.moment, now), MANNERS[due.moment].level);
    rounds.said(due.moment);
  }, LOOK_MS);
  onBeforeUnmount(() => {
    clearInterval(timer);
    stopReports();
    companion.dispose();
  });
}

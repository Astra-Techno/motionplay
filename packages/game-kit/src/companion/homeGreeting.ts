/** Moti at the menu: a word after the start, and one when somebody comes back from a game. */
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { exhibition } from '../exhibition/store';
import { lastRoundReport, type RoundReport } from '../game/report';
import { readMuted } from '../game/sounds';
import { chatter } from '../voice/chatter';
import { shownText } from '../voice/lines';
import { lastWordAt } from '../voice/hush';
import { voiceSettings } from '../voice/settings';
import { companionLines } from './lines';
import { MANNERS, type CompanionMoment } from './moments';
import { chooser, createCompanion } from './useCompanion';

/** After the page has come to rest. */
const AFTER_MS = 900;
let greeted = false;
let lastSeen: RoundReport | null = null;

/** The words to show, '' when he says nothing. In a hall the menu is the staff's: he is quiet. */
export function useHomeGreeting() {
  const words = ref('');
  const companion = createCompanion(readMuted, true);
  let timer: ReturnType<typeof setTimeout> | null = null;
  onMounted(() => {
    const report = lastRoundReport();
    const moment: CompanionMoment | null = !greeted
      ? 'welcome'
      : report && report !== lastSeen
        ? 'back'
        : null;
    greeted = true;
    lastSeen = report;
    if (!moment || exhibition.on) return;
    timer = setTimeout(() => {
      const now = performance.now();
      const { level } = MANNERS[moment];
      if (!chatter().levels.includes(level)) return;
      if (chooser.judge(moment, now, now, lastWordAt()) === 'drop') return;
      const line = chooser.take(moment, now);
      companion.say(line, level);
      if (!voiceSettings.subtitles) return;
      words.value = shownText(companionLines[line], voiceSettings.language);
      timer = setTimeout(() => (words.value = ''), 4_000 + words.value.length * 60);
    }, AFTER_MS);
  });
  onBeforeUnmount(() => {
    if (timer) clearTimeout(timer);
    companion.dispose();
  });
  return words;
}

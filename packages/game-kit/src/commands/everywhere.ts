/** What every page of the app can do. A page that knows better answers first. */
import type { Router } from 'vue-router';
import { exhibition } from '../exhibition/store';
import type { GameEntry } from '../game/types';
import { changeLoudness } from '../game/loudness';
import { readMuted, saveMuted } from '../game/sounds';
import { gameRoute, setupRoute, sourceHere } from '../input/cameraSource';
import { isNativeApp } from '../input/nativeApp';
import { changeStyle, playStyle, type PlayLevel } from '../player/style';
import { remote } from '../store/remote';
import { studio } from '../venue/store';
import { switchVoice } from '../assistant/settings';
import { language } from '../i18n';
import { commands } from '.';
import type { Handled } from './engine';

const STEPS: readonly PlayLevel[] = ['easy', 'normal', 'advanced'];
const levelWords: Record<PlayLevel, { en: string; ta: string }> = {
  easy: { en: 'Easy, from the next round.', ta: 'அடுத்த சுற்றிலிருந்து எளிது.' },
  normal: { en: 'Normal, from the next round.', ta: 'அடுத்த சுற்றிலிருந்து சாதாரணம்.' },
  advanced: { en: 'Harder, from the next round.', ta: 'அடுத்த சுற்றிலிருந்து கடினம்.' },
  adaptive: { en: 'It follows how you play.', ta: 'உங்கள் ஆட்டத்துக்கு ஏற்ப மாறும்.' },
};
/** One step up or down; whoever lets the game decide, or has not chosen, stands in the middle. */
export function stepLevel(now: PlayLevel | null, by: 1 | -1): PlayLevel | null {
  const at = now === null || now === 'adaptive' ? 1 : STEPS.indexOf(now);
  return STEPS[at + by] ?? null;
}

export function commandsEverywhere(router: Router, games: readonly GameEntry[]): () => void {
  const hall = (): boolean => exhibition.on || studio.on;
  const here = (): GameEntry | undefined => {
    const { name, params } = router.currentRoute.value;
    return name === 'game' ? games.find((g) => g.id === params['id']) : undefined;
  };
  const go = (path: string): boolean => {
    if (hall() || router.currentRoute.value.path === path) return false;
    void router.push(path);
    return true;
  };
  function open(game: GameEntry | undefined): boolean {
    if (!game || hall()) return false;
    const now = here();
    if (now?.id === game.id) return false;
    // The camera that runs now goes on with the next game.
    const source = now && sourceHere(router.currentRoute.value.query['source']);
    void router.push(source ? gameRoute(game.id, source) : setupRoute(game.id));
    return true;
  }
  const beside = (by: 1 | -1) => (): boolean => {
    const at = games.findIndex((g) => g.id === here()?.id);
    return at >= 0 && open(games[(at + by + games.length) % games.length]);
  };
  function level(to: PlayLevel | null | undefined): Handled {
    const game = here();
    if (!to || hall() || (game && !game.levels?.includes(to))) return false;
    changeStyle({ level: to });
    return levelWords[to];
  }
  return commands.register({
    GO_HOME: () => go('/'),
    SHOW_GAMES: () => go('/'),
    GO_BACK() {
      if (router.currentRoute.value.path === '/' || hall()) return false;
      if (router.currentRoute.value.name === 'game') return go('/');
      // Opened by itself, without a page before it: then home.
      if (window.history.state?.back) router.back();
      else void router.push('/');
    },
    OPEN_GAME: ({ game }) => open(games.find((g) => g.id === game)),
    NEXT_GAME: beside(1),
    PREVIOUS_GAME: beside(-1),
    // Moti says what can be said.
    SHOW_HELP: () => undefined,
    OPEN_SETTINGS: () => go('/settings'),
    OPEN_FEEDBACK: () => remote.feedback && go('/feedback'),
    OPEN_CAMERA_SETUP() {
      const game = here() ?? games[0];
      if (hall() || !game) return false;
      void router.push(isNativeApp() ? '/settings#camera' : setupRoute(game.id, true));
    },
    INCREASE_DIFFICULTY: () => level(stepLevel(playStyle.level, 1)),
    DECREASE_DIFFICULTY: () => level(stepLevel(playStyle.level, -1)),
    SET_DIFFICULTY: (c) => level(c.level),
    INCREASE_VOLUME: () => changeLoudness(1),
    DECREASE_VOLUME: () => changeLoudness(-1),
    MUTE_AUDIO: () => saveMuted(true),
    DISABLE_VOICE: () => switchVoice(false, language.value),
    UNMUTE_AUDIO: () => !!readMuted() && saveMuted(false),
  });
}

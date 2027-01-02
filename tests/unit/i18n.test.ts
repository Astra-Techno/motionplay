/** What players read: both languages whole, one setting, and what was chosen before it existed. */
import { afterEach, describe, expect, it } from 'vitest';
import { describeHint, describePhase } from '../../packages/game-kit/src/body/moves';
import { chooseLanguage, inLanguage, language, t } from '../../packages/game-kit/src/i18n';
import { en, type TextKey } from '../../packages/game-kit/src/i18n/en';
import { chosenBefore } from '../../packages/game-kit/src/i18n/language';
import { ta } from '../../packages/game-kit/src/i18n/ta';
import { describeProblem } from '../../packages/game-kit/src/input/cameraHealth';
import { voiceSettings } from '../../packages/game-kit/src/voice/settings';

const keys = Object.keys(en) as TextKey[];
const holes = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();
const store = (data: Record<string, unknown>) => ({
  getItem: (k: string) => (k in data ? JSON.stringify(data[k]) : null),
  setItem: () => undefined,
});

describe("the kit's words", () => {
  // First: nothing has been chosen yet.
  it('are English until somebody chooses, while Moti speaks Tamil as before', () => {
    expect(language.value).toBe('en');
    expect(voiceSettings.language).toBe('ta');
  });

  afterEach(() => chooseLanguage('en'));

  it('are there in Tamil letters for every English text, with the same gaps to fill', () => {
    expect(Object.keys(ta).sort()).toEqual([...keys].sort());
    for (const key of keys) {
      expect(ta[key], key).toMatch(/[\u0b80-\u0bff]/);
      expect(holes(ta[key]), key).toEqual(holes(en[key]));
    }
  });

  it('follow one choice, and so does Moti', () => {
    chooseLanguage('ta');
    expect(describeHint('step_back')).toBe(ta['hint.step_back']);
    expect(describePhase('paused')!.title).toBe(ta['round.paused']);
    expect(voiceSettings.language).toBe('ta');
    expect(t('show.comeBack', { seconds: 7 })).toContain('7');
    chooseLanguage('en');
    expect(voiceSettings.language).toBe('en');
    expect(describePhase('ready', true)!.action).toBe('Press Enter to start');
  });

  it("translate the camera's own advice, and leave unknown words alone", () => {
    chooseLanguage('ta');
    for (const problem of ['paused', 'hot', 'dark', 'weak_wifi', 'slow_device'] as const)
      for (const phone of [true, false])
        expect(inLanguage(describeProblem(problem, phone)), problem).toMatch(/[\u0b80-\u0bff]/);
    expect(inLanguage('Something new')).toBe('Something new');
  });
});

describe('what was chosen before there was one setting', () => {
  const voice = 'motionplay.voice.v1';
  const brain = 'brainjump.settings.v1';
  const volley = 'wallvolley.settings.v1';
  it('is kept where it is clear', () => {
    expect(chosenBefore(store({}))).toBeNull();
    expect(chosenBefore(store({ [voice]: { language: 'en' } }))).toBe('en');
    expect(chosenBefore(store({ [volley]: { voice: 'ta' } }))).toBe('ta');
    expect(chosenBefore(store({ [brain]: { language: 'en' } }))).toBe('en');
  });
  it('tells nothing where it is only what a game started with, or where two disagree', () => {
    expect(chosenBefore(store({ [voice]: { language: 'ta', volume: 0.5 } }))).toBeNull();
    expect(
      chosenBefore(store({ [volley]: { voice: 'en' }, [brain]: { language: 'ta' } })),
    ).toBeNull();
    expect(
      chosenBefore(store({ [volley]: { voice: 'ta' }, [brain]: { language: 'en' } })),
    ).toBeNull();
    expect(chosenBefore(store({ [voice]: 3 }))).toBeNull();
  });
});

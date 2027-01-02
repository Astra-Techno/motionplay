// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultStyle } from '../../packages/game-kit/src/player/style';

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});
const load = async () => ({
  ...(await import('../../apps/web/src/games/paint-your-world/state')),
  ...(await import('../../packages/game-kit/src/i18n')),
});
const reach = { halfWidth: 0.9, top: -1, bottom: 0.4, lean: 0 };

describe('Paint Your World and its players', () => {
  it('has the language of the device, in both directions', async () => {
    const { settings, chooseLanguage, language } = await load();
    expect(settings.language).toBe('en');
    chooseLanguage('ta');
    expect(settings.language).toBe('ta');
    settings.language = 'en';
    expect(language.value).toBe('en');
  });
  it('takes over a language that was chosen here before there was one for all', async () => {
    localStorage.setItem('paintworld.settings.v1', JSON.stringify({ language: 'ta' }));
    const { settings, language } = await load();
    expect([settings.language, language.value]).toEqual(['ta', 'ta']);
  });
  it('forgets the arms, the hand and the chair of the last painter, and not how the studio is set up', async () => {
    const { settings, forgetPainter, anotherPainter } = await load();
    Object.assign(settings, { reach, hand: 'left', seated: true, music: 0.2, contrast: true });
    forgetPainter({ ...defaultStyle, calmEffects: true });
    expect(settings).toMatchObject({ reach: null, hand: 'right', seated: false });
    expect(settings).toMatchObject({ music: 0.2, contrast: true, calmMotion: true });
    // Somebody else was chosen in the menu: the calm picture was a wish of the last one.
    anotherPainter({ ...defaultStyle });
    expect(settings).toMatchObject({ calmMotion: false, music: 0.2 });
    settings.reach = reach;
    (await import('../../apps/web/src/games/paint-your-world/players')).default.forget();
    expect(settings.reach).toBeNull();
  });
});

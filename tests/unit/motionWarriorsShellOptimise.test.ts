/**
 * Motion Warriors shell optimisations: lazy chunks, synthesised music,
 * pooled/allocation-free hot paths and seeded-only randomness in
 * game.ts / audio.ts / ui.ts / WarriorHUD.vue.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { watch } from 'vue';
import {
  WARRIOR_MUSIC_NAMES,
  WARRIOR_SFX_NAMES,
  warriorSfxSamples,
  warriorSfxBytes,
  warriorSong,
} from '../../apps/web/src/games/motion-warriors/audio';
import {
  difficultyNames,
  gestureNames,
  isMenuScreen,
  modeNames,
  resetUi,
  setUi,
  strings,
  ui,
} from '../../apps/web/src/games/motion-warriors/ui';

const shellFile = (name: string): string =>
  readFileSync(
    new URL(`../../apps/web/src/games/motion-warriors/${name}`, import.meta.url),
    'utf8',
  );

describe('synthesised audio: every sound, no files', () => {
  it('keeps the ten SFX and adds four music instruments, all deterministic', () => {
    expect(WARRIOR_SFX_NAMES).toHaveLength(10);
    expect(WARRIOR_MUSIC_NAMES).toEqual(['music-kick', 'music-hat', 'music-bass', 'music-pluck']);
    for (const name of [...WARRIOR_SFX_NAMES, ...WARRIOR_MUSIC_NAMES]) {
      const a = warriorSfxSamples(name, 22050);
      const b = warriorSfxSamples(name, 22050);
      expect(a).toEqual(b);
      let peak = 0;
      for (const v of a) peak = Math.max(peak, Math.abs(v));
      expect(peak, name).toBeGreaterThan(0.05);
      expect(peak, name).toBeLessThanOrEqual(0.905);
    }
  });

  it('synthesises at half rate for low tiers and caches URLs per rate', () => {
    expect(warriorSfxSamples('bell', 22050).length).toBeLessThan(
      warriorSfxSamples('bell', 44100).length * 0.51,
    );
    const sounds = warriorSfxBytes(22050);
    expect(Object.keys(sounds)).toHaveLength(14);
    for (const wav of Object.values(sounds)) expect(wav).toBeInstanceOf(Uint8Array);
    // Same object back: no re-synthesis, and plain bytes, which need no address.
    expect(warriorSfxBytes(22050)).toBe(sounds);
    expect(warriorSfxBytes(44100)).not.toBe(sounds);
  });
});

describe('synthesised music loops per arena', () => {
  it('temple grooves slower than cyber city, parts join with energy', () => {
    const temple = warriorSong('temple', 0.7);
    const cyber = warriorSong('cyber-city', 0.7);
    expect(temple.bpm).toBeLessThan(cyber.bpm);
    for (const song of [temple, cyber]) {
      expect(song.parts.map((p) => p.sound)).toEqual([
        'music-kick',
        'music-hat',
        'music-bass',
        'music-pluck',
      ]);
      // Kick always plays; later parts are energy-gated, in order.
      expect(song.parts[0]!.from ?? 0).toBe(0);
      const gates = song.parts.map((p) => p.from ?? 0);
      expect(gates).toEqual([...gates].sort((x, y) => x - y));
      for (const part of song.parts) {
        expect(part.notes.length).toBeGreaterThan(0);
        for (const note of part.notes) {
          expect(note.step).toBeGreaterThanOrEqual(0);
          expect(note.step).toBeLessThan(song.steps);
          expect(note.volume ?? 0).toBeGreaterThan(0);
          expect(note.volume ?? 0).toBeLessThanOrEqual(0.7);
          if (note.rate !== undefined) expect(note.rate).toBeGreaterThan(0);
        }
      }
    }
  });

  it('scales note volume, quantises to slider steps and caches by identity', () => {
    const quiet = warriorSong('temple', 0.25);
    const loud = warriorSong('temple', 0.5);
    expect(loud.parts[0]!.notes[0]!.volume).toBeCloseTo(
      (quiet.parts[0]!.notes[0]!.volume ?? 0) * 2,
    );
    // 0.71 and 0.72 land on the same 5% slider step: same cached song.
    expect(warriorSong('cyber-city', 0.71)).toBe(warriorSong('cyber-city', 0.72));
    expect(warriorSong('temple', 0)).toBe(warriorSong('temple', 0.01));
  });
});

describe('ui state: allocation-free cue/combo/subtitle writes', () => {
  it('setUi skips unchanged fields so repeats never re-trigger the HUD', () => {
    resetUi();
    let cueChanges = 0;
    const stop = watch(
      () => ui.cue,
      () => {
        cueChanges += 1;
      },
      { flush: 'sync' },
    );
    setUi({ cue: 'BLOCK!' });
    setUi({ cue: 'BLOCK!' });
    setUi({ cue: 'BLOCK!', combo: 3 });
    setUi({ combo: 3 });
    stop();
    expect(cueChanges).toBe(1);
    expect(ui.combo).toBe(3);
    resetUi();
  });

  it('menu screens keep TV-remote rows; fight/training do not', () => {
    for (const s of [
      'attract',
      'home',
      'select',
      'tutorial',
      'pause',
      'results',
      'settings',
    ] as const)
      expect(isMenuScreen(s), s).toBe(true);
    expect(isMenuScreen('fight')).toBe(false);
    expect(isMenuScreen('training')).toBe(false);
  });

  it('every HUD string survives in English and Tamil', () => {
    for (const [key, value] of Object.entries(strings)) {
      expect(value.en.length, key).toBeGreaterThan(0);
      expect(value.ta.length, key).toBeGreaterThan(0);
    }
    for (const table of [modeNames, difficultyNames, gestureNames]) {
      for (const value of Object.values(table)) {
        expect(value.en.length).toBeGreaterThan(0);
        expect(value.ta.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('shell source guards', () => {
  it('no Math.random anywhere in the shell (seeded kit randomness only)', () => {
    for (const name of ['game.ts', 'audio.ts', 'ui.ts', 'WarriorHUD.vue']) {
      expect(shellFile(name), name).not.toMatch(/Math\.random\s*\(/);
    }
  });

  it('heavy modules and the HUD are lazy chunks, not static imports', () => {
    const game = shellFile('game.ts');
    for (const mod of ['./arena', './fighters', './effects', './audio', './WarriorHUD.vue']) {
      expect(game, mod).toContain(`import('${mod}')`);
      expect(game, mod).not.toMatch(
        new RegExp(`^import (?!type ).* from '${mod.replace('.', '\\.')}'`, 'm'),
      );
    }
    expect(game).toContain('defineAsyncComponent');
  });

  it('hot paths stay pooled: no per-frame event slice or frame allocation', () => {
    const game = shellFile('game.ts');
    expect(game).not.toContain('events.slice');
    expect(game).toContain('frameBuffers');
    expect(game).toContain('HUD_SYNC_MS');
  });
});

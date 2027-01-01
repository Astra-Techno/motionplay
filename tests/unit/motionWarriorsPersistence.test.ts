import { describe, expect, it } from 'vitest';
import {
  LEADERBOARD_SIZE,
  SAVE_KEY,
  defaultSave,
  loadSave,
  parseSave,
  recordMatch,
  recordVenueSession,
  resetSave,
  serializeSave,
  storeSave,
  updateSettings,
  type RecordedMatch,
} from '../../apps/web/src/games/motion-warriors/persistence';
import { RANKS } from '../../apps/web/src/games/motion-warriors/career';
import {
  WARRIOR_SFX_NAMES,
  warriorSfxSamples,
  warriorWavBytes,
} from '../../apps/web/src/games/motion-warriors/audio';
import {
  MOTI_KINDS,
  STRING_KEYS,
  motiLine,
  motiLineKey,
  motiVariantCount,
  t,
  warriorVoiceLines,
} from '../../apps/web/src/games/motion-warriors/i18n';

const match = (patch: Partial<RecordedMatch> = {}): RecordedMatch => ({
  won: true,
  accuracy: 0.6,
  perfectDodges: 2,
  bestCombo: 4,
  difficulty: 'normal',
  punchesThrown: 20,
  punchesLanded: 12,
  attacksFaced: 10,
  attacksDefended: 7,
  date: '2027-01-01T10:00:00.000Z',
  ...patch,
});

describe('Motion Warriors save round-trip', () => {
  it('defaults are a fresh rookie with the starting unlocks', () => {
    const save = defaultSave();
    expect(save.version).toBe(2);
    expect(save.career.xp).toBe(0);
    expect(save.career.rankIndex).toBe(0);
    expect(save.career.unlockedFighters).toEqual(['agni', 'cyber']);
    expect(save.career.unlockedArenas).toEqual(['temple']);
    expect(save.venue).toEqual({ sessions: 0, leaderboard: [] });
  });

  it('survives serialise -> parse unchanged', () => {
    let save = defaultSave();
    save = updateSettings(save, { language: 'ta', seated: true, musicVolume: 0.3 });
    save = recordMatch(save, match({ venue: true }));
    save = recordMatch(save, match({ won: false, score: 450 }));
    expect(parseSave(serializeSave(save))).toEqual(save);
  });

  it('reset returns defaults', () => {
    const played = recordMatch(defaultSave(), match());
    expect(played.career.xp).toBeGreaterThan(0);
    expect(resetSave()).toEqual(defaultSave());
  });
});

describe('Motion Warriors save corruption tolerance', () => {
  it('falls back to defaults for missing or unparseable input', () => {
    for (const bad of [null, undefined, '', '   ', 'not json', '{', '42', '"hi"', '[]'])
      expect(parseSave(bad)).toEqual(defaultSave());
  });

  it('keeps good fields and repairs bad ones, field by field', () => {
    const save = parseSave(
      JSON.stringify({
        version: 2,
        settings: { language: 'ta', difficulty: 'impossible', musicVolume: 7, seated: 'yes' },
        career: { xp: -20, wins: 3.9, losses: 'many' },
        stats: { matches: 4, punchesThrown: 10, punchesLanded: 25 },
        venue: { sessions: 2, leaderboard: [{ score: 900, date: '2027-01-01', name: 'SECRET' }] },
      }),
    );
    expect(save.settings.language).toBe('ta');
    expect(save.settings.difficulty).toBe('beginner');
    expect(save.settings.musicVolume).toBe(1);
    expect(save.settings.seated).toBe(false);
    expect(save.career.xp).toBe(0);
    expect(save.career.wins).toBe(3);
    expect(save.career.losses).toBe(0);
    // Landed can never exceed thrown, so accuracy stays within 0..1.
    expect(save.stats.accuracy).toBeLessThanOrEqual(1);
    expect(save.venue.sessions).toBe(2);
    // No personal data survives parsing, whatever was written in.
    expect(save.venue.leaderboard).toEqual([{ score: 900, date: '2027-01-01' }]);
  });

  it('re-derives rank and unlocks from XP instead of trusting the file', () => {
    const claimed = parseSave(
      JSON.stringify({
        version: 2,
        career: { xp: 0, rankIndex: 5, unlockedFighters: ['titan'] },
      }),
    );
    expect(claimed.career.rankIndex).toBe(0);
    expect(claimed.career.unlockedFighters).not.toContain('titan');

    const earned = parseSave(JSON.stringify({ version: 2, career: { xp: RANKS[2]!.xp } }));
    expect(earned.career.rankIndex).toBe(2);
    expect(earned.career.unlockedFighters).toContain('titan');
    expect(earned.career.unlockedArenas).toContain('cyber-city');
  });

  it('drops malformed leaderboard entries and caps the board', () => {
    const board = Array.from({ length: 15 }, (_, i) => ({
      score: i * 100,
      date: '2027-01-01',
    }));
    const save = parseSave(
      JSON.stringify({
        version: 2,
        venue: { leaderboard: [...board, { score: 'x' }, null, { date: '2027-01-01' }] },
      }),
    );
    expect(save.venue.leaderboard).toHaveLength(LEADERBOARD_SIZE);
    expect(save.venue.leaderboard[0]!.score).toBe(1400);
    const scores = save.venue.leaderboard.map((e) => e.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });
});

describe('Motion Warriors save migration', () => {
  it('migrates a v1 flat save, keeping what it knew', () => {
    const save = parseSave(
      JSON.stringify({
        version: 1,
        language: 'ta',
        difficulty: 'hard',
        xp: RANKS[1]!.xp,
        wins: 6,
        losses: 2,
        bestScore: 1234,
      }),
    );
    expect(save.version).toBe(2);
    expect(save.settings.language).toBe('ta');
    expect(save.settings.difficulty).toBe('hard');
    expect(save.career.xp).toBe(RANKS[1]!.xp);
    expect(save.career.rankIndex).toBe(1);
    expect(save.career.wins).toBe(6);
    expect(save.career.losses).toBe(2);
    expect(save.career.unlockedArenas).toContain('cyber-city');
    expect(save.stats.matches).toBe(8);
    expect(save.venue.leaderboard).toHaveLength(1);
    expect(save.venue.leaderboard[0]!.score).toBe(1234);
    expect(typeof save.venue.leaderboard[0]!.date).toBe('string');
  });

  it('migrates a v1 save with no best score to an empty board', () => {
    const save = parseSave(JSON.stringify({ version: 1, xp: 10 }));
    expect(save.venue.leaderboard).toEqual([]);
    expect(save.career.xp).toBe(10);
  });
});

describe('Motion Warriors recordMatch', () => {
  it('folds a win into career, stats and the board without mutating the input', () => {
    const before = defaultSave();
    const after = recordMatch(before, match({ venue: true }));
    expect(before).toEqual(defaultSave());
    expect(after.career.wins).toBe(1);
    expect(after.career.xp).toBeGreaterThan(0);
    expect(after.stats.matches).toBe(1);
    expect(after.stats.accuracy).toBeCloseTo(12 / 20);
    expect(after.stats.defence).toBeCloseTo(7 / 10);
    expect(after.stats.perfectDodges).toBe(2);
    expect(after.stats.bestCombo).toBe(4);
    expect(after.venue.sessions).toBe(1);
    expect(after.venue.leaderboard).toHaveLength(1);
    expect(after.venue.leaderboard[0]!.date).toBe('2027-01-01T10:00:00.000Z');
    expect(after.venue.leaderboard[0]!.score).toBeGreaterThan(0);
    // Score and date only: nothing that could identify a player.
    expect(Object.keys(after.venue.leaderboard[0]!).sort()).toEqual(['date', 'score']);
  });

  it('counts losses and draws, and keeps lifetime rates weighted', () => {
    let save = recordMatch(defaultSave(), match());
    save = recordMatch(
      save,
      match({
        won: false,
        punchesThrown: 10,
        punchesLanded: 1,
        attacksFaced: 10,
        attacksDefended: 3,
      }),
    );
    save = recordMatch(save, match({ won: 'draw' }));
    expect(save.career.wins).toBe(1);
    expect(save.career.losses).toBe(1);
    expect(save.career.draws).toBe(1);
    expect(save.stats.matches).toBe(3);
    expect(save.stats.accuracy).toBeCloseTo((12 + 1 + 12) / (20 + 10 + 20));
    expect(save.stats.defence).toBeCloseTo((7 + 3 + 7) / 30);
  });

  it('climbs ranks and unlocks as XP accumulates', () => {
    let save = defaultSave();
    for (let i = 0; i < 40 && save.career.rankIndex < 2; i++)
      save = recordMatch(save, match({ difficulty: 'master', accuracy: 1 }));
    expect(save.career.rankIndex).toBeGreaterThanOrEqual(2);
    expect(save.career.unlockedFighters).toContain('titan');
    expect(save.career.unlockedArenas).toContain('cyber-city');
  });

  it('keeps the board sorted, capped, and skippable for training', () => {
    let save = defaultSave();
    for (let i = 0; i < 14; i++) save = recordMatch(save, match({ score: i * 100 }));
    expect(save.venue.leaderboard).toHaveLength(LEADERBOARD_SIZE);
    expect(save.venue.leaderboard[0]!.score).toBe(1300);

    const trained = recordMatch(save, match({ score: 99999, onLeaderboard: false }));
    expect(trained.venue.leaderboard[0]!.score).toBe(1300);
    expect(trained.stats.matches).toBe(save.stats.matches + 1);
  });

  it('counts venue sessions separately too', () => {
    const save = recordVenueSession(recordVenueSession(defaultSave()));
    expect(save.venue.sessions).toBe(2);
    expect(save.stats.matches).toBe(0);
  });
});

describe('Motion Warriors storage adapter', () => {
  const fakeStore = () => {
    const data = new Map<string, string>();
    return {
      data,
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    };
  };

  it('stores and loads through the save key', () => {
    const store = fakeStore();
    const save = recordMatch(defaultSave(), match());
    expect(storeSave(save, store)).toBe(true);
    expect(store.data.has(SAVE_KEY)).toBe(true);
    expect(loadSave(store)).toEqual(save);
  });

  it('defaults when storage is empty, missing or throwing', () => {
    expect(loadSave(fakeStore())).toEqual(defaultSave());
    expect(loadSave(null)).toEqual(defaultSave());
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(loadSave(throwing)).toEqual(defaultSave());
    expect(storeSave(defaultSave(), throwing)).toBe(false);
    expect(storeSave(defaultSave(), null)).toBe(false);
  });
});

// Audio and i18n sanity live here: this slice has only two test files, and
// both modules are pure support code like persistence.

describe('Motion Warriors synthesised SFX', () => {
  it('every effect is non-silent, unclipped and deterministic', () => {
    for (const name of WARRIOR_SFX_NAMES) {
      const samples = warriorSfxSamples(name);
      expect(samples.length).toBeGreaterThan(1000);
      let peak = 0;
      let energy = 0;
      for (const v of samples) {
        peak = Math.max(peak, Math.abs(v));
        energy += v * v;
      }
      expect(peak, name).toBeGreaterThan(0.15);
      expect(peak, name).toBeLessThanOrEqual(0.91);
      expect(Math.sqrt(energy / samples.length), name).toBeGreaterThan(0.01);
      expect(warriorSfxSamples(name)).toEqual(samples);
    }
  });

  it('effects differ from each other and honour the sample rate', () => {
    expect(warriorSfxSamples('punch')).not.toEqual(warriorSfxSamples('block'));
    expect(warriorSfxSamples('power-fire')).not.toEqual(warriorSfxSamples('power-plasma'));
    const half = warriorSfxSamples('bell', 22050);
    expect(half.length).toBeLessThan(warriorSfxSamples('bell', 44100).length);
    expect(half.length).toBeGreaterThan(1000);
  });

  it('encodes a well-formed WAV', () => {
    const samples = warriorSfxSamples('ui-select');
    const wav = warriorWavBytes(samples);
    const text = (from: number, to: number) => String.fromCharCode(...wav.subarray(from, to));
    expect(text(0, 4)).toBe('RIFF');
    expect(text(8, 12)).toBe('WAVE');
    expect(wav.length).toBe(44 + samples.length * 2);
  });
});

describe('Motion Warriors strings and Moti lines', () => {
  it('every string exists in both languages', () => {
    expect(STRING_KEYS.length).toBeGreaterThan(60);
    for (const key of STRING_KEYS) {
      expect(t('en', key).length, key).toBeGreaterThan(0);
      expect(t('ta', key).length, key).toBeGreaterThan(0);
    }
  });

  it('fills placeholders', () => {
    expect(t('en', 'round', { n: 2 })).toBe('Round 2');
    expect(t('en', 'xpEarned', { n: 40 })).toContain('40');
    expect(t('ta', 'combo', { n: 5 })).toContain('5');
  });

  it('Moti has at least three variants per moment, in both languages', () => {
    for (const kind of MOTI_KINDS) {
      expect(motiVariantCount(kind), kind).toBeGreaterThanOrEqual(3);
      const seen = new Set<string>();
      for (let i = 0; i < motiVariantCount(kind); i++) {
        expect(motiLine('en', kind, i).length).toBeGreaterThan(0);
        expect(motiLine('ta', kind, i).length).toBeGreaterThan(0);
        seen.add(motiLine('en', kind, i));
      }
      expect(seen.size).toBe(motiVariantCount(kind));
    }
  });

  it('Moti variant choice is deterministic and wraps', () => {
    expect(motiLine('en', 'victory', 0)).toBe(
      motiLine('en', 'victory', motiVariantCount('victory')),
    );
    expect(motiLine('en', 'victory', -1)).toBe(
      motiLine('en', 'victory', motiVariantCount('victory') - 1),
    );
    expect(motiLineKey('victory', 1)).toBe('mw_victory_1');
    expect(warriorVoiceLines[motiLineKey('victory', 1)]!.en).toBe(motiLine('en', 'victory', 1));
    expect(warriorVoiceLines[motiLineKey('intro', 0)]!.ta).toBe(motiLine('ta', 'intro', 0));
  });
});

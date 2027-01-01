import { describe, expect, it } from 'vitest';
import {
  RANKS,
  accuracyOf,
  defenceOf,
  matchScore,
  newlyUnlocked,
  rankForXp,
  rankIndexForXp,
  recommendDifficulty,
  trainingGrade,
  trainingScore,
  unlocksForXp,
  xpForMatch,
  type MatchResultInput,
} from '../../apps/web/src/games/motion-warriors/career';

const result = (patch: Partial<MatchResultInput> = {}): MatchResultInput => ({
  won: true,
  accuracy: 0.5,
  perfectDodges: 2,
  bestCombo: 3,
  difficulty: 'normal',
  ...patch,
});

describe('Motion Warriors ranks', () => {
  it('runs rookie to legend with rising thresholds', () => {
    expect(RANKS.map((r) => r.id)).toEqual([
      'rookie',
      'fighter',
      'warrior',
      'champion',
      'master',
      'legend',
    ]);
    for (let i = 1; i < RANKS.length; i++) expect(RANKS[i]!.xp).toBeGreaterThan(RANKS[i - 1]!.xp);
    expect(RANKS[0]!.xp).toBe(0);
  });

  it('places XP on the right rank at and below each threshold', () => {
    for (const rank of RANKS) {
      expect(rankForXp(rank.xp).id).toBe(rank.id);
      expect(rankForXp(rank.xp).index).toBe(rank.index);
      if (rank.xp > 0) expect(rankIndexForXp(rank.xp - 1)).toBe(rank.index - 1);
    }
  });

  it('reports progress to the next rank, and 1 at legend', () => {
    const halfway = rankForXp(50); // rookie 0 -> fighter 100
    expect(halfway.id).toBe('rookie');
    expect(halfway.nextThreshold).toBe(100);
    expect(halfway.progress).toBeCloseTo(0.5);
    const legend = rankForXp(999999);
    expect(legend.id).toBe('legend');
    expect(legend.nextThreshold).toBeNull();
    expect(legend.progress).toBe(1);
  });

  it('treats negative and non-finite XP as zero', () => {
    expect(rankForXp(-50).id).toBe('rookie');
    expect(rankForXp(Number.NaN).id).toBe('rookie');
    expect(rankForXp(Number.POSITIVE_INFINITY).id).toBe('rookie');
  });
});

describe('Motion Warriors XP', () => {
  it('pays a win more than a draw, and a draw more than a loss', () => {
    const win = xpForMatch(result({ won: true }));
    const draw = xpForMatch(result({ won: 'draw' }));
    const loss = xpForMatch(result({ won: false }));
    expect(win).toBeGreaterThan(draw);
    expect(draw).toBeGreaterThan(loss);
    expect(loss).toBeGreaterThan(0); // losing still climbs
  });

  it('rewards accuracy, perfect dodges and combos, with caps', () => {
    const plain = xpForMatch(result({ accuracy: 0, perfectDodges: 0, bestCombo: 0 }));
    expect(xpForMatch(result({ accuracy: 1 }))).toBeGreaterThan(plain);
    expect(xpForMatch(result({ perfectDodges: 10 }))).toBeGreaterThan(plain);
    expect(xpForMatch(result({ bestCombo: 10 }))).toBeGreaterThan(plain);
    // Caps: farming past them earns nothing extra.
    expect(xpForMatch(result({ perfectDodges: 999 }))).toBe(
      xpForMatch(result({ perfectDodges: 10 })),
    );
    expect(xpForMatch(result({ bestCombo: 999 }))).toBe(xpForMatch(result({ bestCombo: 10 })));
    expect(xpForMatch(result({ accuracy: 5 }))).toBe(xpForMatch(result({ accuracy: 1 })));
  });

  it('scales with difficulty, kids lowest and master highest', () => {
    const xp = (difficulty: MatchResultInput['difficulty']) => xpForMatch(result({ difficulty }));
    expect(xp('kids')).toBeLessThan(xp('beginner'));
    expect(xp('beginner')).toBeLessThan(xp('normal'));
    expect(xp('normal')).toBeLessThan(xp('hard'));
    expect(xp('hard')).toBeLessThan(xp('master'));
  });

  it('never pays less than the floor, even for a rough kids loss', () => {
    expect(
      xpForMatch(
        result({ won: false, accuracy: 0, perfectDodges: 0, bestCombo: 0, difficulty: 'kids' }),
      ),
    ).toBeGreaterThanOrEqual(5);
  });

  it('scores a win above a loss for the leaderboard', () => {
    expect(matchScore(result({ won: true }))).toBeGreaterThan(matchScore(result({ won: false })));
    expect(matchScore(result())).toBeGreaterThan(0);
  });
});

describe('Motion Warriors unlocks', () => {
  it('starts with Agni, Cyber, the temple and the classic costume', () => {
    const start = unlocksForXp(0);
    expect(start.fighters).toEqual(['agni', 'cyber']);
    expect(start.arenas).toEqual(['temple']);
    expect(start.costumes).toEqual(['classic']);
  });

  it('opens Cyber City at rank 1 and Titan at rank 2', () => {
    const rank1 = unlocksForXp(RANKS[1]!.xp);
    expect(rank1.arenas).toContain('cyber-city');
    expect(rank1.fighters).not.toContain('titan');
    const rank2 = unlocksForXp(RANKS[2]!.xp);
    expect(rank2.fighters).toContain('titan');
    expect(rank2.arenas).toContain('cyber-city');
  });

  it('unlocks more costumes as ranks rise, never fewer', () => {
    let previous = 0;
    for (const rank of RANKS) {
      const costumes = unlocksForXp(rank.xp).costumes;
      expect(costumes.length).toBeGreaterThanOrEqual(previous);
      previous = costumes.length;
    }
    expect(unlocksForXp(RANKS[5]!.xp).costumes.length).toBeGreaterThan(3);
  });

  it('reports only what newly unlocked between two XP totals', () => {
    const fresh = newlyUnlocked(0, RANKS[2]!.xp);
    expect(fresh.fighters).toEqual(['titan']);
    expect(fresh.arenas).toEqual(['cyber-city']);
    expect(fresh.costumes).toContain('festival');
    expect(newlyUnlocked(500, 500)).toEqual({ fighters: [], arenas: [], costumes: [] });
    expect(newlyUnlocked(500, 100).fighters).toEqual([]);
  });
});

describe('Motion Warriors difficulty recommendation', () => {
  it('starts new players at beginner', () => {
    expect(recommendDifficulty({ matches: 0, wins: 0, losses: 0, accuracy: 0 })).toBe('beginner');
    expect(recommendDifficulty({ matches: 2, wins: 2, losses: 0, accuracy: 1 })).toBe('beginner');
  });

  it('drops a struggling player to kids', () => {
    expect(
      recommendDifficulty({ matches: 10, wins: 1, losses: 9, accuracy: 0.2, defence: 0.2 }),
    ).toBe('kids');
  });

  it('walks up the ladder with form', () => {
    const at = (wins: number, losses: number, accuracy: number) =>
      recommendDifficulty({ matches: wins + losses, wins, losses, accuracy, defence: accuracy });
    expect(at(4, 6, 0.4)).toBe('beginner');
    expect(at(6, 4, 0.55)).toBe('normal');
    expect(at(8, 2, 0.7)).toBe('hard');
  });

  it('reserves master for a long, dominant record', () => {
    expect(
      recommendDifficulty({ matches: 30, wins: 26, losses: 4, accuracy: 0.8, defence: 0.8 }),
    ).toBe('master');
    // Same form, too few matches: hard, not master.
    expect(
      recommendDifficulty({ matches: 10, wins: 9, losses: 1, accuracy: 0.8, defence: 0.8 }),
    ).toBe('hard');
  });
});

describe('Motion Warriors training helpers', () => {
  it('computes accuracy and defence without dividing by zero', () => {
    expect(accuracyOf(3, 4)).toBeCloseTo(0.75);
    expect(accuracyOf(0, 0)).toBe(0);
    expect(accuracyOf(9, 4)).toBe(1);
    expect(defenceOf(1, 2)).toBeCloseTo(0.5);
    expect(defenceOf(0, 0)).toBe(0);
  });

  it('scores training by accuracy first, style second', () => {
    const none = trainingScore({ hits: 0, attempts: 0 });
    const some = trainingScore({ hits: 15, attempts: 30 });
    const great = trainingScore({ hits: 29, attempts: 30, perfectDodges: 5, bestCombo: 6 });
    expect(none).toBe(0);
    expect(some).toBeGreaterThan(none);
    expect(great).toBeGreaterThan(some);
    expect(great).toBeLessThanOrEqual(1000);
    // One lucky hit is not a perfect session.
    expect(trainingScore({ hits: 1, attempts: 1 })).toBeLessThan(great);
  });

  it('grades training scores S down to D', () => {
    expect(trainingGrade(1000)).toBe('S');
    expect(trainingGrade(700)).toBe('A');
    expect(trainingGrade(500)).toBe('B');
    expect(trainingGrade(300)).toBe('C');
    expect(trainingGrade(0)).toBe('D');
  });
});

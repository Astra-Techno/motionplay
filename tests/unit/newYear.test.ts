import { describe, expect, it } from 'vitest';
import {
  clockText,
  midnightView,
  newYearSeason,
  partyLabel,
  partyYear,
} from '../../apps/web/src/games/skybound/newYear';

const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0) =>
  new Date(y, m - 1, d, h, min, s);

describe('the New Year look', () => {
  it('welcomes next year in December and this year in January', () => {
    expect(partyYear(at(2026, 12, 31, 21))).toBe(2027);
    expect(partyYear(at(2027, 1, 1, 0, 30))).toBe(2027);
    expect(partyLabel(at(2026, 12, 31))).toBe('New Year party · 2027');
    expect(partyLabel(at(2026, 7, 4))).toBe('Party night');
    expect(newYearSeason(at(2026, 12, 19))).toBe(false);
    expect(newYearSeason(at(2026, 12, 20))).toBe(true);
    expect(newYearSeason(at(2027, 1, 7))).toBe(true);
    expect(newYearSeason(at(2027, 1, 8))).toBe(false);
  });
  it('counts down to the New Year all New Year’s Eve', () => {
    expect(midnightView(at(2026, 12, 31, 9))).toMatchObject({
      kind: 'countdown',
      label: 'New Year in',
      time: '15:00:00',
    });
    expect(midnightView(at(2026, 12, 31, 23, 45, 1))).toMatchObject({ time: '14:59' });
    expect(midnightView(at(2026, 12, 31, 23, 59, 59))).toMatchObject({ time: '00:01' });
  });
  it('wishes a happy New Year for two hours, then goes quiet', () => {
    expect(midnightView(at(2027, 1, 1, 0, 0, 0))).toEqual({
      kind: 'cheers',
      label: 'Happy New Year 2027!',
    });
    expect(midnightView(at(2027, 1, 1, 1, 59))).toMatchObject({ kind: 'cheers' });
    expect(midnightView(at(2027, 1, 1, 2, 0))).toBeNull();
  });
  it('counts to midnight on other party evenings in the season only', () => {
    expect(midnightView(at(2026, 12, 24, 20, 30))).toMatchObject({
      label: 'Midnight in',
      time: '03:30:00',
    });
    expect(midnightView(at(2026, 12, 24, 17, 59))).toBeNull();
    expect(midnightView(at(2026, 8, 15, 22))).toBeNull();
  });
  it('writes times as hh:mm:ss, or mm:ss under an hour', () => {
    expect(clockText(3_600_000)).toBe('01:00:00');
    expect(clockText(59_001)).toBe('01:00');
    expect(clockText(-5)).toBe('00:00');
  });
});

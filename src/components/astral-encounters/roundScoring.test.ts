import { describe, expect, it } from 'vitest';
import { calculateXPReward, getResultFromAccuracy } from '@/utils/adversaryGenerator';
import { gradeRound, roundTarget } from './roundScoring';
describe('short-round game balance', () => {
  it('does not award perfect for one correct memory tap or good for idle Snake', () => {
    expect(gradeRound(1, roundTarget('tap', 'easy')).result).toBe('fail');
    expect(gradeRound(0, roundTarget('serpent', 'easy')).accuracy).toBe(0);
    expect(gradeRound(1, roundTarget('serpent', 'easy')).result).toBe('fail');
  });
  it('rewards attainable strong play across all eight games with the same grade', () => {
    const rounds = [
      gradeRound(24, 24), // Energy: two formations worth of kills.
      gradeRound(12, roundTarget('tap', 'easy')), // Tap: several patterns.
      gradeRound(1.5, 1.5), // Orb: a full level and half the next.
      gradeRound(6, roundTarget('pairs', 'easy')), // Galactic: several boards.
      gradeRound(22 * 40, 22 * 40), // Frequency: full round at easy speed.
      gradeRound(36, 40), // Rhythm: at least 90% of notes, forgiving timing intact.
      gradeRound(40, 40), // Starfall: survive the whole round.
      gradeRound(5, roundTarget('serpent', 'easy')), // Snake: five stardust.
    ];
    for (const score of rounds) expect(score).toMatchObject({ result: 'perfect', success: true });
  });
  it('gives partial progress credit without letting excess speed erase recoveries', () => {
    expect(gradeRound(.8, 1.5).result).toBe('good');
    expect(gradeRound(5000, 880, 24)).toMatchObject({ accuracy: 76, result: 'good' });
    expect(gradeRound(20, 12, 0, .4).result).toBe('fail');
  });
  it.each(['tap', 'pairs', 'serpent'] as const)('scales %s practice targets to the shorter time budget', game => {
    expect(roundTarget(game, 'easy', 30)).toBe(roundTarget(game, 'easy', 40) * .75);
    expect(roundTarget(game, 'easy', 45)).toBe(roundTarget(game, 'easy', 40) * 1.125);
  });
  it('agrees with reward grades at every accuracy boundary', () => {
    for (let progress = 0; progress <= 100; progress++) {
      const grade = gradeRound(progress, 100);
      expect(grade.result).toBe(getResultFromAccuracy(grade.accuracy));
      expect(calculateXPReward('common', grade.accuracy)).toBe(calculateXPReward('common', progress));
    }
  });
  it('uses consistent success boundaries and rejects invalid scores', () => {
    expect(gradeRound(49, 100).success).toBe(false);
    expect(gradeRound(50, 100).result).toBe('good');
    expect(gradeRound(89, 100).result).toBe('good');
    expect(gradeRound(90, 100).result).toBe('perfect');
    for (const [progress, target] of [[NaN, 10], [10, 0], [Infinity, 10], [-10, 10]]) {
      expect(gradeRound(progress, target).accuracy).toBe(0);
    }
  });
});

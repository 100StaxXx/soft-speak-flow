import type { ArcadeDifficulty } from '@/types/arcadeDifficulty';
import { roundDuration } from './roundDuration';

/** Targets are achievable within one 40-second round; practice/override targets scale with time. */
const TARGETS = {
  tap: { beginner: 10, easy: 12, medium: 14, hard: 16, master: 18 },
  pairs: { beginner: 5, easy: 6, medium: 7, hard: 8, master: 9 },
  serpent: { beginner: 4, easy: 5, medium: 6, hard: 7, master: 8 },
};
export function roundTarget(game: keyof typeof TARGETS, difficulty: ArcadeDifficulty, seconds?: number) {
  return TARGETS[game][difficulty] * roundDuration(seconds) / 40;
}
/** Cap earned progress before penalties: excess points must not erase mistakes. */
export function gradeRound(progress: number, target: number, penalty = 0, precision = 1) {
  const finite = Number.isFinite(progress) && Number.isFinite(target) && target > 0 && Number.isFinite(penalty) && Number.isFinite(precision);
  const accuracy = finite ? Math.round(Math.max(0, Math.min(1, progress / target) * 100 * Math.max(0, Math.min(1, precision)) - Math.max(0, penalty))) : 0;
  const result = accuracy >= 90 ? 'perfect' : accuracy >= 50 ? 'good' : 'fail';
  return { accuracy, result, success: result !== 'fail' } as const;
}

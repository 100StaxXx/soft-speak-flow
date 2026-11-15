export const ROUND_SECONDS = 40;
export const RHYTHM_FALLBACK_SECONDS = 38;

/** Null means an endless normal run; short practice rounds can still use a timer. */
export const GAME_ROUNDS = {
  word_rush: { seconds: 180 },
  word_connect: { seconds: 180 },
  number_merge: { seconds: null },
  energy_beam: { seconds: null },
  tap_sequence: { seconds: null },
  orb_match: { seconds: null },
  galactic_match: { seconds: null },
  astral_frequency: { seconds: null },
  eclipse_timing: { seconds: null },
  starfall_dodge: { seconds: 45 },
  soul_serpent: { seconds: null },
} as const;

/** Bound explicit practice/legacy overrides without flattening the game-specific defaults. */
export function roundDuration(seconds = ROUND_SECONDS, maximumSeconds = 180): number {
  return Number.isFinite(seconds) ? Math.min(maximumSeconds, Math.max(30, seconds)) : ROUND_SECONDS;
}

/**
 * Paced Cosmiq progression for newly created companions.
 *
 * Later gaps flatten after the early ramp. The current economy model puts
 * light daily use at roughly six months to the final form, preserving the
 * 38,000 XP Level 100 cap. Intermediate levels are linearly interpolated so
 * every level remains meaningful without changing the seven form boundaries.
 */
export const COSMIQ_PACED_GROWTH_POLICY = "cosmiq_paced_growth_v2";

export const COSMIQ_PACED_GROWTH_ANCHORS = [
  { level: 0, xp: 0 },
  { level: 1, xp: 10 },
  { level: 5, xp: 450 },
  { level: 13, xp: 1_500 },
  { level: 21, xp: 3_700 },
  { level: 36, xp: 6_500 },
  { level: 56, xp: 11_500 },
  { level: 81, xp: 18_000 },
  { level: 100, xp: 38_000 },
] as const;

export const COSMIQ_PACED_XP_THRESHOLDS: Readonly<Record<number, number>> =
  Object.fromEntries(
    Array.from({ length: 101 }, (_, level) => {
      const highIndex = COSMIQ_PACED_GROWTH_ANCHORS.findIndex(
        (anchor) => anchor.level >= level,
      );
      const high = COSMIQ_PACED_GROWTH_ANCHORS[highIndex];

      if (high.level === level) return [level, high.xp];

      const low = COSMIQ_PACED_GROWTH_ANCHORS[highIndex - 1];
      const interpolated = low.xp +
        ((high.xp - low.xp) * (level - low.level)) /
          (high.level - low.level);

      return [level, Math.round(interpolated)];
    }),
  );

/** Long-term growth, assigned only to new companions from schema-2 clients. */
export const COSMIQ_LONG_GROWTH_POLICY = "cosmiq_long_growth_v3";
export const COSMIQ_LONG_GROWTH_ANCHORS = [
  { level: 0, xp: 0 }, { level: 1, xp: 10 },
  { level: 5, xp: 1_000 }, { level: 13, xp: 3_000 },
  { level: 21, xp: 7_500 }, { level: 36, xp: 15_000 },
  { level: 56, xp: 28_000 }, { level: 81, xp: 45_000 },
  { level: 100, xp: 60_000 },
] as const;
export const COSMIQ_LONG_XP_THRESHOLDS: Readonly<Record<number, number>> = Object.fromEntries(
  Array.from({ length: 101 }, (_, level) => {
    const highIndex = COSMIQ_LONG_GROWTH_ANCHORS.findIndex(anchor => anchor.level >= level);
    const high = COSMIQ_LONG_GROWTH_ANCHORS[highIndex];
    if (high.level === level) return [level, high.xp];
    const low = COSMIQ_LONG_GROWTH_ANCHORS[highIndex - 1];
    return [level, Math.round(low.xp + (high.xp - low.xp) * (level - low.level) / (high.level - low.level))];
  }),
);

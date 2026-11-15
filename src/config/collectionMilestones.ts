// Keep the active collection small. Other earned badges remain part of history.
export const COSMIQ_CORE_BADGE_TYPES = [
  "first_habit", "first_quest", "first_epic",
  "streak_3_day", "streak_7_day", "streak_30_day",
  "journey_complete", "companion_level_100",
] as const;

const coreTypes = new Set<string>(COSMIQ_CORE_BADGE_TYPES);
export const isCoreBadge = (type: string) => coreTypes.has(type);

// Compatibility export for saved chat surfaces; openings belong to Planner, not the pet.
export const COMPANION_CHAT_OPENING_LINES = [
  "What would you like to plan?",
  "What matters most on your agenda?",
  "Choose one thing to make room for today.",
  "Review your day or shape the next step.",
  "Start with a task, a goal, or a little breathing room.",
  "A clear next step starts here.",
] as const;

export type CompanionChatOpeningLine =
  (typeof COMPANION_CHAT_OPENING_LINES)[number];

export const getRandomCompanionChatOpeningLine = (
  random: () => number = Math.random,
): CompanionChatOpeningLine => {
  const rawValue = random();
  const clampedValue = Number.isFinite(rawValue)
    ? Math.max(0, Math.min(rawValue, 0.999999999999))
    : 0;
  const index = Math.floor(clampedValue * COMPANION_CHAT_OPENING_LINES.length);

  return COMPANION_CHAT_OPENING_LINES[index] ??
    COMPANION_CHAT_OPENING_LINES[0];
};

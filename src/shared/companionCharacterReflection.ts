import { getCharacterClass } from './characterClass.ts';
import type { CompanionStatAnalysis } from "./companionStatAnalysis.ts";
import type { CompanionStatAttribute } from "./companionStatSignals.ts";

// These are game-stat meanings, not claims about a person's health or personality.
export const CHARACTER_STAT_MEANINGS: Record<CompanionStatAttribute, string> = {
  vitality: "Body care becomes an adventurer's endurance.",
  wisdom: "Learning and reflection become a seeker's insight.",
  discipline: "Following through becomes a guardian's steady resolve.",
  resolve: "Returning to a challenge becomes a hero's courage.",
  creativity: "Making and exploring become a mage's imagination.",
  alignment: "Actions that fit your values become a pathfinder's compass.",
};

const CHARACTER_TRAITS: Record<CompanionStatAttribute, string> = {
  vitality: "endurance", wisdom: "insight", discipline: "steadiness",
  resolve: "courage", creativity: "imagination", alignment: "purpose",
};

export const CHARACTER_NEXT_STEPS: Record<CompanionStatAttribute, string> = {
  vitality: "Make room for a little movement or rest.",
  wisdom: "Explore one thing you've been curious about.",
  discipline: "Give one manageable quest a place in your day.",
  resolve: "Return to a challenge with one smaller step.",
  creativity: "Leave a little room to make something your own.",
  alignment: "Choose one next step that matters to you.",
};

export function isBriefCharacterCopy(value: unknown, maxWords = 70): value is string {
  return typeof value === "string" && value.trim().length > 0
    && value.trim().split(/\s+/u).length <= maxWords && value.length <= maxWords * 12
    && !/[\u2013\u2014]| - /u.test(value);
}

// Legacy saved reports get the same concise presentation without spending a new weekly allowance.
export function buildCharacterReflection(analysis: CompanionStatAnalysis): string {
  const selectedClass = getCharacterClass(analysis.characterClass);
  const { title, dominantStat, secondaryStat } = analysis.cosmiqTitle;
  const traits = [...new Set([dominantStat, secondaryStat])].map(stat => selectedClass?.statMeaning[stat] ?? CHARACTER_TRAITS[stat]).join(" and ");
  const stats = [...new Set([dominantStat, secondaryStat])].map(stat => stat[0].toUpperCase() + stat.slice(1)).join(" and ");
  const snapshot = analysis.activitySnapshot;
  const evidence = [
    [snapshot.habitCompletions, "habit completion", "habit completions"],
    [snapshot.eveningReflections, "evening reflection", "evening reflections"],
    [snapshot.morningCheckIns, "morning check-in", "morning check-ins"],
    [snapshot.onTimeTasks, "on-time quest", "on-time quests"],
  ] as const;
  const mostRecorded = [...evidence].sort((a, b) => b[0] - a[0])[0];
  const recent = mostRecorded[0] > 0
    ? `This week, you recorded ${mostRecorded[0]} ${mostRecorded[0] === 1 ? mostRecorded[1] : mostRecorded[2]}.`
    : "This week has little recorded activity, so your card draws on your existing stats.";
  if (selectedClass) return `${recent} Your ${stats} bring ${traits} to your ${selectedClass.name} path.`;
  return `${recent} Your ${stats} shape ${title}, a character whose strengths are ${traits}.`;
}

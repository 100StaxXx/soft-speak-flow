import { describe, expect, it } from "vitest";
import { buildCharacterReflection, isBriefCharacterCopy, CHARACTER_STAT_MEANINGS } from "./companionCharacterReflection";
import type { CompanionStatAnalysis } from "./companionStatAnalysis";

const analysis = {
  cosmiqTitle: { title: "The Oathbound Pathfinder", dominantStat: "discipline", secondaryStat: "alignment" },
  activitySnapshot: { habitCompletions: 5, eveningReflections: 3, morningCheckIns: 2, onTimeTasks: 1 },
} as CompanionStatAnalysis;

describe("fantasy meets real life reading", () => {
  it("uses one recorded fact and the actual assigned title's stats", () => {
    const result = buildCharacterReflection(analysis);
    expect(result).toContain("5 habit completions");
    expect(result).toContain("Discipline and Alignment shape The Oathbound Pathfinder");
    expect(result).toContain("steadiness and purpose");
    expect(result).not.toContain("3 evening reflections");
    expect(isBriefCharacterCopy(result)).toBe(true);
  });
  it("does not invent activity for an inactive or new account", () => {
    const result = buildCharacterReflection({ ...analysis, activitySnapshot: {
      ...analysis.activitySnapshot, habitCompletions: 0, eveningReflections: 0, morningCheckIns: 0, onTimeTasks: 0,
    } });
    expect(result).toContain("little recorded activity");
    expect(result).toContain("existing stats");
    expect(result).not.toContain("you recorded");
  });
  it.each(Object.keys(CHARACTER_STAT_MEANINGS))("supports %s without claiming real-world achievement", attribute => {
    const result = buildCharacterReflection({ ...analysis, cosmiqTitle: {
      ...analysis.cosmiqTitle, dominantStat: attribute as keyof typeof CHARACTER_STAT_MEANINGS,
    } });
    expect(isBriefCharacterCopy(result)).toBe(true);
    expect(result).not.toContain("undefined");
  });
  it("falls back for long or malformed copy rather than cutting sentences", () => {
    expect(isBriefCharacterCopy("word ".repeat(71))).toBe(false);
    expect(isBriefCharacterCopy({ text: "oops" })).toBe(false);
    expect(isBriefCharacterCopy("" )).toBe(false);
    expect(isBriefCharacterCopy("Your week — a journey.")).toBe(false);
    expect(isBriefCharacterCopy("word ".repeat(26), 25)).toBe(false);
  });
});

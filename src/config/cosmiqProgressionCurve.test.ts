import { describe, expect, it } from "vitest";
import { COSMIQ_LONG_GROWTH_POLICY, COSMIQ_LONG_GROWTH_ANCHORS, COSMIQ_LONG_XP_THRESHOLDS, COSMIQ_PACED_GROWTH_ANCHORS, COSMIQ_PACED_GROWTH_POLICY, COSMIQ_PACED_XP_THRESHOLDS } from "./cosmiqProgressionCurve";
import { getProgressionThreshold, getNextProgressionLevelXp, resolveProgressionLevelFromXp, getProgressPercentToNextLevel } from "./progression";

describe("versioned Cosmiq growth", () => {
  const paced = { progression_policy_version: COSMIQ_PACED_GROWTH_POLICY };
  it("keeps existing companions on their original curve", () => {
    for (const context of [undefined, {}, { progression_policy_version: null }, { progression_policy_version: "unknown" }]) {
      expect(getProgressionThreshold(5, context)).toBe(100);
      expect(resolveProgressionLevelFromXp(450, context)).toBe(7);
    }
  });
  it("interpolates 101 strictly increasing levels at the approved anchors", () => {
    expect(COSMIQ_PACED_GROWTH_ANCHORS.map(({xp}) => xp)).toEqual([0,10,450,1500,3700,6500,11500,18000,38000]);
    expect(Object.keys(COSMIQ_PACED_XP_THRESHOLDS)).toHaveLength(101);
    for (let level=0; level<=100; level++) {
      const xp=COSMIQ_PACED_XP_THRESHOLDS[level];
      expect(getProgressionThreshold(level,paced)).toBe(xp);
      expect(resolveProgressionLevelFromXp(xp,paced)).toBe(level);
      if (level>0) {
        expect(xp).toBeGreaterThan(COSMIQ_PACED_XP_THRESHOLDS[level-1]);
        expect(resolveProgressionLevelFromXp(xp-1,paced)).toBe(level-1);
      }
    }
  });
  it("uses the same policy for readiness and progress", () => {
    expect(resolveProgressionLevelFromXp(449,paced)).toBe(4);
    expect(resolveProgressionLevelFromXp(450,paced)).toBe(5);
    expect(getNextProgressionLevelXp(4,paced)).toBe(450);
    expect(getProgressPercentToNextLevel(4,450,paced)).toBe(100);
    expect(getNextProgressionLevelXp(100,paced)).toBeNull();
  });
});

it("uses the longer curve only for v3, with every intermediate boundary consistent", () => {
  const context = { progression_policy_version: COSMIQ_LONG_GROWTH_POLICY };
  expect(COSMIQ_LONG_GROWTH_ANCHORS.map(a => a.xp)).toEqual([0,10,1000,3000,7500,15000,28000,45000,60000]);
  for (let level=1; level<=100; level++) {
    const xp=COSMIQ_LONG_XP_THRESHOLDS[level];
    expect(getProgressionThreshold(level,context)).toBe(xp);
    expect(resolveProgressionLevelFromXp(xp,context)).toBe(level);
    expect(resolveProgressionLevelFromXp(xp-1,context)).toBe(level-1);
  }
  expect(getProgressionThreshold(5,{progression_policy_version:COSMIQ_PACED_GROWTH_POLICY})).toBe(450);
  expect(getProgressionThreshold(5)).toBe(100);
});

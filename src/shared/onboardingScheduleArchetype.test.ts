import { describe, expect, it } from "vitest";
import {
  getOnboardingScheduleArchetypeFromAnswers,
  getOnboardingScheduleArchetypeProfile,
  normalizeOnboardingScheduleArchetype,
} from "./onboardingScheduleArchetype";

describe("saved schedule compatibility", () => {
  it.each(["business_owner", "after_work_builder"])("retains the retired %s answer and its planning defaults", (optionId) => {
    expect(getOnboardingScheduleArchetypeFromAnswers([
      { questionId: "schedule_archetype", optionId },
    ])).toBe(optionId);
    expect(getOnboardingScheduleArchetypeProfile(optionId)?.defaultPreferredTimeOfDay)
      .toBe(optionId === "business_owner" ? "morning" : "evening");
  });

  it("does not accept an unknown saved answer", () => {
    expect(normalizeOnboardingScheduleArchetype("unknown")).toBeNull();
    expect(getOnboardingScheduleArchetypeProfile("unknown")).toBeNull();
  });
});

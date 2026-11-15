import { describe, expect, it } from "vitest";
import { dailyWellbeingSuggestions } from "./dailyWellbeingSuggestions";
import { WELLBEING_CATEGORIES, WELLBEING_OPTIONS } from "./companionWellbeing";

describe("daily care activities", () => {
  it.each(WELLBEING_CATEGORIES)("offers three new %s choices daily for a full week", category => {
    const seen = new Set<string>();
    for (let index = 0; index < 7; index++) {
      const day = new Date(Date.UTC(2026, 9, 27 + index)).toISOString().slice(0,10);
      const ideas = dailyWellbeingSuggestions(category, day, "traveler-1");
      expect(ideas).toHaveLength(3);
      ideas.forEach(idea => { expect(seen.has(idea.title)).toBe(false); seen.add(idea.title); expect(idea.minutes).toBeGreaterThan(0); });
      expect(dailyWellbeingSuggestions(category, day, "traveler-1")).toEqual(ideas);
    }
    expect(seen.size).toBe(21);
    expect(new Set(WELLBEING_OPTIONS[category].suggestions.map(idea => idea.title)).size).toBe(21);
  });
  it.each([ ["2026-12-31", "2027-01-01"], ["2028-02-28", "2028-02-29"], ["2028-02-29", "2028-03-01"] ])("rotates across %s to %s", (before, after) => {
    for(const category of WELLBEING_CATEGORIES){
      const old = dailyWellbeingSuggestions(category,before,"traveler-1");
      expect(dailyWellbeingSuggestions(category,after,"traveler-1").every(idea => !old.some(previous => previous.title === idea.title))).toBe(true);
    }
  });
  it("uses an account-stable rotation and safely handles an unavailable date", () => {
    expect(dailyWellbeingSuggestions("mind","2026-10-27","user-1")).not.toEqual(dailyWellbeingSuggestions("mind","2026-10-27","user-2"));
    expect(dailyWellbeingSuggestions("mind","","user-1")).toHaveLength(3);
  });
});

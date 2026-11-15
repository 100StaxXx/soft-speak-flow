import {
  ASTRAL_ENCOUNTER_DAILY_XP_CAP,
  CAMPAIGN_XP_REWARDS,
  HABIT_XP_REWARDS,
  SYSTEM_XP_REWARDS,
  DAILY_XP_CAP,
  POST_CAP_REPEATABLE_MULTIPLIER,
  getEffectiveQuestXP,
  getCampaignCompletionXP,
  getStreakXpMultiplier,
  RESIST_XP_REWARDS,
  FOCUS_XP_REWARDS,
  getQuestXPMultiplier,
} from "./xpRewards";

describe("xpRewards rebalance constants", () => {
  it("uses rebalanced habit and bonus values", () => {
    expect(HABIT_XP_REWARDS.EASY).toBe(10);
    expect(HABIT_XP_REWARDS.MEDIUM).toBe(14);
    expect(HABIT_XP_REWARDS.HARD).toBe(20);
    expect(SYSTEM_XP_REWARDS.ALL_HABITS_COMPLETE).toBe(20);
  });

  it("uses updated repeatable cap values", () => {
    expect(DAILY_XP_CAP).toBe(260);
    expect(POST_CAP_REPEATABLE_MULTIPLIER).toBe(0);
  });

  it("limits astral encounter XP to about three full runs per day", () => {
    expect(ASTRAL_ENCOUNTER_DAILY_XP_CAP).toBe(150);
  });

  it("makes campaign creation enough to hatch the egg", () => {
    expect(CAMPAIGN_XP_REWARDS.CREATE).toBe(10);
  });
});

describe("quest position multiplier boundaries", () => {
  it("applies the expected diminishing multiplier by quest position", () => {
    expect(getQuestXPMultiplier(1)).toBe(1.0);
    expect(getQuestXPMultiplier(4)).toBe(1.0);
    expect(getQuestXPMultiplier(5)).toBe(0.75);
    expect(getQuestXPMultiplier(6)).toBe(0.75);
    expect(getQuestXPMultiplier(7)).toBe(0.5);
    expect(getQuestXPMultiplier(8)).toBe(0.5);
    expect(getQuestXPMultiplier(9)).toBe(0.25);
    expect(getQuestXPMultiplier(15)).toBe(0);
  });

  it("calculates effective quest XP from difficulty and quest position", () => {
    expect(getEffectiveQuestXP("easy", 1)).toBe(12);
    expect(getEffectiveQuestXP("hard", 5)).toBe(17);
    expect(getEffectiveQuestXP("hard", 8)).toBe(11);
    expect(getEffectiveQuestXP("medium", 10)).toBe(4);
  });
});

it("bounds repeated activities and campaign completion bonuses", () => {
  expect(FOCUS_XP_REWARDS.CAPPED_SESSION_XP).toBe(0);
  expect(RESIST_XP_REWARDS).toEqual({ SUCCESS: 15, DAILY_SUCCESS_CAP: 3 });
  expect([0,7,30,60,365].map(getStreakXpMultiplier)).toEqual([1,1.1,1.15,1.25,1.25]);
  expect([0,1,4,6,100].map(getCampaignCompletionXP)).toEqual([0,20,80,120,120]);
});

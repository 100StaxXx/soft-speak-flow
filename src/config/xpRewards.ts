/**
 * Centralized XP Reward System
 *
 * This file defines ALL XP rewards in the application.
 * DO NOT hardcode XP values elsewhere - import from here instead.
 */

/**
 * Daily Quest XP Rewards (One-time missions)
 *
 * Balanced to feel punchy without overshadowing habits.
 * Main Quest receives 1.5x multiplier.
 */
export const QUEST_XP_REWARDS = {
  EASY: 12,
  MEDIUM: 16,
  HARD: 22,
} as const;

/**
 * Habit XP Rewards (Recurring daily activities)
 *
 * Buffed to be nearly as valuable as quests since habits drive real behavior change.
 * Done daily, these become the core XP engine.
 */
export const HABIT_XP_REWARDS = {
  EASY: 10,
  MEDIUM: 14,
  HARD: 20,
} as const;

/**
 * System XP Rewards (Activities, milestones, bonuses)
 * 
 * Rebalanced to reward engagement over low-effort taps.
 */
export const SYSTEM_XP_REWARDS = {
  /** Completing a habit (base - multiplied by difficulty) */
  HABIT_COMPLETE: 8,
  /** Completing ALL daily habits */
  ALL_HABITS_COMPLETE: 20,
  /** Completing a challenge day */
  CHALLENGE_COMPLETE: 25,
  /** Completing a full weekly challenge */
  WEEKLY_CHALLENGE: 60,
  /** Listening to 80%+ of pep talk (requires real engagement) */
  PEP_TALK_LISTEN: 8,
  /** Morning check-in completion (quick tap, low effort) */
  CHECK_IN: 4,
  /** Evening reflection completion */
  EVENING_REFLECTION: 4,
  /** Viewing weekly recap */
  WEEKLY_RECAP_VIEWED: 5,
  /** Reaching a streak milestone */
  STREAK_MILESTONE: 15,
  /** Returning after inactivity to re-engage with the companion */
  WELCOME_BACK_BONUS: 25,
} as const;

/**
 * Astral Encounter XP Rewards (Boss Battles)
 * 
 * Rebalanced for flatter curve: Common boosted, Legendary reduced.
 * Triggers: Quest milestone (every 2-4 quests), Epic checkpoint, Weekly
 */
export const ENCOUNTER_XP_REWARDS = {
  /** Common tier (quest milestones) */
  COMMON: 35,
  /** Uncommon tier (quest milestones) */
  UNCOMMON: 45,
  /** Rare tier (epic checkpoints) */
  RARE: 55,
  /** Epic tier (epic checkpoints) */
  EPIC: 75,
  /** Legendary tier (weekly encounters) */
  LEGENDARY: 100,
} as const;

/**
 * Astral Encounter Daily XP Cap
 *
 * Resist encounters tend to land in the 35-45 XP range before bonuses,
 * so 150 XP feels like roughly three full-XP games per day.
 */
export const ASTRAL_ENCOUNTER_DAILY_XP_CAP = 150;

/**
 * Astral Encounter Result Multipliers
 * 
 * Applied to base XP based on performance accuracy.
 */
export const ENCOUNTER_RESULT_MULTIPLIERS = {
  /** 90%+ accuracy */
  PERFECT: 1.5,
  /** 70-89% accuracy */
  GOOD: 1.0,
  /** 50-69% accuracy */
  PARTIAL: 0.5,
  /** <50% accuracy */
  FAIL: 0,
} as const;

/**
 * Control Method Bonuses
 * 
 * Bonus multipliers for using more challenging control schemes.
 */
export const CONTROL_BONUSES = {
  /** 25% XP bonus for using tilt/gyroscope controls */
  TILT_CONTROL: 1.25,
} as const;

/**
 * Epic XP Rewards
 * 
 * Completion bonus depends on completed milestones, never campaign duration.
 */
export const EPIC_XP_REWARDS = {
  /** XP per completed milestone, capped at MAX_COMPLETION */
  PER_COMPLETED_MILESTONE: 20,
  MAX_COMPLETION: 120,
} as const;

/**
 * Campaign XP Rewards
 *
 * Creating a first campaign should be enough to make the egg hatch-ready.
 */
export const CAMPAIGN_XP_REWARDS = {
  /** Creating a campaign */
  CREATE: 10,
} as const;

/**
 * Calendar Power-Up XP Bonuses
 * 
 * Bonus XP for strategic scheduling behaviors.
 */
export const CALENDAR_BONUS_XP = {
  /** Per morning task (before 9am) */
  MORNING_WARRIOR: 10,
  /** Per deep work block (90+ min) */
  DEEP_WORK: 20,
} as const;

/**
 * Focus Session XP Rewards
 * 
 * Simplified for single Pomodoro mode with daily cap.
 */
export const FOCUS_XP_REWARDS = {
  /** Standard Pomodoro session (25 minutes) */
  SESSION_COMPLETE: 20,
  /** Perfect focus (no distractions) bonus */
  PERFECT_FOCUS_BONUS: 0,
  /** Maximum XP-earning sessions per day */
  DAILY_SESSION_CAP: 4,
  /** Sessions beyond the daily limit remain loggable without additional XP */
  CAPPED_SESSION_XP: 0,
} as const;

/**
 * Subtask XP Rewards
 * 
 * Rewards for subtask completion and parent task progress.
 */
export const SUBTASK_XP_REWARDS = {
  /** Completing a single subtask */
  SUBTASK_COMPLETE: 3,
  /** Bonus when all subtasks of a task are completed */
  ALL_SUBTASKS_BONUS: 10,
} as const;

/**
 * Priority System XP Rewards
 * 
 * Bonuses for completing prioritized tasks.
 */
export const PRIORITY_XP_REWARDS = {
  /** Completing a Top 3 daily task */
  TOP_THREE_COMPLETE: 15,
  /** Completing all 3 Top 3 tasks in a day */
  ALL_TOP_THREE_BONUS: 30,
  /** Completing an urgent-important (Quadrant 1) task */
  URGENT_IMPORTANT: 10,
  /** Completing a not-urgent-important (Quadrant 2) task */
  NOT_URGENT_IMPORTANT: 12,
} as const;

/**
 * Inbox & Capture XP Rewards
 * 
 * Rewards for using quick capture and processing inbox.
 */
export const INBOX_XP_REWARDS = {
  /** Processing an inbox item into a task */
  PROCESS_INBOX: 2,
  /** Achieving inbox zero */
  INBOX_ZERO: 10,
  /** Using voice capture */
  VOICE_CAPTURE: 3,
} as const;

/**
 * Productivity & Analytics XP Rewards
 * 
 * Rewards for maintaining productivity and completing reviews.
 */
export const PRODUCTIVITY_XP_REWARDS = {
  /** Completing weekly review ritual */
  WEEKLY_REVIEW: 25,
  /** Completing end-of-day review */
  DAILY_REVIEW: 8,
  /** Achieving productivity score > 80 */
  HIGH_PRODUCTIVITY_DAY: 20,
  /** Perfect day (all planned tasks completed) */
  PERFECT_DAY: 35,
} as const;

/**
 * Context & Scheduling XP Rewards
 * 
 * Bonuses for smart scheduling behaviors.
 */
export const SCHEDULING_XP_REWARDS = {
  /** Completing task in its scheduled time block */
  ON_TIME_COMPLETION: 5,
  /** Completing task in its context location */
  CONTEXT_MATCH: 3,
} as const;

/**
 * Milestone XP Rewards
 * 
 * Rewards for completing epic milestones.
 */
export const MILESTONE_XP_REWARDS = {
  /** Regular milestone completion */
  REGULAR: 20,
  /** Postcard/celebration milestone completion */
  POSTCARD: 35,
  /** Phase completion bonus (all milestones in phase done) */
  PHASE_COMPLETE: 45,
  /** Epic completion (all milestones done) */
  EPIC_COMPLETE: 120,
} as const;

export const MAIN_QUEST_XP_MULTIPLIER = 1.5;
export const DAILY_XP_CAP = 260;

/** Keep previewed streak rewards aligned with the server-authoritative policy. */
export const getStreakXpMultiplier = (days: number): number =>
  days >= 60 ? 1.25 : days >= 30 ? 1.15 : days >= 7 ? 1.10 : 1;
export const POST_CAP_REPEATABLE_MULTIPLIER = 0;

/**
 * Type-safe difficulty type
 */
export type Difficulty = 'easy' | 'medium' | 'hard';

/**
 * Helper: Get quest XP by difficulty string
 */
export function getQuestXP(difficulty: Difficulty): number {
  const map: Record<Difficulty, number> = {
    easy: QUEST_XP_REWARDS.EASY,
    medium: QUEST_XP_REWARDS.MEDIUM,
    hard: QUEST_XP_REWARDS.HARD,
  };
  return map[difficulty];
}

/**
 * Helper: Get habit XP by difficulty string
 */
export function getHabitXP(difficulty: Difficulty): number {
  const map: Record<Difficulty, number> = {
    easy: HABIT_XP_REWARDS.EASY,
    medium: HABIT_XP_REWARDS.MEDIUM,
    hard: HABIT_XP_REWARDS.HARD,
  };
  return map[difficulty];
}

/**
 * Quest XP is reduced by completion order, never by planning order.
 * First four: full; fifth/sixth: 75%; seventh/eighth: 50%; ninth/tenth: 25%.
 * Later completions earn no quest XP. Server daily allowances apply afterward.
 */
export function getQuestXPMultiplier(questPosition: number): number {
  if (questPosition <= 4) return 1;
  if (questPosition <= 6) return 0.75;
  if (questPosition <= 8) return 0.5;
  if (questPosition <= 10) return 0.25;
  return 0;
}

/**
 * Get effective quest XP with position-based multiplier applied
 */
export function getEffectiveQuestXP(difficulty: Difficulty, questPosition: number): number {
  const baseXP = getQuestXP(difficulty);
  const multiplier = getQuestXPMultiplier(questPosition);
  return Math.round(baseXP * multiplier);
}

export const QUEST_DAILY_XP_CAP = 150;
export const RESIST_XP_REWARDS = { SUCCESS: 15, DAILY_SUCCESS_CAP: 3 } as const;
export function getCampaignCompletionXP(completedMilestones: number): number {
  return Math.min(EPIC_XP_REWARDS.MAX_COMPLETION,
    Math.max(0, Math.floor(completedMilestones)) * EPIC_XP_REWARDS.PER_COMPLETED_MILESTONE);
}

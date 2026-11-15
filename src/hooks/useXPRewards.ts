import { useCompanion, XP_REWARDS } from "@/hooks/useCompanion";
import { useXPToast } from "@/contexts/XPContext";
import { useCompanionAttributes } from "@/hooks/useCompanionAttributes";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { logger } from "@/utils/logger";
import { useStreakMultiplier } from "@/hooks/useStreakMultiplier";
import {
  FOCUS_XP_REWARDS,
  SUBTASK_XP_REWARDS,
  PRIORITY_XP_REWARDS,
  INBOX_XP_REWARDS,
  PRODUCTIVITY_XP_REWARDS,
  SCHEDULING_XP_REWARDS,
  MILESTONE_XP_REWARDS,
} from "@/config/xpRewards";

type XPEventMetadata = Record<string, string | number | boolean | undefined>;
const REPEATABLE_STREAK_EVENTS = new Set(["task_complete", "habit_complete", "focus_session"]);

type PepTalkAwardResult = {
  xpAwarded: number;
  capApplied: boolean;
  nextThreshold: number | null;
  shouldEvolve: boolean;
  duplicate: boolean;
};

// Helper to mark user as active (resets companion decay)
const markUserActive = async () => {
  const { error } = await supabase.rpc("mark_companion_active");
  if (error) {
    throw error;
  }
};

const getLocalDateStamp = () => new Date().toLocaleDateString("en-CA");

/**
 * Centralized XP reward system
 * Use these helpers instead of hard-coding XP values across components
 */
export const useXPRewards = () => {
  const { user } = useAuth();
  const { companion, awardXP } = useCompanion();
  const { showXPToast } = useXPToast();
  const queryClient = useQueryClient();
  const { multiplier: streakMultiplier } = useStreakMultiplier();
  const {
    awardDisciplineForHabitCompletion,
    awardWisdomForHabitLearning,
    awardAlignmentForMorningCheckIn,
    awardAlignmentForEveningReflection,
    updateWisdomFromLearning,
    updateFromStreakMilestone,
  } = useCompanionAttributes();
  const applyStreakMultiplier = (baseAmount: number, eventType: string) => {
    if (!REPEATABLE_STREAK_EVENTS.has(eventType)) return baseAmount;
    const normalizedMultiplier = streakMultiplier ?? 1;
    return Math.round(baseAmount * normalizedMultiplier);
  };

  const createIdempotencyKey = (eventType: string, metadata?: XPEventMetadata) => {
    const metadataDigest = metadata
      ? Object.entries(metadata)
          .filter(([, value]) => value !== undefined)
          .map(([key, value]) => `${key}:${String(value)}`)
          .sort()
          .join("|")
      : "none";
    const randomPart = typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    return `${eventType}:${metadataDigest}:${randomPart}`;
  };

  const awardXPEvent = (
    eventType: string,
    xpAmount: number,
    metadata?: XPEventMetadata,
    idempotencyKey?: string,
  ) => {
    awardXP.mutate({
      eventType,
      xpAmount,
      metadata,
      idempotencyKey: idempotencyKey ?? createIdempotencyKey(eventType, metadata),
    });
  };

  const awardXPEventAsync = (
    eventType: string,
    xpAmount: number,
    metadata?: XPEventMetadata,
    idempotencyKey?: string,
  ) => {
    return awardXP.mutateAsync({
      eventType,
      xpAmount,
      metadata,
      idempotencyKey: idempotencyKey ?? createIdempotencyKey(eventType, metadata),
    });
  };

  const awardHabitCompletion = async (options?: { habitId?: string; date?: string }) => {
    if (!companion || awardXP.isPending) return;
    
    try {
      // Mark user as active (resets companion decay)
      if (user?.id) {
        markUserActive().then(() => {
          queryClient.invalidateQueries({ queryKey: ['companion-health'] });
        });
      }
      
      const reward = applyStreakMultiplier(XP_REWARDS.HABIT_COMPLETE, "habit_complete");
      const date = options?.date ?? getLocalDateStamp();
      const result = await awardXPEventAsync("habit_complete", reward, {
        habit_id: options?.habitId,
        local_date: date,
      }, options?.habitId ? `habit:${options.habitId}:${date}` : undefined);
      if (result?.xpAwarded > 0) showXPToast(result.xpAwarded, "Habit Completed!");
      
      // Update attributes in background without waiting - verify companion exists at call time
      const companionId = companion.id;
      if (companionId) {
        if (options?.habitId && options.date) {
          awardWisdomForHabitLearning({
            companionId,
            habitId: options.habitId,
            date: options.date,
          }).catch(err => {
            logger.error('Wisdom update failed:', err);
          });
          awardDisciplineForHabitCompletion({
            companionId,
            habitId: options.habitId,
            date: options.date,
          }).catch(err => {
            logger.error('Discipline update failed:', err);
          });
        } else {
          updateWisdomFromLearning(companionId).catch(err => {
            logger.error('Wisdom update failed:', err);
          });
        }
      }
    } catch (error) {
      logger.error('Error awarding habit completion:', error);
    }
  };

  const awardAllHabitsComplete = async () => {
    if (!companion) return;
    const reward = XP_REWARDS.ALL_HABITS_COMPLETE;
    const date = getLocalDateStamp();
    const result = await awardXPEventAsync("all_habits_complete", reward,
      { local_date: date }, `all-habits:${date}`);
    if (result?.xpAwarded > 0) showXPToast(result.xpAwarded, "All Habits Complete!");
  };

  const awardChallengeCompletion = () => {
    if (!companion) return;
    
    // Mark user as active (resets companion decay)
    if (user?.id) {
      markUserActive().then(() => {
        queryClient.invalidateQueries({ queryKey: ['companion-health'] });
      });
    }
    
    const reward = XP_REWARDS.CHALLENGE_COMPLETE;
    showXPToast(reward, "Challenge Complete!");
    awardXPEvent("challenge_complete", reward);
  };

  const awardWeeklyChallengeCompletion = () => {
    if (!companion) return;
    
    // Mark user as active (resets companion decay)
    if (user?.id) {
      markUserActive().then(() => {
        queryClient.invalidateQueries({ queryKey: ['companion-health'] });
      });
    }
    
    const reward = XP_REWARDS.WEEKLY_CHALLENGE;
    showXPToast(reward, "Weekly Challenge Done!");
    awardXPEvent("weekly_challenge", reward);
  };

  const awardPepTalkListenedAsync = async (
    metadata?: Record<string, string | number | boolean | undefined>,
  ): Promise<PepTalkAwardResult | null> => {
    const reward = XP_REWARDS.PEP_TALK_LISTEN;
    const result = await awardXPEventAsync("pep_talk_listen", reward, metadata);

    if (!result) {
      return null;
    }

    if (result.xpAwarded > 0) {
      showXPToast(result.xpAwarded, "Pep Talk Listened!");
    }

    return {
      xpAwarded: result.xpAwarded,
      capApplied: result.capApplied,
      nextThreshold: result.nextThreshold,
      shouldEvolve: result.shouldEvolve,
      duplicate: result.xpAwarded === 0,
    };
  };

  const awardPepTalkListened = (metadata?: Record<string, string | number | boolean | undefined>) => {
    void awardPepTalkListenedAsync(metadata).catch((error) => {
      logger.error('Error awarding pep talk listen:', error);
    });
  };

  const awardCheckInComplete = async () => {
    if (!companion || awardXP.isPending) return;

    try {
      // Mark user as active (resets companion decay)
      if (user?.id) {
        markUserActive().then(() => {
          queryClient.invalidateQueries({ queryKey: ['companion-health'] });
        });
      }
      
      const reward = XP_REWARDS.CHECK_IN;
      showXPToast(reward, "Check-In Complete!");
      awardXPEvent("check_in", reward);
      
      // Update attributes in background without waiting - verify companion exists at call time
      const companionId = companion.id;
      if (companionId) {
        awardAlignmentForMorningCheckIn({
          companionId,
          date: getLocalDateStamp(),
        }).catch(err => {
          logger.error('Alignment update failed:', err);
        });
      }
    } catch (error) {
      logger.error('Error awarding check-in:', error);
    }
  };

  const awardStreakMilestone = async (milestone: number) => {
    if (!companion || awardXP.isPending) return;
    
    try {
      const reward = XP_REWARDS.STREAK_MILESTONE;
      showXPToast(reward, `${milestone} Day Streak!`);
      awardXPEvent("streak_milestone", reward, { milestone });
      
      // Update soul in background without waiting - verify companion exists at call time
      const companionId = companion.id;
      if (companionId) {
        updateFromStreakMilestone({
          companionId,
          streakDays: milestone,
        }).catch(err => logger.error('Discipline streak update failed:', err));
        
        // Create streak memory for significant milestones (7, 30, 100 days)
        if (milestone === 7 || milestone === 30 || milestone === 100) {
          const today = new Date().toISOString().split('T')[0];
          supabase.from('companion_memories').insert({
            user_id: user?.id,
            companion_id: companionId,
            memory_type: 'streak',
            memory_date: today,
            memory_context: {
              title: `${milestone}-Day Streak`,
              description: `${milestone} days of dedication and growth together.`,
              emotion: milestone >= 30 ? 'joy' : 'pride',
              details: { streakDays: milestone },
            },
            referenced_count: 0,
          }).then(({ error }) => {
            if (error) logger.error('Failed to create streak memory:', error);
          });
        }
      }
    } catch (error) {
      logger.error('Error awarding streak milestone:', error);
    }
  };

  const awardReflectionComplete = async () => {
    if (!companion || awardXP.isPending) return;
    
    try {
      const reward = XP_REWARDS.EVENING_REFLECTION;
      showXPToast(reward, "Reflection Saved!");
      awardXPEvent("evening_reflection", reward);
      
      // Update soul in background without waiting - verify companion exists at call time
      const companionId = companion.id;
      if (companionId) {
        awardAlignmentForEveningReflection({
          companionId,
          date: getLocalDateStamp(),
        }).catch(err =>
          logger.error('Alignment update failed:', err)
        );
      }
    } catch (error) {
      logger.error('Error awarding reflection:', error);
    }
  };

  const awardQuoteShared = () => {
    if (!companion) return;
    const reward = XP_REWARDS.PEP_TALK_LISTEN;
    showXPToast(reward, "Quote Shared!");
    awardXPEvent("quote_shared", reward);
  };

  // ============================================
  // Focus Session XP Rewards (Pomodoro with daily cap)
  // ============================================
  
  const awardFocusSessionComplete = (isPerfect: boolean = false, isUnderCap: boolean = true) => {
    if (!companion || awardXP.isPending) return;

    let baseReward: number;
    let label: string;

    if (isUnderCap) {
      baseReward = FOCUS_XP_REWARDS.SESSION_COMPLETE;
      label = "Focus Session Complete!";

      // Add perfect focus bonus if no distractions
      if (isPerfect) {
        baseReward += FOCUS_XP_REWARDS.PERFECT_FOCUS_BONUS;
        label = "Perfect Focus! 🎯";
      }
    } else {
      baseReward = FOCUS_XP_REWARDS.CAPPED_SESSION_XP;
      label = isPerfect ? "Bonus Focus! 🎯" : "Bonus Focus Session!";
    }

    const reward = applyStreakMultiplier(baseReward, "focus_session");
    showXPToast(reward, label);
    awardXPEvent("focus_session", reward, { isPerfect, isUnderCap });
  };

  // ============================================
  // NEW: Subtask XP Rewards
  // ============================================

  const awardSubtaskComplete = () => {
    if (!companion) return;
    const reward = SUBTASK_XP_REWARDS.SUBTASK_COMPLETE;
    showXPToast(reward, "Subtask Done!");
    awardXPEvent("subtask_complete", reward);
  };

  const awardAllSubtasksComplete = () => {
    if (!companion) return;
    const reward = SUBTASK_XP_REWARDS.ALL_SUBTASKS_BONUS;
    showXPToast(reward, "All Subtasks Complete! 🎉");
    awardXPEvent("all_subtasks_complete", reward);
  };

  // ============================================
  // NEW: Priority System XP Rewards
  // ============================================

  const awardTopThreeComplete = () => {
    if (!companion) return;
    const reward = PRIORITY_XP_REWARDS.TOP_THREE_COMPLETE;
    showXPToast(reward, "Top 3 Task Done! 🎯");
    awardXPEvent("top_three_complete", reward);
  };

  const awardAllTopThreeComplete = () => {
    if (!companion) return;
    const reward = PRIORITY_XP_REWARDS.ALL_TOP_THREE_BONUS;
    showXPToast(reward, "All Top 3 Complete! 🏆");
    awardXPEvent("all_top_three_complete", reward);
  };

  const awardUrgentTaskComplete = () => {
    if (!companion) return;
    const reward = PRIORITY_XP_REWARDS.URGENT_IMPORTANT;
    showXPToast(reward, "Urgent Task Done!");
    awardXPEvent("urgent_task_complete", reward);
  };

  // ============================================
  // NEW: Inbox XP Rewards
  // ============================================

  const awardInboxProcessed = () => {
    if (!companion) return;
    const reward = INBOX_XP_REWARDS.PROCESS_INBOX;
    // Silent - no toast for small XP
    awardXPEvent("inbox_processed", reward);
  };

  const awardInboxZero = () => {
    if (!companion) return;
    const reward = INBOX_XP_REWARDS.INBOX_ZERO;
    showXPToast(reward, "Inbox Zero! 📭");
    awardXPEvent("inbox_zero", reward);
  };

  const awardVoiceCapture = () => {
    if (!companion) return;
    const reward = INBOX_XP_REWARDS.VOICE_CAPTURE;
    // Silent - no toast for small XP
    awardXPEvent("voice_capture", reward);
  };

  // ============================================
  // NEW: Productivity XP Rewards
  // ============================================

  const awardWeeklyReview = () => {
    if (!companion) return;
    const reward = PRODUCTIVITY_XP_REWARDS.WEEKLY_REVIEW;
    showXPToast(reward, "Weekly Review Complete! 📊");
    awardXPEvent("weekly_review", reward);
  };

  const awardDailyReview = () => {
    if (!companion) return;
    const reward = PRODUCTIVITY_XP_REWARDS.DAILY_REVIEW;
    showXPToast(reward, "Daily Review Done!");
    awardXPEvent("daily_review", reward);
  };

  const awardHighProductivityDay = () => {
    if (!companion) return;
    const reward = PRODUCTIVITY_XP_REWARDS.HIGH_PRODUCTIVITY_DAY;
    showXPToast(reward, "Productive Day! 📈");
    awardXPEvent("high_productivity_day", reward);
  };

  const awardPerfectDay = () => {
    if (!companion) return;
    const reward = PRODUCTIVITY_XP_REWARDS.PERFECT_DAY;
    showXPToast(reward, "Perfect Day! ⭐");
    awardXPEvent("perfect_day", reward);
  };

  // ============================================
  // NEW: Scheduling XP Rewards
  // ============================================

  const awardOnTimeCompletion = () => {
    if (!companion) return;
    const reward = SCHEDULING_XP_REWARDS.ON_TIME_COMPLETION;
    // Silent - no toast for small XP
    awardXPEvent("on_time_completion", reward);
  };

  const awardContextMatch = () => {
    if (!companion) return;
    const reward = SCHEDULING_XP_REWARDS.CONTEXT_MATCH;
    // Silent - no toast for small XP
    awardXPEvent("context_match", reward);
  };

  // ============================================
  // NEW: Milestone XP Rewards
  // ============================================

  const awardMilestoneComplete = (milestoneId: string, isPostcardMilestone: boolean = false) => {
    if (!companion || awardXP.isPending) return;

    const baseReward = isPostcardMilestone
      ? MILESTONE_XP_REWARDS.POSTCARD
      : MILESTONE_XP_REWARDS.REGULAR;
    const reward = baseReward;
    const label = isPostcardMilestone ? "Celebration Milestone!" : "Milestone Complete!";

    void awardCustomXP(reward, isPostcardMilestone ? "postcard_milestone" : "milestone_complete",
      label, { milestone_id: milestoneId }, `milestone:${milestoneId}`)
      .catch(error => logger.error('Error awarding milestone:', error));
  };

  const awardPhaseComplete = (epicId: string, phaseName: string) => {
    if (!companion || awardXP.isPending) return;
    const reward = MILESTONE_XP_REWARDS.PHASE_COMPLETE;
    void awardCustomXP(reward, "phase_complete", `Phase Complete: ${phaseName}!`,
      { epic_id: epicId, phaseName }, `phase_complete:${epicId}:${phaseName}`)
      .catch(error => logger.error('Error awarding phase:', error));
  };

  const awardEpicComplete = (epicId: string, epicTitle: string) => {
    if (!companion || awardXP.isPending) return;
    const reward = MILESTONE_XP_REWARDS.EPIC_COMPLETE;
    void awardCustomXP(reward, "epic_complete", "Campaign Complete! 🏆",
      { epic_id: epicId, epicTitle }, `epic_complete:${epicId}`)
      .catch(error => logger.error('Error awarding campaign:', error));
    
    // Create epic complete memory (non-blocking)
    const companionId = companion.id;
    if (companionId && user?.id) {
      const today = new Date().toISOString().split('T')[0];
      supabase.from('companion_memories').insert({
        user_id: user.id,
        companion_id: companionId,
        memory_type: 'epic_complete',
        memory_date: today,
        memory_context: {
          title: 'Epic Complete',
          description: `We conquered "${epicTitle}" together!`,
          emotion: 'pride',
          details: { epicTitle },
        },
        referenced_count: 0,
      }).then(({ error }) => {
        if (error) logger.error('Failed to create epic memory:', error);
      });
    }
  };

  const awardCustomXP = async (
    xpAmount: number,
    eventType: string,
    displayReason?: string,
    metadata?: XPEventMetadata,
    idempotencyKey?: string,
  ) => {
    // The mutation resolves the authenticated companion if its cache is cold.
    // Concurrent completions must reach the idempotent writer, not be dropped.
    const effectiveAmount = applyStreakMultiplier(xpAmount, eventType);

    try {
      const result = await awardXPEventAsync(eventType, effectiveAmount, metadata, idempotencyKey);
      if (displayReason && result?.xpAwarded > 0) {
        showXPToast(result.xpAwarded, displayReason);
      }
      return result;
    } catch (error) {
      logger.error('Error awarding custom XP:', error);
      throw error;
    }
  };

  return {
    companionId: companion?.user_id === user?.id ? companion?.id : undefined,
    // Primary XP awards matching your spec
    awardHabitCompletion,
    awardAllHabitsComplete,
    awardChallengeCompletion,
    awardWeeklyChallengeCompletion,
    awardPepTalkListened,
    awardPepTalkListenedAsync,
    awardCheckInComplete,
    
    // Additional XP awards
    awardStreakMilestone,
    awardReflectionComplete,
    awardQuoteShared,
    awardCustomXP,
    
    // Focus Session rewards
    awardFocusSessionComplete,
    
    // NEW: Subtask rewards
    awardSubtaskComplete,
    awardAllSubtasksComplete,
    
    // NEW: Priority rewards
    awardTopThreeComplete,
    awardAllTopThreeComplete,
    awardUrgentTaskComplete,
    
    // NEW: Inbox rewards
    awardInboxProcessed,
    awardInboxZero,
    awardVoiceCapture,
    
    // NEW: Productivity rewards
    awardWeeklyReview,
    awardDailyReview,
    awardHighProductivityDay,
    awardPerfectDay,
    
    // NEW: Scheduling rewards
    awardOnTimeCompletion,
    awardContextMatch,
    
    // NEW: Milestone rewards
    awardMilestoneComplete,
    awardPhaseComplete,
    awardEpicComplete,
    
    // Legacy aliases (for backward compatibility)
    awardCheckIn: awardCheckInComplete,
    awardChallengeComplete: awardChallengeCompletion,
    awardWeeklyChallenge: awardWeeklyChallengeCompletion,
    awardPepTalkListen: awardPepTalkListened,
    
    // XP constants for display
    XP_REWARDS,
    FOCUS_XP_REWARDS,
    SUBTASK_XP_REWARDS,
    PRIORITY_XP_REWARDS,
    INBOX_XP_REWARDS,
    PRODUCTIVITY_XP_REWARDS,
    SCHEDULING_XP_REWARDS,
    MILESTONE_XP_REWARDS,
  };
};

import { useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useCompanionMotionSafe } from "@/contexts/CompanionMotionContext";
import { type SourceSystem, type MomentType, type ContextTag, DEFAULT_MOMENT_TYPE } from "@/config/reactionPools";

interface TriggerOptions { momentType?: MomentType; contextTags?: ContextTag[]; force?: boolean }
export const useLivingCompanion = () => {
  const { user } = useAuth();
  const { triggerEvent } = useCompanionMotionSafe();
  const triggerReaction = useCallback(async (source: SourceSystem, options: TriggerOptions = {}): Promise<boolean> => {
    if (!user?.id) return false;
    const moment = options.momentType ?? DEFAULT_MOMENT_TYPE;
    triggerEvent({
      type: source === "ritual" || moment === "breakthrough" ? "streak" : "quest_complete",
      intensity: moment === "breakthrough" ? "heroic" : "medium",
      reason: "Activity celebration",
    });
    return true;
  }, [triggerEvent, user?.id]);
  const isLateNight = useCallback(() => { const hour = new Date().getHours(); return hour >= 23 || hour < 4; }, []);
  const triggerResistVictory = useCallback(() => triggerReaction("resist", { momentType: "urge_defeated" }), [triggerReaction]);
  const triggerPomodoroComplete = useCallback(async (durationMinutes: number) => durationMinutes >= 15
    ? triggerReaction("pomodoro", { momentType: "focus_proof" }) : false, [triggerReaction]);
  const triggerComeback = useCallback(() => triggerReaction("quest", { momentType: "comeback" }), [triggerReaction]);
  return { triggerReaction, triggerResistVictory, triggerPomodoroComplete, triggerComeback, isLateNight };
};
export const useLivingCompanionSafe = useLivingCompanion;

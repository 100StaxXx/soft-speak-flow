import { useCallback } from "react";
import { useCompanionMotionSafe } from "@/contexts/CompanionMotionContext";
import { toast } from "@/components/ui/sonner";
import type { CompanionTalkPopupAction } from "@/types/companionTalkPopup";
import type { CompletionFeedbackEvent } from "@/types/completionFeedback";

export const useCompletionFeedback = () => {
  const { triggerEvent } = useCompanionMotionSafe();
  const triggerCompletionFeedback = useCallback(async (
    event: CompletionFeedbackEvent,
    options?: { action?: CompanionTalkPopupAction | null },
  ) => {
    if (!event.taskId || !event.taskTitle) return;
    triggerEvent({
      type: event.habitSourceId || event.completionSource === "ritual" ? "streak" : "quest_complete",
      intensity: "medium", reason: "Completed activity",
    });
    // Undo remains available as an app notification, not a quote from the pet.
    if (options?.action) {
      toast.success("Quest complete", {
        description: event.taskTitle,
        action: { label: options.action.label, onClick: options.action.onSelect },
      });
    }
  }, [triggerEvent]);
  return { triggerCompletionFeedback };
};

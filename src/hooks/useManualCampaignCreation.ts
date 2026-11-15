import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { saveManualCampaign } from "@/services/manualCampaign";
import type { ManualCampaignInput } from "@/features/epics/manualCampaign";
import { dispatchPlannerSyncFinished, withPlannerRemoteSyncLock } from "@/utils/plannerSync";
import { upsertPlannerRecord, upsertPlannerRecords } from "@/utils/plannerLocalStore";

export function useManualCampaignCreation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: ManualCampaignInput) => {
      if (!user?.id) throw new Error("Sign in before saving your campaign.");
      if (!navigator.onLine) throw new Error("Reconnect to save your campaign. Your draft is kept on this device.");
      return withPlannerRemoteSyncLock(user.id, async () => {
        const result = await saveManualCampaign(input);
        // Idempotent server save makes a retry safe even if local persistence fails.
        await upsertPlannerRecord("epics", { ...result.epic, epic_habits: [] });
        await upsertPlannerRecords("daily_tasks", result.tasks.map(task => ({ ...task, epic_title: result.epic.title })));
        return result;
      });
    },
    onSuccess: () => {
      for (const key of ["epics", "daily-tasks", "calendar-tasks", "user-ai-context", "manual-campaign-tasks", "daily-plan-optimization"]) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
      dispatchPlannerSyncFinished();
      window.dispatchEvent(new CustomEvent("campaign-created"));
    },
  });
}

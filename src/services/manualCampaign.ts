import { supabase } from "@/integrations/supabase/client";
import type { ManualCampaignInput } from "@/features/epics/manualCampaign";
import type { DailyTask } from "@/services/dailyTasksRemote";
import type { EpicRecord } from "@/hooks/epicsQuery";

export async function saveManualCampaign(input: ManualCampaignInput): Promise<{ epic: EpicRecord; tasks: DailyTask[] }> {
  const { data, error } = await supabase.rpc(input.milestones?.length ? "create_manual_campaign_with_milestones" : "create_manual_campaign", { p_plan: input });
  if (error) throw error;
  if (!data || typeof data !== "object" || Array.isArray(data) || !data.epic || !Array.isArray(data.tasks)) {
    throw new Error("The campaign save could not be confirmed. Your draft is safe. Please retry.");
  }
  return data as unknown as { epic: EpicRecord; tasks: DailyTask[] };
}

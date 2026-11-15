import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { getLocalHabitCompletions, upsertPlannerRecords, removePlannerRecords } from "@/utils/plannerLocalStore";
import { getPendingActionCount } from "@/utils/offlineStorage";
import { PLANNER_SYNC_EVENT, withPlannerRemoteSyncLock } from "@/utils/plannerSync";
import type { RitualCompletion } from "@/utils/ritualPlan";
import type { HabitCompletion } from "@/features/habits/types";

/** Shared across all goal cards; never mistake unavailable history for missed days. */
export function useRitualHistory(enabled = true) {
  const { user } = useAuth();
  const client = useQueryClient();
  const key = ["ritual-history", user?.id] as const;
  const query = useQuery({
    queryKey: key, enabled: enabled && !!user, staleTime: 30_000, networkMode: "always", retry: 1,
    queryFn: async ({ signal }) => {
      if (!user) return { completions: [], ready: false };
      return withPlannerRemoteSyncLock(user.id, async () => {
      const local = await getLocalHabitCompletions<HabitCompletion>(user.id);
      const previous = client.getQueryData<{ completions: HabitCompletion[]; ready: boolean }>(key);
      if (await getPendingActionCount() > 0 || !navigator.onLine) return { completions: local, ready: previous?.ready ?? false };
      const from = format(addDays(new Date(), -15), "yyyy-MM-dd");
      const data: HabitCompletion[] = [];
      for (let offset = 0; ; offset += 500) {
        const page = await supabase.from("habit_completions").select("*").eq("user_id", user.id)
          .gte("date", from).order("id").range(offset, offset + 499).abortSignal(signal);
        if (page.error) throw page.error;
        data.push(...(page.data ?? []) as HabitCompletion[]);
        if ((page.data?.length ?? 0) < 500) break;
      }
      if (await getPendingActionCount() > 0) return { completions: await getLocalHabitCompletions<HabitCompletion>(user.id), ready: previous?.ready ?? false };
      const remoteIds = new Set((data ?? []).map(row => row.id));
      await removePlannerRecords("habit_completions", local.filter(row => row.date >= from && !remoteIds.has(row.id)).map(row => row.id));
      await upsertPlannerRecords("habit_completions", data ?? []);
      const outcomes: RitualCompletion[] = [];
      for (let offset=0;;offset+=500) {
        const page=await supabase.from("daily_tasks").select("habit_source_id,task_date,session_outcome")
          .eq("user_id",user.id).gte("task_date",from).in("session_outcome",["skipped","partial","moved"])
          .order("id").range(offset,offset+499).abortSignal(signal);
        if (page.error) throw page.error;
        for (const row of page.data ?? []) {
          if (row.habit_source_id && row.task_date && (row.session_outcome==="skipped" || row.session_outcome==="partial" || row.session_outcome==="moved")) {
            outcomes.push({habit_id:row.habit_source_id,date:row.task_date,completed_at:null,outcome:row.session_outcome});
          }
        }
        if ((page.data?.length ?? 0)<500) break;
      }
      return { completions: [...data,...outcomes], ready: true };
      });
    },
  });
  useEffect(() => {
    if (!enabled) return;
    const refresh = () => void client.invalidateQueries({ queryKey: ["ritual-history", user?.id] });
    window.addEventListener(PLANNER_SYNC_EVENT, refresh);
    return () => window.removeEventListener(PLANNER_SYNC_EVENT, refresh);
  }, [client, enabled, user?.id]);
  return { completions: query.data?.completions ?? [], historyReady: query.data?.ready === true && !query.isError, isLoading: query.isLoading, error: query.error, refetch: query.refetch };
}

import { supabase } from "@/integrations/supabase/client";
import { canonicalScheduleChange } from "@/utils/zonedQuest";
import type { DailyTask } from "./dailyTasksRemote";

export async function movePlannerSession(task: DailyTask, date: string) {
  const from = task.schedule_source_date ?? task.task_date;
  if (!from) throw new Error("This session has no scheduled date.");
  const { task_date: to } = canonicalScheduleChange(task, { task_date: date });
  const { error } = await supabase.rpc("cosmiq_move_session", { p_id: task.id, p_from: from, p_to: to }).abortSignal(AbortSignal.timeout(20000));
  if (!error) return;
  if (error.message === "Session date occupied" || error.code === "23505") {
    throw new Error("There’s already a session on that date. Choose another day.");
  }
  if (error.message === "Session changed" || error.message === "Session unavailable") {
    throw new Error("This session has changed. Refresh your planner before moving it.");
  }
  throw new Error("Couldn’t confirm the move. Check your connection and refresh your planner.");
}

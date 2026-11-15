import { groupTaskItems, TASK_ITEM_FIELDS, type TaskItemRow } from "@/shared/taskItems";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { Check, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { getAllLocalTasksForUser } from "@/utils/plannerLocalStore";
import type { DailyTask } from "@/services/dailyTasksRemote";

export function ManualCampaignTasks({ epicId, progress }: { epicId: string; progress: number }) {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["manual-campaign-tasks", user?.id, epicId, progress], enabled: Boolean(user?.id),
    queryFn: async () => {
      if (!navigator.onLine) return (await getAllLocalTasksForUser<DailyTask>(user!.id)).filter(task => task.epic_id === epicId).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
      const { data, error } = await supabase.from("daily_tasks").select(`${TASK_ITEM_FIELDS},task_date,completed,sort_order`).eq("epic_id", epicId).eq("user_id", user!.id).order("sort_order");
      if (error) throw error;
      return data;
    },
  });
  const groups = groupTaskItems<TaskItemRow & Pick<DailyTask,"task_date"|"completed">>(query.data ?? []);
  return <details className="mb-3 rounded-2xl border border-white/10 bg-white/5 p-3">
    <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Your tasks{query.data ? ` · ${groups.filter(group => group.every(task => task.completed)).length}/${groups.length}` : ""}</summary>
    {query.isLoading && <p className="py-2 text-sm text-muted-foreground">Loading tasks…</p>}
    {query.isError && <button className="min-h-11 text-sm underline" onClick={() => { void query.refetch(); }}>Couldn’t load tasks. Try again</button>}
    <ol className="space-y-1">{groups.map(group => {
      const task = group.find(t => !t.completed) ?? group[0];
      return <li key={group[0].id}>
      <Link to={`/journeys?taskId=${encodeURIComponent(task.id)}`} className="flex min-h-12 items-center gap-2 rounded-xl px-2 py-2 hover:bg-white/5">
        {task.completed && <Check className="h-4 w-4 shrink-0 text-emerald-300" />}
        <span className="min-w-0 flex-1"><span className={task.completed ? "line-through text-muted-foreground" : ""}>{task.task_text}</span>
          <span className="block text-xs text-muted-foreground">{group.length > 1 && `${group.filter(t=>t.completed).length}/${group.length} dates complete · `}{task.task_date ? format(parseISO(task.task_date), "MMM d, yyyy") : "Inbox"}{task.scheduled_time ? ` at ${task.scheduled_time.slice(0, 5)}` : ""}{task.estimated_duration ? ` · ${task.estimated_duration} min` : ""}</span>
        </span><ChevronRight className="h-4 w-4 shrink-0" />
      </Link>
      {group.length > 1 && <details className="px-2 text-sm">
        <summary className="cursor-pointer py-2">View dates</summary>
        <ul>{group.map(row => <li key={row.id}><Link className="block py-2" to={`/journeys?taskId=${encodeURIComponent(row.id)}`}>
          {row.task_date ? format(parseISO(row.task_date),"MMM d, yyyy") : "Inbox"} · {row.completed ? "Complete" : "Open"}
        </Link></li>)}</ul>
      </details>}
    </li>;})}</ol>
  </details>;
}

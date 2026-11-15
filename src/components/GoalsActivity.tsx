import { useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useAccountPreference } from "@/hooks/useAccountPreference";
import { useNavigate } from "react-router-dom";
import { QuestInboxSection } from "@/components/QuestInboxSection";
import { useTasksQuery } from "@/hooks/useTasksQuery";
import { useInboxTasks } from "@/hooks/useInboxTasks";
import { useProfile } from "@/hooks/useProfile";
import { useStreakMultiplier } from "@/hooks/useStreakMultiplier";
import { getEffectiveMissionDate } from "@/utils/timezone";

/** Goal progress belongs here; Calendar remains focused on scheduling. */
export function GoalsActivity() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { profile } = useProfile();
  const missionDate = getEffectiveMissionDate(profile?.timezone ?? undefined);
  const today = useMemo(() => new Date(`${missionDate}T12:00:00`), [missionDate]);
  const { tasks, completedCount, totalCount } = useTasksQuery(today);
  const { currentStreak } = useStreakMultiplier();
  const { inboxTasks, isLoading, toggleInboxTask, deleteInboxTask } = useInboxTasks();
  const [expanded, setExpanded] = useAccountPreference(user?.id, "inbox-expanded", true, [true, false]);

  return (
    <div className="mb-6 space-y-5" data-testid="goals-activity">
      <section aria-label="Your progress" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
        <span>{completedCount} of {totalCount} quests complete today</span>
        <span>{currentStreak} day streak</span>
      </section>
      {!!tasks?.length && <section className="space-y-2" aria-label="Current quests">
        <h3 className="font-semibold">Current quests</h3>
        {tasks.slice(0, 6).map(task => <button key={task.id} className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-white/10 p-3 text-left text-sm" onClick={() => navigate(`/journeys?taskId=${encodeURIComponent(task.id)}`)}>
          <span aria-label={task.completed ? "Complete" : "Open"}>{task.completed ? "✓" : "○"}</span><span className={task.completed ? "text-muted-foreground" : ""}>{task.task_text}</span>
        </button>)}
        <button className="text-sm text-primary" onClick={() => navigate("/journeys")}>View today and upcoming quests</button>
      </section>}
      <QuestInboxSection
        tasks={inboxTasks}
        isLoading={isLoading}
        isExpanded={expanded}
        onExpandedChange={setExpanded}
        onAddQuest={() => navigate("/journeys", {
          state: { journeysCreateQuestRequest: { id: crypto.randomUUID(), destination: "inbox" } },
        })}
        onToggleQuest={(taskId, completed) => toggleInboxTask({ taskId, completed })}
        onEditQuest={(task) => navigate(`/journeys?taskId=${encodeURIComponent(task.id)}`)}
        onDeleteQuest={(taskId) => { deleteInboxTask(taskId); }}
      />
    </div>
  );
}

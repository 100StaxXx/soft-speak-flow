import { calendarZonedDate } from '../../supabase/functions/_shared/calendarTime';
export interface TaskCompletionDisciplineAwardInput {
  taskId: string;
  taskDate: string;
  habitSourceId: string | null;
  scheduledTime: string | null;
  completedAt: Date;
  estimatedDuration?: number | null;
  scheduleTimezone?: string | null;
}

export type TaskCompletionDisciplineAward =
  | { kind: "habit_complete"; habitId: string; date: string }
  | { kind: "planned_task_on_time"; taskId: string }
  | null;

export const isTaskCompletionOnTime = (
  scheduledTime: string | null,
  completedAt: Date,
  schedule?: {taskDate?: string | null; estimatedDuration?: number | null; scheduleTimezone?: string | null},
): boolean | null => {
  if (!scheduledTime) return null;
  const zone = schedule?.scheduleTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const date = schedule?.taskDate || `${completedAt.getFullYear()}-${String(completedAt.getMonth()+1).padStart(2,'0')}-${String(completedAt.getDate()).padStart(2,'0')}`;
  try {
    const start = calendarZonedDate(date, scheduledTime.slice(0,5), zone).getTime();
    const duration = schedule?.estimatedDuration;
    if (duration != null && (!Number.isFinite(duration) || duration < 0)) return null;
    // Completing during the planned task, or within an hour of its end, counts.
    // Use full instants so long and overnight quests do not lose their credit.
    const end = start + (duration ?? 0) * 60000;
    return completedAt.getTime() >= start && completedAt.getTime() <= end + 60 * 60000;
  } catch { return null; }
};

export const getTaskCompletionDisciplineAward = ({
  taskId,
  taskDate,
  habitSourceId,
  scheduledTime,
  completedAt,
  estimatedDuration,
  scheduleTimezone,
}: TaskCompletionDisciplineAwardInput): TaskCompletionDisciplineAward => {
  if (habitSourceId) {
    return {
      kind: "habit_complete",
      habitId: habitSourceId,
      date: taskDate,
    };
  }

  if (isTaskCompletionOnTime(scheduledTime, completedAt, {taskDate, estimatedDuration, scheduleTimezone})) {
    return {
      kind: "planned_task_on_time",
      taskId,
    };
  }

  return null;
};

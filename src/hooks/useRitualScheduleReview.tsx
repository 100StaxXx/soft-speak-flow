import { useAuth } from "@/hooks/useAuth";
import { useCalendarIntegrations } from "@/hooks/useCalendarIntegrations";
import { useQuestScheduleGuard } from "@/hooks/useQuestScheduleGuard";
import { getEffectiveMissionDate } from "@/utils/timezone";
import type { QuestRecurrenceRule } from "@/utils/questRecurrence";

export function useRitualScheduleReview(enabled: boolean, habitId?: string) {
  const { user } = useAuth();
  const { connections, settings, isLoading, hasLoadError } = useCalendarIntegrations({ enabled });
  const { checkSchedule, conflictDialog } = useQuestScheduleGuard({
    userId: enabled ? user?.id ?? "" : "", scopeKey: `ritual:${habitId}:${enabled}`,
    connections, visibleCalendars: settings?.visible_calendars,
    calendarsLoading: isLoading || hasLoadError, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    cachedTasks: [], cachedEvents: [], excludedEventKeys: new Set(),
  });
  const review = async ({ title, time, duration, habitId: id, ...recurrence }: QuestRecurrenceRule & { title: string; time: string | null; duration: number | null; habitId: string }) => {
    const schedule = await checkSchedule({ ...recurrence, id, excludeHabitId: id, task_text: title,
      task_date: getEffectiveMissionDate(), scheduled_time: time, estimated_duration: duration });
    return schedule ? { time: schedule.scheduled_time ?? null } : null;
  };
  return { review, conflictDialog };
}

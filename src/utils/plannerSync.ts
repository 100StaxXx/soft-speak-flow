import { projectQuest } from '@/utils/zonedQuest';
import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchEpics, getEpicsQueryKey, type EpicRecord } from "@/hooks/epicsQuery";
import type { Habit, HabitCompletion } from "@/features/habits/types";
import {
  getAllLocalTasksForUser,
  getLocalEpicHabits,
  getLocalEpics,
  getLocalHabitCompletionsForDate,
  getLocalHabits,
  getLocalJourneyPaths,
  getLocalSubtasksForTask,
  getLocalTasksByDate,
  dedupePlannerTasksByInstance,
  replaceLocalEpicHabits,
  replaceLocalEpicsForUser,
  replaceLocalHabitCompletionsForDate,
  replaceLocalHabitsForUser,
  replaceLocalJourneyPathsForEpics,
  replaceLocalJourneyPhases,
  replaceLocalEpicMilestones,
  replaceLocalTasksForDate,
  upsertPlannerRecords,
} from "@/utils/plannerLocalStore";
import { getPendingActionCount, isOfflineDBTemporarilyUnavailable } from "@/utils/offlineStorage";
import { fetchDailyTasksRemote, type DailyTask } from "@/services/dailyTasksRemote";
import {
  attachJourneyPathSnapshotToEpic,
  normalizeJourneyPathSnapshot,
  preferNewerJourneyPathSnapshot,
  type JourneyPathSnapshot,
} from "@/utils/journeyPathCache";
import { resolveEpicEndDate } from "@/utils/epicDates";

export const PLANNER_SYNC_EVENT = "planner-sync-finished";

export const getDailyTasksQueryKey = (userId: string | undefined, taskDate: string) =>
  ["daily-tasks", userId, taskDate] as const;

const plannerRemoteSyncLockCounts = new Map<string, number>();
const plannerRemoteSyncEpochs = new Map<string, number>();
const plannerLocalWriteTails = new Map<string, Promise<void>>();

interface HabitRemoteRow extends Habit {
  description?: string | null;
  estimated_minutes?: number | null;
  preferred_time?: string | null;
  reminder_enabled?: boolean | null;
  reminder_minutes_before?: number | null;
  sort_order?: number | null;
}

const sortTasks = (tasks: DailyTask[]) =>
  tasks
    .slice()
    .sort((a, b) => {
      const sortA = a.sort_order ?? Number.MAX_SAFE_INTEGER;
      const sortB = b.sort_order ?? Number.MAX_SAFE_INTEGER;
      if (sortA !== sortB) return sortA - sortB;
      return (b.created_at ?? "").localeCompare(a.created_at ?? "");
    });

function getPlannerRemoteSyncLockCount(userId: string): number {
  return plannerRemoteSyncLockCounts.get(userId) ?? 0;
}

export function getPlannerRemoteSyncEpoch(userId: string): number {
  return plannerRemoteSyncEpochs.get(userId) ?? 0;
}

export function markPlannerLocalMutation(userId: string): number {
  const nextEpoch = getPlannerRemoteSyncEpoch(userId) + 1;
  plannerRemoteSyncEpochs.set(userId, nextEpoch);
  return nextEpoch;
}

export function hasPlannerRemoteSyncLock(userId: string): boolean {
  return getPlannerRemoteSyncLockCount(userId) > 0;
}

export function acquirePlannerRemoteSyncLock(userId: string): () => void {
  markPlannerLocalMutation(userId);
  plannerRemoteSyncLockCounts.set(userId, getPlannerRemoteSyncLockCount(userId) + 1);

  let released = false;

  return () => {
    if (released) return;
    released = true;

    const nextCount = getPlannerRemoteSyncLockCount(userId) - 1;
    if (nextCount <= 0) {
      plannerRemoteSyncLockCounts.delete(userId);
      return;
    }

    plannerRemoteSyncLockCounts.set(userId, nextCount);
  };
}

function enqueuePlannerLocalWrite<T>(
  userId: string,
  operation: () => Promise<T>,
): Promise<T> {
  const previousTail = plannerLocalWriteTails.get(userId) ?? Promise.resolve();
  const run = previousTail.catch(() => undefined).then(operation);
  const nextTail = run.then(() => undefined, () => undefined);

  plannerLocalWriteTails.set(userId, nextTail);
  void nextTail.finally(() => {
    if (plannerLocalWriteTails.get(userId) === nextTail) {
      plannerLocalWriteTails.delete(userId);
    }
  });

  return run;
}

export async function withPlannerRemoteSyncLock<T>(
  userId: string,
  operation: () => Promise<T>,
): Promise<T> {
  return enqueuePlannerLocalWrite(userId, async () => {
    const release = acquirePlannerRemoteSyncLock(userId);

    try {
      return await operation();
    } finally {
      release();
    }
  });
}

export async function canSyncPlannerFromRemote(userId: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;
  if (hasPlannerRemoteSyncLock(userId)) return false;
  if (isOfflineDBTemporarilyUnavailable()) return false;

  const pendingActionCount = await getPendingActionCount(userId);
  if (isOfflineDBTemporarilyUnavailable()) return false;
  return pendingActionCount === 0;
}

export async function canApplyPlannerRemoteSnapshot(
  userId: string,
  startedAtEpoch: number,
): Promise<boolean> {
  if (getPlannerRemoteSyncEpoch(userId) !== startedAtEpoch) return false;
  return canSyncPlannerFromRemote(userId);
}

export async function withPlannerRemoteSnapshotApply<T>(
  userId: string,
  startedAtEpoch: number,
  operation: () => Promise<T>,
): Promise<T | null> {
  return enqueuePlannerLocalWrite(userId, async () => {
    if (!(await canApplyPlannerRemoteSnapshot(userId, startedAtEpoch))) {
      return null;
    }

    return operation();
  });
}

export async function loadLocalDailyTasks(userId: string, taskDate: string): Promise<DailyTask[]> {
  const stored = await getAllLocalTasksForUser<DailyTask>(userId);
  const tasks = stored.map(task => projectQuest(task)).filter(task => task.task_date === taskDate && !task.excluded_from_planner_at);

  const hydratedTasks = await Promise.all(
    tasks.map(async (task) => ({
      ...task,
      subtasks: (await getLocalSubtasksForTask<DailyTask["subtasks"][number] & { task_id: string }>(task.id))
        .slice()
        .sort((a, b) => (a.sort_order ?? Number.MAX_SAFE_INTEGER) - (b.sort_order ?? Number.MAX_SAFE_INTEGER))
        .map((subtask) => ({
          id: subtask.id,
          title: subtask.title,
          completed: subtask.completed,
          sort_order: subtask.sort_order,
        })),
    })),
  );

  return sortTasks(dedupePlannerTasksByInstance(hydratedTasks));
}

export async function loadAllLocalTaskDates(userId: string): Promise<string[]> {
  const tasks = await getAllLocalTasksForUser<DailyTask>(userId);
  return Array.from(
    new Set(
      tasks
        .map((task) => task.task_date)
        .filter((taskDate): taskDate is string => typeof taskDate === "string" && taskDate.length > 0),
    ),
  ).sort();
}

export async function syncLocalDailyTasksFromRemote(userId: string, taskDate: string): Promise<DailyTask[] | null> {
  const syncEpoch = getPlannerRemoteSyncEpoch(userId);
  if (!(await canSyncPlannerFromRemote(userId))) {
    return null;
  }

  const remoteTasks = await fetchDailyTasksRemote(userId, taskDate);
  return withPlannerRemoteSnapshotApply(userId, syncEpoch, async () => {
    await replaceLocalTasksForDate(userId, taskDate, remoteTasks as Array<DailyTask & { subtasks?: Array<{
      id: string;
      task_id: string;
      user_id: string;
      title: string;
      completed: boolean | null;
      sort_order: number | null;
    }> }>);

    return remoteTasks;
  });
}

export async function warmDailyTasksQueryFromRemote(
  queryClient: QueryClient,
  userId: string,
  taskDate: string,
): Promise<DailyTask[]> {
  await syncLocalDailyTasksFromRemote(userId, taskDate);
  const tasks = await loadLocalDailyTasks(userId, taskDate);
  queryClient.setQueryData(getDailyTasksQueryKey(userId, taskDate), tasks);
  return tasks;
}

export async function loadLocalHabits(userId: string): Promise<Habit[]> {
  const habits = await getLocalHabits<Habit & { sort_order?: number | null }>(userId);
  return habits
    .filter((habit) => habit.is_active !== false)
    .slice()
    .sort((a, b) => (a.sort_order ?? Number.MAX_SAFE_INTEGER) - (b.sort_order ?? Number.MAX_SAFE_INTEGER));
}

export async function loadLocalHabitCompletions(userId: string, date: string): Promise<HabitCompletion[]> {
  return getLocalHabitCompletionsForDate<HabitCompletion>(userId, date);
}

async function pruneOrphanedLocalTasks(
  userId: string,
  validEpicIds: ReadonlySet<string>,
): Promise<void> {
  // Remote snapshot applies are already gated by an empty queue; re-check before pruning
  // so local-only queued creations are never mistaken for server orphans.
  if ((await getPendingActionCount(userId)) !== 0) return;

  const tasks = await getAllLocalTasksForUser<DailyTask>(userId);
  const tasksToDetach = tasks
    .filter((task) => Boolean(task.epic_id && !validEpicIds.has(task.epic_id)))
    .map((task) => ({
      ...task,
      epic_id: null,
      epic_title: null,
    }));

  if (tasksToDetach.length > 0) {
    await upsertPlannerRecords("daily_tasks", tasksToDetach);
  }
}

export async function syncLocalHabitsFromRemote(userId: string, today: string): Promise<void> {
  const syncEpoch = getPlannerRemoteSyncEpoch(userId);
  if (!(await canSyncPlannerFromRemote(userId))) {
    return;
  }

  const [{ data: habits, error: habitsError }, { data: completions, error: completionsError }] = await Promise.all([
    supabase
      .from("habits")
      .select("*")
      .eq("user_id", userId)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("habit_completions")
      .select("*")
      .eq("user_id", userId)
      .eq("date", today),
  ]);

  if (habitsError) throw habitsError;
  if (completionsError) throw completionsError;

  await withPlannerRemoteSnapshotApply(userId, syncEpoch, async () => {
    await replaceLocalHabitsForUser(userId, (habits ?? []) as HabitRemoteRow[]);
    await replaceLocalHabitCompletionsForDate(userId, today, (completions ?? []) as HabitCompletion[]);
  });
}

export async function loadLocalEpics(userId: string): Promise<EpicRecord[]> {
  const [epics, habits, journeyPathSnapshots] = await Promise.all([
    getLocalEpics<EpicRecord>(userId),
    getLocalHabits<HabitRemoteRow>(userId),
    getLocalJourneyPaths<JourneyPathSnapshot>(userId),
  ]);
  const epicHabits = await getLocalEpicHabits<Array<{ id: string; epic_id: string; habit_id: string }>[number]>(
    epics.map((epic) => epic.id),
  );

  const habitById = new Map(habits.map((habit) => [habit.id, habit]));
  const journeyPathByEpicId = new Map<string, JourneyPathSnapshot>();
  const linksByEpicId = new Map<string, Array<{ habit_id: string; habits: EpicRecord["epic_habits"][number]["habits"] }>>();

  journeyPathSnapshots.forEach((snapshot) => {
    const currentSnapshot = journeyPathByEpicId.get(snapshot.epic_id);
    journeyPathByEpicId.set(
      snapshot.epic_id,
      preferNewerJourneyPathSnapshot(currentSnapshot, snapshot) ?? snapshot,
    );
  });

  epicHabits.forEach((link) => {
    const habit = habitById.get(link.habit_id);
    if (!linksByEpicId.has(link.epic_id)) {
      linksByEpicId.set(link.epic_id, []);
    }

    linksByEpicId.get(link.epic_id)?.push({
      habit_id: link.habit_id,
      habits: habit
        ? {
          id: habit.id,
          ritual_settings: habit.ritual_settings,
          reminder_enabled: habit.reminder_enabled,
          reminder_minutes_before: habit.reminder_minutes_before,
          created_at: habit.created_at,
          is_active: habit.is_active,
          title: habit.title,
          difficulty: habit.difficulty,
          description: habit.description ?? null,
          frequency: habit.frequency ?? null,
          estimated_minutes: habit.estimated_minutes ?? null,
          custom_days: habit.custom_days ?? null,
          custom_month_days: habit.custom_month_days ?? null,
          preferred_time: habit.preferred_time ?? null,
          category: habit.category ?? null,
        }
        : null,
    });
  });

  return epics
    .slice()
    .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""))
    .map((epic) =>
      attachJourneyPathSnapshotToEpic(
        {
          ...epic,
          end_date: resolveEpicEndDate(epic),
          epic_habits: linksByEpicId.get(epic.id) ?? [],
        },
        journeyPathByEpicId.get(epic.id),
      ),
    );
}

export async function syncLocalEpicsFromRemote(userId: string): Promise<void> {
  const syncEpoch = getPlannerRemoteSyncEpoch(userId);
  if (!(await canSyncPlannerFromRemote(userId))) {
    return;
  }

  const epics = await fetchEpics(userId);
  if (!(await canApplyPlannerRemoteSnapshot(userId, syncEpoch))) {
    return;
  }

  const epicIds = epics.map((epic) => epic.id);
  const [
    { data: phases, error: phasesError },
    { data: milestones, error: milestonesError },
    { data: journeyPathRows, error: journeyPathsError },
  ] = epicIds.length > 0
    ? await Promise.all([
      supabase
        .from("journey_phases")
        .select("*")
        .eq("user_id", userId)
        .in("epic_id", epicIds),
      supabase
        .from("epic_milestones")
        .select("*")
        .eq("user_id", userId)
        .in("epic_id", epicIds),
      supabase
        .from("epic_journey_paths")
        .select("id, user_id, epic_id, milestone_index, image_url, prompt_context, generated_at")
        .eq("user_id", userId)
        .in("epic_id", epicIds)
        .order("milestone_index", { ascending: false })
        .order("generated_at", { ascending: false }),
    ])
    : [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }];

  if (phasesError) throw phasesError;
  if (milestonesError) throw milestonesError;
  if (journeyPathsError) throw journeyPathsError;

  const latestJourneyPathByEpicId = new Map<string, JourneyPathSnapshot>();
  (journeyPathRows ?? []).forEach((row) => {
    const normalizedRow = normalizeJourneyPathSnapshot(row as JourneyPathSnapshot);
    const currentSnapshot = latestJourneyPathByEpicId.get(normalizedRow.epic_id);
    latestJourneyPathByEpicId.set(
      normalizedRow.epic_id,
      preferNewerJourneyPathSnapshot(currentSnapshot, normalizedRow) ?? normalizedRow,
    );
  });

  await withPlannerRemoteSnapshotApply(userId, syncEpoch, async () => {
    await replaceLocalEpicsForUser(userId, epics);
    await replaceLocalJourneyPathsForEpics(userId, epicIds, [...latestJourneyPathByEpicId.values()]);

    const habitsToUpsert: HabitRemoteRow[] = [];
    for (const epic of epics) {
      const links = (epic.epic_habits ?? []).map((link) => ({
        id: `${epic.id}:${link.habit_id}`,
        epic_id: epic.id,
        habit_id: link.habit_id,
      }));
      await replaceLocalEpicHabits(epic.id, links);
      await replaceLocalJourneyPhases(
        epic.id,
        ((phases ?? []).filter((phase) => phase.epic_id === epic.id) as Array<{
          id: string;
          user_id: string;
          epic_id: string;
        }>),
      );
      await replaceLocalEpicMilestones(
        epic.id,
        ((milestones ?? []).filter((milestone) => milestone.epic_id === epic.id) as Array<{
          id: string;
          user_id: string;
          epic_id: string;
        }>),
      );

      (epic.epic_habits ?? []).forEach((link) => {
        if (link.habits) {
          habitsToUpsert.push({
            ...link.habits,
            user_id: userId,
            frequency: link.habits.frequency ?? "daily",
            custom_days: link.habits.custom_days ?? null,
            custom_month_days: link.habits.custom_month_days ?? null,
            current_streak: null,
            longest_streak: null,
            created_at: null,
            is_active: true,
          } as HabitRemoteRow);
        }
      });
    }

    if (habitsToUpsert.length > 0) {
      await upsertPlannerRecords("habits", habitsToUpsert);
    }

    await pruneOrphanedLocalTasks(userId, new Set(epicIds));
  });
}

export async function warmEpicsQueryFromRemote(
  queryClient: QueryClient,
  userId: string,
): Promise<EpicRecord[]> {
  await syncLocalEpicsFromRemote(userId);
  const epics = await loadLocalEpics(userId);
  queryClient.setQueryData(getEpicsQueryKey(userId), epics);
  return epics;
}

export function dispatchPlannerSyncFinished(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(PLANNER_SYNC_EVENT));
}

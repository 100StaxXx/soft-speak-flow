import {deleteQuestSeries as deleteQuestSeriesRemote} from '@/services/deleteQuestSeries';
import { canonicalScheduleChange, projectQuest } from '@/utils/zonedQuest';
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useCompanion } from "@/hooks/useCompanion";
import { useCompanionAttributes } from "@/hooks/useCompanionAttributes";
import { useXPToast } from "@/contexts/XPContext";
import { useXPRewards } from "@/hooks/useXPRewards";
import { useSchedulingLearner } from "@/hooks/useSchedulingLearner";
import { useRef } from "react";
import { getEffectiveQuestXP, MAIN_QUEST_XP_MULTIPLIER } from "@/config/xpRewards";
import { calculateGuildBonus } from "@/utils/guildBonus";
import { format } from "date-fns";
import { TimeoutError, pollWithDeadline, withTimeout } from "@/utils/asyncTimeout";
import {
  type NormalizedTaskSchedulingState,
  normalizeTaskSchedulingState,
  normalizeTaskSchedulingUpdate,
} from "@/utils/taskSchedulingRules";
import {
  hasRecurrencePattern,
  recurrenceRequiresScheduledTime,
  RECURRENCE_REQUIRES_SCHEDULED_TIME_ERROR,
  RECURRENCE_REQUIRES_SCHEDULED_TIME_MESSAGE,
} from "@/utils/recurrenceValidation";
import type { QuestAttachmentInput } from "@/types/questAttachments";
import { useResilience } from "@/contexts/ResilienceContext";
import { isQueueableWriteError } from "@/utils/networkErrors";
import type { DailyTask } from "@/services/dailyTasksRemote";
import type { QuestCreationSource } from "@/features/quests/types";
import { trackResilienceEvent } from "@/utils/resilienceTelemetry";
import type { ResilienceState } from "@/types/resilience";
import { normalizeUuidFields, normalizeUuidLikeId } from "@/utils/offlineId";
import {
  createOfflinePlannerId,
  getLocalHabitCompletionsForDate,
  getLocalSubtasksForTask,
  getPlannerRecord,
  getLocalTasksByDate,
  removePlannerRecord,
  removePlannerRecords,
  upsertPlannerRecord,
  upsertPlannerRecords,
} from "@/utils/plannerLocalStore";
import { getDailyTasksQueryKey, withPlannerRemoteSyncLock } from "@/utils/plannerSync";
import {
  getTaskCompletionDisciplineAward,
  isTaskCompletionOnTime,
  type TaskCompletionDisciplineAward,
  type TaskCompletionDisciplineAwardInput,
} from "@/shared/taskCompletionTiming";
import { useCompletionFeedback } from "@/hooks/useCompletionFeedback";
import type { CompletionFeedbackSource } from "@/types/completionFeedback";
import {
  getPrimaryQuestReminderOffset,
  resolveQuestReminderOffsets,
} from "@/utils/questReminders";
import {
  forgetDeletedPlannerEntities,
  type DeletedPlannerEntity,
} from "@/utils/deletedPlannerMemory";
import {
  buildCompletionFeedbackDaySignals,
  getCompletionFeedbackDaySignalTasksQueryKey,
  getCompletionFeedbackInboxTasksQueryKey,
  getCompletionFeedbackLocalCompletionsQueryKey,
  getCompletionFeedbackTaskDate,
  mergeCompletionFeedbackDaySignalTasks,
  type CompletionFeedbackDaySignalTask,
  type CompletionFeedbackDaySignals,
} from "@/utils/completionFeedbackDaySignals";

export {
  getTaskCompletionDisciplineAward,
  isTaskCompletionOnTime,
  type TaskCompletionDisciplineAward,
  type TaskCompletionDisciplineAwardInput,
} from "@/shared/taskCompletionTiming";

type TaskCategory = 'mind' | 'body' | 'soul';
const validCategories: TaskCategory[] = ['mind', 'body', 'soul'];

const categoryKeywords: Record<TaskCategory, string[]> = {
  body: ['gym', 'run', 'exercise', 'workout', 'walk', 'yoga', 'stretch', 'fitness', 'sports'],
  soul: ['meditate', 'journal', 'breathe', 'gratitude', 'reflect', 'pray', 'mindful', 'relax', 'rest'],
  mind: ['read', 'learn', 'study', 'plan', 'organize', 'think', 'write', 'research', 'course']
};

function detectCategory(taskText: string, providedCategory?: string): TaskCategory | null {
  if (providedCategory && validCategories.includes(providedCategory as TaskCategory)) {
    return providedCategory as TaskCategory;
  }
  
  const text = taskText.toLowerCase();
  for (const [cat, keywords] of Object.entries(categoryKeywords)) {
    if (keywords.some(keyword => text.includes(keyword))) {
      return cat as TaskCategory;
    }
  }
  return null;
}

export interface AddTaskParams {
  showAddedToast?: boolean;
  creationId?: string;
  trackCompanionCreation?: boolean;
  epicId?: string | null;
  taskText: string;
  difficulty: 'easy' | 'medium' | 'hard';
  source?: QuestCreationSource | string | null;
  taskDate?: string | null;
  isMainQuest?: boolean;
  scheduledTime?: string | null;
  estimatedDuration?: number | null;
  keepTimeFixed?: boolean;
  recurrencePattern?: string | null;
  recurrenceDays?: number[] | null;
  recurrenceMonthDays?: number[] | null;
  recurrenceCustomPeriod?: "week" | "month" | null;
  recurrenceEndDate?: string | null;
  reminderEnabled?: boolean;
  reminderMinutesBefore?: number;
  reminderOffsetsMinutes?: number[];
  category?: string;
  notes?: string | null;
  contactId?: string | null;
  autoLogInteraction?: boolean;
  imageUrl?: string | null;
  attachments?: QuestAttachmentInput[];
  location?: string | null;
  subtasks?: string[];
}

interface TaskAttachmentPersistResult {
  attachmentsSkippedDueToSchema: boolean;
}

type TaskCreateQueueReason = "offline" | "outage_retry" | "network_timeout" | "network_error";
type TaskCreateWarning = "attachments_failed" | "attachments_skipped_schema" | "subtasks_failed";

type TaskCreateMutationResult = Partial<DailyTask> & {
  attachmentsSkippedDueToSchema: boolean;
  postCreateWarnings: TaskCreateWarning[];
  queued?: boolean;
  queueReason?: TaskCreateQueueReason;
  syncPending?: boolean;
};

const emitTaskAddedEvent = (task: TaskCreateMutationResult | null | undefined) => {
  if (!task?.task_date || !task?.scheduled_time) return;

  window.dispatchEvent(
    new CustomEvent("task-added", {
      detail: {
        taskDate: task.task_date,
        scheduledTime: task.scheduled_time,
      },
    })
  );
};

type SupabaseLikeError = {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
};

const firstImageFromAttachments = (attachments?: QuestAttachmentInput[]): string | null => {
  if (!attachments || attachments.length === 0) return null;
  return attachments.find((attachment) => attachment.isImage)?.fileUrl ?? null;
};

interface ToggleTaskVariables {
  taskId: string;
  completed: boolean;
  xpReward: number;
  forceUndo?: boolean;
  completionFeedback?: {
    completionSource?: CompletionFeedbackSource;
    completedAllRituals?: boolean;
    firstRitualToday?: boolean;
  };
}

type ToggleTaskRemoteState = {
  completed_at: string | null;
  estimated_duration: number | null;
  schedule_timezone: string | null;
  task_text: string;
  habit_source_id: string | null;
  task_date: string | null;
  difficulty: string | null;
  scheduled_time: string | null;
  category: string | null;
  is_main_quest: boolean | null;
  xp_reward: number | null;
  contact_id: string | null;
  auto_log_interaction: boolean | null;
  epic_id: string | null;
  epics?: {
    title?: string | null;
    progress_percentage?: number | null;
    target_days?: number | null;
    status?: string | null;
  } | null;
  contact?: {
    id: string;
    name: string;
    avatar_url: string | null;
  } | null;
};

const TOGGLE_TASK_REMOTE_STATE_SELECT = `
  completed_at, task_text, habit_source_id, task_date, difficulty, scheduled_time, estimated_duration, schedule_timezone, category,
  is_main_quest, xp_reward, epic_id,
  epics(title, progress_percentage, target_days, status),
  contact_id, auto_log_interaction,
  contact:contacts!contact_id(id, name, avatar_url)
`;

interface TaskUpdateInput {
  schedule_timezone?: string | null;
  flexibility?: "fixed" | "preferred" | "flexible";
  task_text?: string;
  task_date?: string | null;
  difficulty?: string;
  scheduled_time?: string | null;
  estimated_duration?: number | null;
  recurrence_pattern?: string | null;
  recurrence_days?: number[];
  recurrence_month_days?: number[];
  recurrence_custom_period?: "week" | "month" | null;
  recurrence_end_date?: string | null;
  reminder_enabled?: boolean;
  reminder_minutes_before?: number;
  reminder_offsets_minutes?: number[];
  category?: string | null;
  notes?: string | null;
  image_url?: string | null;
  location?: string | null;
  attachments?: QuestAttachmentInput[];
}

interface TaskUpdateVariables {
  expectedOccurrence?: {
    parentId: string | null;
    date: string;
    time: string;
    title: string;
    duration: number | null;
    timezone: string | null;
    end: string | null;
  };
  taskId: string;
  updates: TaskUpdateInput;
}

type RecurrenceCustomPeriod = "week" | "month";

interface RecurrenceWriteInput {
  recurrencePattern?: string | null;
  recurrenceDays?: number[] | null;
  recurrenceMonthDays?: number[] | null;
  recurrenceCustomPeriod?: RecurrenceCustomPeriod | null;
  recurrenceEndDate?: string | null;
}

interface RecurrenceWriteResult {
  fields: Record<string, unknown>;
  hasRecurrence: boolean;
  isMonthBased: boolean;
}

const resolveQuestSource = (
  requestedSource: AddTaskParams["source"] | string | null | undefined,
  normalizedScheduling: Pick<NormalizedTaskSchedulingState, "source" | "task_date">,
) => requestedSource
  ?? normalizedScheduling.source
  ?? (normalizedScheduling.task_date === null ? "inbox" : "manual");

const MONTHLY_RECURRENCE_SCHEMA_MESSAGE = "Monthly recurrence is temporarily unavailable until backend update completes.";
const REGULAR_QUEST_REQUIRES_TIME_OR_INBOX_ERROR = "REGULAR_QUEST_REQUIRES_TIME_OR_INBOX";
const REGULAR_QUEST_REQUIRES_TIME_OR_INBOX_MESSAGE = "Scheduled quests need a time. Pick a time or send it to Inbox instead.";
const CREATE_TASK_REMOTE_TIMEOUT_MS = 3_000;
const CREATE_TASK_EXISTENCE_CHECK_MS = 1_500;
const CREATE_TASK_EXISTENCE_CHECK_INTERVAL_MS = 150;

const buildQueuedTogglePayload = (
  variables: ToggleTaskVariables,
  completedAt = variables.completed && !(variables.forceUndo ?? false)
    ? new Date().toISOString()
    : null,
) => ({
  taskId: variables.taskId,
  completed: variables.completed,
  completedAt,
  forceUndo: variables.forceUndo ?? false,
});

const buildQueuedTaskUpdatePayload = (taskId: string, updates: TaskUpdateInput | Record<string, unknown>) => {
  const queueableUpdates = { ...(updates as Record<string, unknown>) };

  if ("attachments" in queueableUpdates) {
    const attachments = queueableUpdates.attachments as QuestAttachmentInput[] | undefined;
    queueableUpdates.image_url = firstImageFromAttachments(attachments) ?? queueableUpdates.image_url ?? null;
    delete queueableUpdates.attachments;
  }

  return {
    taskId,
    updates: queueableUpdates,
  };
};

export function isTaskAttachmentsTableMissingError(error: SupabaseLikeError | null | undefined): boolean {
  if (!error) return false;

  const code = (error.code ?? '').toUpperCase();
  const haystack = `${error.message ?? ''} ${error.details ?? ''} ${error.hint ?? ''}`.toLowerCase();
  const mentionsTaskAttachments = haystack.includes('task_attachments');

  if (code === '42P01' && mentionsTaskAttachments) return true;

  return mentionsTaskAttachments
    && (
      code.startsWith('PGRST')
      || haystack.includes('schema cache')
      || haystack.includes('does not exist')
      || haystack.includes('could not find the table')
      || haystack.includes('relation')
    );
}

function isDailyTasksRecurrenceColumnsMissingError(error: SupabaseLikeError | null | undefined): boolean {
  if (!error) return false;

  const code = (error.code ?? '').toUpperCase();
  const haystack = `${error.message ?? ''} ${error.details ?? ''} ${error.hint ?? ''}`.toLowerCase();
  const mentionsRecurrenceColumns = haystack.includes('recurrence_custom_period') || haystack.includes('recurrence_month_days');

  if (code === '42703' && mentionsRecurrenceColumns) return true;

  return mentionsRecurrenceColumns
    && (
      code.startsWith('PGRST')
      || haystack.includes('schema cache')
      || haystack.includes('does not exist')
      || haystack.includes('could not find the')
      || haystack.includes('column')
    );
}

function normalizeRecurrencePattern(pattern: string | null | undefined): string | null {
  if (!pattern) return null;
  const trimmedPattern = pattern.trim();
  return trimmedPattern.length > 0 ? trimmedPattern : null;
}

function buildRecurrenceRequiresScheduledTimeError(): Error {
  return new Error(RECURRENCE_REQUIRES_SCHEDULED_TIME_ERROR);
}

function buildRegularQuestRequiresTimeOrInboxError(): Error {
  return new Error(REGULAR_QUEST_REQUIRES_TIME_OR_INBOX_ERROR);
}

function isNavigatorOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

function resolveTaskCreateQueueReason(
  resilienceState: ResilienceState,
  error?: unknown,
): TaskCreateQueueReason {
  if (isNavigatorOffline()) return "offline";
  if (resilienceState === "outage") return "outage_retry";
  if (error instanceof TimeoutError) return "network_timeout";
  return "network_error";
}

function getQueuedTaskCreateToastMessage(queueReason?: TaskCreateQueueReason): {
  title: string;
  description?: string;
} {
  if (queueReason === "offline") {
    return {
      title: "Quest saved offline",
      description: "We'll sync it when you're back online.",
    };
  }

  return {
    title: "Quest saved locally. Server sync will retry automatically.",
  };
}

function getTaskMutationErrorMessage(error: Error): string {
  if (error.message === RECURRENCE_REQUIRES_SCHEDULED_TIME_ERROR) {
    return RECURRENCE_REQUIRES_SCHEDULED_TIME_MESSAGE;
  }

  if (error.message === REGULAR_QUEST_REQUIRES_TIME_OR_INBOX_ERROR) {
    return REGULAR_QUEST_REQUIRES_TIME_OR_INBOX_MESSAGE;
  }

  return error.message;
}

function getTaskCreateWarningToast(warnings: TaskCreateWarning[]): {
  title: string;
  description: string;
} | null {
  if (warnings.length === 0) return null;

  const uniqueWarnings = Array.from(new Set(warnings));
  const hasAttachmentFailure = uniqueWarnings.includes("attachments_failed");
  const hasAttachmentSchemaWarning = uniqueWarnings.includes("attachments_skipped_schema");
  const hasSubtaskFailure = uniqueWarnings.includes("subtasks_failed");

  if (hasAttachmentFailure && hasSubtaskFailure) {
    return {
      title: "Quest added with warnings",
      description: "Attachments and subtasks could not be saved. Reopen the quest to try again.",
    };
  }

  if (hasAttachmentFailure) {
    return {
      title: "Quest added with warnings",
      description: "Attachments could not be saved. Reopen the quest to try again.",
    };
  }

  if (hasAttachmentSchemaWarning) {
    return {
      title: "Quest added with warnings",
      description: "Attachments could not be stored right now. Please try again after the backend update finishes.",
    };
  }

  if (hasSubtaskFailure) {
    return {
      title: "Quest added with warnings",
      description: "Subtasks could not be saved. Reopen the quest to try again.",
    };
  }

  return null;
}

function isMonthBasedRecurrencePayload(payload: Record<string, unknown>): boolean {
  const recurrencePattern = typeof payload.recurrence_pattern === 'string'
    ? payload.recurrence_pattern.toLowerCase()
    : null;
  const recurrenceCustomPeriod = typeof payload.recurrence_custom_period === 'string'
    ? payload.recurrence_custom_period.toLowerCase()
    : null;
  const recurrenceMonthDays = Array.isArray(payload.recurrence_month_days) ? payload.recurrence_month_days : [];

  return recurrencePattern === 'monthly'
    || (recurrencePattern === 'custom' && (recurrenceCustomPeriod === 'month' || recurrenceMonthDays.length > 0));
}

function stripUnsupportedRecurrenceColumns(payload: Record<string, unknown>): Record<string, unknown> {
  const nextPayload = { ...payload };
  delete nextPayload.recurrence_month_days;
  delete nextPayload.recurrence_custom_period;
  return nextPayload;
}

function buildRecurrenceWriteFields(input: RecurrenceWriteInput): RecurrenceWriteResult {
  const recurrencePattern = normalizeRecurrencePattern(input.recurrencePattern);
  const recurrenceCustomPeriod = recurrencePattern === 'custom'
    ? (input.recurrenceCustomPeriod ?? 'week')
    : null;
  const isMonthBased = recurrencePattern === 'monthly'
    || (recurrencePattern === 'custom' && recurrenceCustomPeriod === 'month');
  const fields: Record<string, unknown> = {
    recurrence_pattern: recurrencePattern,
    recurrence_days: input.recurrenceDays ?? null,
  };

  if (isMonthBased) {
    fields.recurrence_month_days = input.recurrenceMonthDays ?? null;
  }

  if (recurrencePattern === 'custom') {
    fields.recurrence_custom_period = recurrenceCustomPeriod;
  }

  if (input.recurrenceEndDate !== undefined) {
    fields.recurrence_end_date = input.recurrenceEndDate ?? null;
  }

  return {
    fields,
    hasRecurrence: recurrencePattern !== null,
    isMonthBased,
  };
}

async function runDailyTaskWriteWithRecurrenceFallback<T>(
  payload: Record<string, unknown>,
  write: (nextPayload: Record<string, unknown>) => PromiseLike<{ data: T | null; error: SupabaseLikeError | null }>,
): Promise<{ data: T | null; error: SupabaseLikeError | null; fallbackUsed: boolean }> {
  const normalizedPayload = normalizeUuidFields(payload) as Record<string, unknown>;

  let result = await write(normalizedPayload);
  if (!isDailyTasksRecurrenceColumnsMissingError(result.error)) {
    return { ...result, fallbackUsed: false };
  }

  if (isMonthBasedRecurrencePayload(normalizedPayload)) {
    throw new Error(MONTHLY_RECURRENCE_SCHEMA_MESSAGE);
  }

  const fallbackPayload = stripUnsupportedRecurrenceColumns(normalizedPayload);
  result = await write(fallbackPayload);
  return { ...result, fallbackUsed: true };
}

const emptyAttachmentPersistResult = (): TaskAttachmentPersistResult => ({
  attachmentsSkippedDueToSchema: false,
});

export const useTaskMutations = (taskDate: string) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { companion } = useCompanion();
  const {
    awardBehaviorStat,
    awardDisciplineForHabitCompletion,
    awardDisciplineForPlannedTaskOnTime,
  } = useCompanionAttributes();
  const { showXPToast } = useXPToast();
  const { awardCustomXP } = useXPRewards();
  const { trackTaskCompletion, trackTaskCreation } = useSchedulingLearner();
  const { triggerCompletionFeedback } = useCompletionFeedback();
  const {
    state: resilienceState,
    shouldQueueWrites,
    queueAction,
    queueTaskAction,
    reportApiFailure,
  } = useResilience();

  const addInProgress = useRef(false);
  const tasksAwaitingRedoFeedbackSuppression = useRef<Set<string>>(new Set());
  const getRequiredUserId = () => {
    if (!user?.id) throw new Error("User not authenticated");
    return user.id;
  };
  const withTaskSyncLock = <T>(operation: () => Promise<T>) =>
    withPlannerRemoteSyncLock(getRequiredUserId(), operation);

  const getRemoteTaskId = (taskId: string) => normalizeUuidLikeId(taskId);

  const getLocalTaskRecord = async (taskId: string) => {
    const localTask = await getPlannerRecord<DailyTask>("daily_tasks", taskId);
    if (localTask) return localTask;

    const normalizedTaskId = getRemoteTaskId(taskId);
    if (normalizedTaskId === taskId) return null;

    return getPlannerRecord<DailyTask>("daily_tasks", normalizedTaskId);
  };

  const getLocalSubtasksForAnyTaskId = async <T extends { id: string }>(taskId: string): Promise<T[]> => {
    const directMatches = await getLocalSubtasksForTask<T>(taskId);
    const normalizedTaskId = getRemoteTaskId(taskId);

    if (normalizedTaskId === taskId) {
      return directMatches;
    }

    const normalizedMatches = await getLocalSubtasksForTask<T>(normalizedTaskId);
    const seenIds = new Set<string>();
    return [...directMatches, ...normalizedMatches].filter((subtask) => {
      if (seenIds.has(subtask.id)) return false;
      seenIds.add(subtask.id);
      return true;
    });
  };

  const getCompletionFeedbackDaySignals = (
    completedTaskId: string | null | undefined,
    completedTaskDate: string | null | undefined,
    completedAt: string | null | undefined,
  ): CompletionFeedbackDaySignals => {
    if (!completedTaskId || !user?.id) return {};

    const resolvedTaskDate = getCompletionFeedbackTaskDate(
      completedTaskDate || taskDate,
      completedAt,
    );
    const cachedDaySignalTasks = queryClient.getQueryData<CompletionFeedbackDaySignalTask[]>(
      getCompletionFeedbackDaySignalTasksQueryKey(user.id, resolvedTaskDate),
    );
    const cachedInboxCompletions = queryClient.getQueryData<CompletionFeedbackDaySignalTask[]>(
      getCompletionFeedbackInboxTasksQueryKey(user.id, resolvedTaskDate),
    );
    const cachedLocalCompletions = queryClient.getQueryData<CompletionFeedbackDaySignalTask[]>(
      getCompletionFeedbackLocalCompletionsQueryKey(user.id, resolvedTaskDate),
    );
    const cachedInboxTasks = Array.isArray(cachedInboxCompletions) ? cachedInboxCompletions : [];
    const cachedLocalTasks = mergeCompletionFeedbackDaySignalTasks(
      [
        ...cachedInboxTasks,
        ...(Array.isArray(cachedLocalCompletions) ? cachedLocalCompletions : []),
      ],
      getRemoteTaskId,
    );

    if (Array.isArray(cachedDaySignalTasks)) {
      return buildCompletionFeedbackDaySignals({
        completedTaskId,
        tasks: mergeCompletionFeedbackDaySignalTasks(
          [...cachedDaySignalTasks, ...cachedLocalTasks],
          getRemoteTaskId,
        ),
        normalizeTaskId: getRemoteTaskId,
      });
    }

    const cachedTasks = queryClient.getQueryData<DailyTask[]>(
      getDailyTasksQueryKey(user.id, resolvedTaskDate),
    );
    if (!Array.isArray(cachedTasks)) return {};

    const cachedSignals = buildCompletionFeedbackDaySignals({
      completedTaskId,
      tasks: mergeCompletionFeedbackDaySignalTasks(
        [...cachedTasks, ...cachedLocalTasks],
        getRemoteTaskId,
      ),
      normalizeTaskId: getRemoteTaskId,
    });

    return {
      ...(cachedSignals.isBuildingMomentum === true ? { isBuildingMomentum: true } : {}),
      ...(cachedSignals.isOverloaded === true ? { isOverloaded: true } : {}),
    };
  };

  const rememberCompletionFeedbackLocalDayCompletion = (
    completedTaskId: string | null | undefined,
    completedTaskDate: string | null | undefined,
    completedAt: string | null | undefined,
  ) => {
    if (!completedTaskId || !user?.id) return;

    const resolvedTaskDate = getCompletionFeedbackTaskDate(
      completedTaskDate || taskDate,
      completedAt,
    );
    queryClient.setQueryData<CompletionFeedbackDaySignalTask[]>(
      getCompletionFeedbackLocalCompletionsQueryKey(user.id, resolvedTaskDate),
      (current) => mergeCompletionFeedbackDaySignalTasks(
        [
          ...(Array.isArray(current) ? current : []),
          {
            id: completedTaskId,
            completed: true,
            completed_at: completedAt ?? new Date().toISOString(),
          },
        ],
        getRemoteTaskId,
      ),
    );
  };

  const forgetCompletionFeedbackLocalDayCompletion = (
    completedTaskId: string | null | undefined,
    completedTaskDate: string | null | undefined,
    completedAt: string | null | undefined,
  ) => {
    if (!completedTaskId || !user?.id) return;

    const resolvedTaskDate = getCompletionFeedbackTaskDate(
      completedTaskDate || taskDate,
      completedAt,
    );
    const normalizedCompletedTaskId = getRemoteTaskId(completedTaskId);
    queryClient.setQueryData<CompletionFeedbackDaySignalTask[]>(
      getCompletionFeedbackLocalCompletionsQueryKey(user.id, resolvedTaskDate),
      (current) => {
        if (!Array.isArray(current)) return current;
        return current.filter((task) => getRemoteTaskId(task.id) !== normalizedCompletedTaskId);
      },
    );
  };

  const markCompletionFeedbackDaySignalTaskIncomplete = (
    completedTaskId: string | null | undefined,
    completedTaskDate: string | null | undefined,
    completedAt: string | null | undefined,
  ) => {
    if (!completedTaskId || !user?.id) return;

    const resolvedTaskDate = getCompletionFeedbackTaskDate(
      completedTaskDate || taskDate,
      completedAt,
    );
    const normalizedCompletedTaskId = getRemoteTaskId(completedTaskId);
    queryClient.setQueryData<CompletionFeedbackDaySignalTask[]>(
      getCompletionFeedbackDaySignalTasksQueryKey(user.id, resolvedTaskDate),
      (current) => {
        if (!Array.isArray(current)) return current;
        return current.map((task) => {
          if (getRemoteTaskId(task.id) !== normalizedCompletedTaskId) return task;
          return {
            ...task,
            completed: false,
            completed_at: null,
          };
        });
      },
    );
  };

  const syncCompletionFeedbackQueuedDayCompletion = (
    completedTaskId: string | null | undefined,
    completed: boolean,
    completedTaskDate: string | null | undefined,
    completedAt: string | null | undefined,
  ) => {
    if (completed) {
      rememberCompletionFeedbackLocalDayCompletion(completedTaskId, completedTaskDate, completedAt);
    } else {
      forgetCompletionFeedbackLocalDayCompletion(completedTaskId, completedTaskDate, completedAt);
      markCompletionFeedbackDaySignalTaskIncomplete(completedTaskId, completedTaskDate, completedAt);
    }
  };

  const rollbackLocalTaskCreate = async (taskId: string) => {
    const candidateTaskIds = Array.from(new Set([taskId, getRemoteTaskId(taskId)]));
    const localSubtasks = await getLocalSubtasksForAnyTaskId<Array<{ id: string }>[number]>(taskId);

    if (localSubtasks.length > 0) {
      await removePlannerRecords("subtasks", localSubtasks.map((subtask) => subtask.id));
    }

    await Promise.all(
      candidateTaskIds.map((candidateTaskId) => removePlannerRecord("daily_tasks", candidateTaskId)),
    );
  };

  const persistLocalSubtasks = async (
    taskId: string,
    titles: string[],
    providedSubtasks?: Array<{
      id: string;
      title: string;
      completed?: boolean | null;
      completed_at?: string | null;
      sort_order?: number | null;
    }>,
  ) => {
    if (!user?.id) return [];

    const existingSubtasks = await getLocalSubtasksForTask<Array<{
      id: string;
      task_id: string;
      user_id: string;
      title: string;
      completed: boolean;
      completed_at: string | null;
      sort_order: number;
      created_at: string;
    }>[number]>(taskId);

    if (existingSubtasks.length > 0) {
      await removePlannerRecords("subtasks", existingSubtasks.map((subtask) => subtask.id));
    }

    const subtasks = (providedSubtasks ?? titles
      .map((title) => title.trim())
      .filter((title) => title.length > 0)
      .map((title, index) => ({
        id: normalizeUuidLikeId(createOfflinePlannerId("subtask")),
        title,
        completed: false,
        completed_at: null,
        sort_order: index,
      })))
      .map((subtask, index) => ({
        id: subtask.id,
        task_id: taskId,
        user_id: user.id,
        title: subtask.title,
        completed: subtask.completed ?? false,
        completed_at: subtask.completed_at ?? null,
        sort_order: subtask.sort_order ?? index,
        created_at: new Date().toISOString(),
      }));

    if (subtasks.length > 0) {
      await upsertPlannerRecords("subtasks", subtasks);
    }

    return subtasks;
  };

  const persistLocalTaskRow = async (task: DailyTask) => {
    await upsertPlannerRecord("daily_tasks", task);
  };

  const persistLocalHabitCompletion = async (
    habitId: string,
    date: string,
    completed: boolean,
  ): Promise<string | null> => {
    if (!user?.id) return null;

    const existingCompletions = await getLocalHabitCompletionsForDate<Array<{
      id: string;
      habit_id: string | null;
      user_id: string;
      date: string;
      completed_at: string | null;
    }>[number]>(user.id, date);
    const existing = existingCompletions.find((completion) => completion.habit_id === habitId);

    if (!completed) {
      if (existing) {
        await removePlannerRecord("habit_completions", existing.id);
      }
      return null;
    }

    const completionId = existing?.id ?? createOfflinePlannerId("habit-completion");
    await upsertPlannerRecord("habit_completions", {
      id: completionId,
      habit_id: habitId,
      user_id: user.id,
      date,
      completed_at: new Date().toISOString(),
    });

    return completionId;
  };

  const fetchTaskSchedulingState = async (taskId: string) => {
    if (!user?.id) throw new Error('User not authenticated');
    const remoteTaskId = getRemoteTaskId(taskId);
    const localTask = await getLocalTaskRecord(taskId);
    if (typeof navigator !== "undefined" && !navigator.onLine && localTask) {
      return {
        task_date: localTask.task_date,
        scheduled_time: localTask.scheduled_time,
        habit_source_id: localTask.habit_source_id,
        source: localTask.source,
        recurrence_pattern: localTask.recurrence_pattern,
      };
    }

    const { data: task, error } = await supabase
      .from('daily_tasks')
      .select('task_date, scheduled_time, habit_source_id, source, recurrence_pattern')
      .eq('id', remoteTaskId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      if (localTask) {
        return {
          task_date: localTask.task_date,
          scheduled_time: localTask.scheduled_time,
          habit_source_id: localTask.habit_source_id,
          source: localTask.source,
          recurrence_pattern: localTask.recurrence_pattern,
        };
      }
      throw error;
    }
    if (!task) {
      if (localTask) {
        return {
          task_date: localTask.task_date,
          scheduled_time: localTask.scheduled_time,
          habit_source_id: localTask.habit_source_id,
          source: localTask.source,
          recurrence_pattern: localTask.recurrence_pattern,
        };
      }
      throw new Error('Task not found');
    }

    return task;
  };

  const fetchRemoteTaskById = async (taskId: string): Promise<Partial<DailyTask> | null> => {
    if (!user?.id) throw new Error("User not authenticated");
    const remoteTaskId = getRemoteTaskId(taskId);

    const { data, error } = await supabase
      .from("daily_tasks")
      .select("*")
      .eq("id", remoteTaskId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    return data as Partial<DailyTask> | null;
  };

  const fetchToggleTaskRemoteState = async (taskId: string): Promise<ToggleTaskRemoteState | null> => {
    if (!user?.id) throw new Error("User not authenticated");
    const remoteTaskId = getRemoteTaskId(taskId);

    const { data, error } = await supabase
      .from("daily_tasks")
      .select(TOGGLE_TASK_REMOTE_STATE_SELECT)
      .eq("id", remoteTaskId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) throw error;

    return (data as ToggleTaskRemoteState | null) ?? null;
  };

  const syncHabitCompletionState = async (
    habitId: string | null,
    date: string,
    completed: boolean,
  ): Promise<void> => {
    if (!habitId) return;

    await persistLocalHabitCompletion(habitId, date, completed);

    if (!user?.id) return;

    if (completed) {
      try {
        const { error } = await supabase
          .from("habit_completions")
          .upsert({
            user_id: user.id,
            habit_id: habitId,
            date,
          }, { onConflict: "user_id,habit_id,date" });
        if (error) throw error;
        const { error: rewardError } = await supabase.rpc("reconcile_planner_completion_xp", {
          p_habit_id: habitId,
          p_date: date,
        });
        if (rewardError) throw rewardError;
        void queryClient.invalidateQueries({ queryKey: ["companion", user.id] });
      } catch (error) {
        console.error("[Task Toggle] Failed to sync habit completion:", error);
        await queueAction({
          actionKind: "HABIT_COMPLETION_SET",
          entityType: "habit_completion",
          entityId: habitId,
          payload: { habitId, date, completed: true },
        });
      }

      return;
    }

    const { error } = await supabase
      .from("habit_completions")
      .delete()
      .eq("user_id", user.id)
      .eq("habit_id", habitId)
      .eq("date", date);

    if (error) {
      console.error("[Task Toggle] Failed to remove habit completion:", error);
    }
  };

  const persistRemoteSubtasks = async (
    taskId: string,
    subtasks: NonNullable<DailyTask["subtasks"]>,
  ): Promise<void> => {
    if (!user?.id || subtasks.length === 0) return;
    const remoteTaskId = getRemoteTaskId(taskId);

    const { error } = await supabase
      .from("subtasks")
      .insert(
        subtasks.map((subtask) => ({
          id: normalizeUuidLikeId(subtask.id),
          task_id: remoteTaskId,
          user_id: user.id,
          title: subtask.title,
          completed: false,
          completed_at: null,
          sort_order: subtask.sort_order ?? 0,
        })),
      );

    if (error) {
      throw error;
    }
  };

  const persistTaskAttachments = async (
    taskId: string,
    attachments: QuestAttachmentInput[],
    options: {
      replaceExisting: boolean;
    } = {
      replaceExisting: true,
    },
  ): Promise<TaskAttachmentPersistResult> => {
    if (!user?.id) throw new Error('User not authenticated');
    const remoteTaskId = getRemoteTaskId(taskId);

    if (options.replaceExisting) {
      const { error: deleteError } = await supabase
        .from('task_attachments')
        .delete()
        .eq('task_id', remoteTaskId)
        .eq('user_id', user.id);

      if (deleteError) {
        if (isTaskAttachmentsTableMissingError(deleteError)) {
          return { attachmentsSkippedDueToSchema: true };
        }
        throw deleteError;
      }
    }

    if (attachments.length === 0) return emptyAttachmentPersistResult();

    const rows = attachments.map((attachment, index) => ({
      task_id: remoteTaskId,
      user_id: user.id,
      file_url: attachment.fileUrl,
      file_path: attachment.filePath,
      file_name: attachment.fileName,
      mime_type: attachment.mimeType,
      file_size_bytes: attachment.fileSizeBytes,
      is_image: attachment.isImage,
      sort_order: attachment.sortOrder ?? index,
    }));

    const { error } = await supabase
      .from('task_attachments')
      .insert(rows);

    if (error) {
      if (isTaskAttachmentsTableMissingError(error)) {
        return { attachmentsSkippedDueToSchema: true };
      }
      throw error;
    }

    return emptyAttachmentPersistResult();
  };

  const addTask = useMutation({
    mutationFn: async (params: AddTaskParams) => withTaskSyncLock(async () => {
      if (addInProgress.current) throw new Error('Please wait...');
      addInProgress.current = true;
      try {
      const normalizedScheduling = normalizeTaskSchedulingState({
        task_date: params.taskDate !== undefined ? params.taskDate : taskDate,
        scheduled_time: params.scheduledTime || null,
        habit_source_id: null,
        source: params.source ?? (params.taskDate === null ? 'inbox' : 'manual'),
      });
      const normalizedAttachments = (params.attachments ?? []).slice(0, 10);
      const primaryImageUrl = firstImageFromAttachments(normalizedAttachments) ?? params.imageUrl ?? null;
      const detectedCategory = detectCategory(params.taskText, params.category);
      const recurrenceWrite = buildRecurrenceWriteFields({
        recurrencePattern: params.recurrencePattern,
        recurrenceDays: params.recurrenceDays,
        recurrenceMonthDays: params.recurrenceMonthDays,
        recurrenceCustomPeriod: params.recurrenceCustomPeriod,
        recurrenceEndDate: params.recurrenceEndDate,
      });
      const reminderOffsets = resolveQuestReminderOffsets({
        reminderEnabled: params.reminderEnabled,
        reminderMinutesBefore: params.reminderMinutesBefore,
        reminderOffsetsMinutes: params.reminderOffsetsMinutes,
      });
      const reminderEnabled = reminderOffsets.length > 0;
      const reminderMinutesBefore = getPrimaryQuestReminderOffset(reminderOffsets);

      if (recurrenceWrite.hasRecurrence && !normalizedScheduling.scheduled_time) {
        throw buildRecurrenceRequiresScheduledTimeError();
      }

      const explicitlyRequestedInbox = params.source === "inbox" || params.taskDate === null;
      if (normalizedScheduling.normalizedToInbox && !explicitlyRequestedInbox) {
        throw buildRegularQuestRequiresTimeOrInboxError();
      }

      if (!user?.id) throw new Error('User not authenticated');

      const cleanedSubtasks = (params.subtasks || [])
        .map((title) => title.trim())
        .filter((title) => title.length > 0);

      // Store the base reward. The server applies completion order and daily limits.
      const xpReward = getEffectiveQuestXP(params.difficulty, 1);
      const localTaskId = normalizeUuidLikeId(params.creationId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(params.creationId) ? params.creationId : createOfflinePlannerId("task"));

      const localTaskRow: DailyTask = {
        id: localTaskId,
        user_id: user.id,
        task_text: params.taskText,
        difficulty: params.difficulty,
        xp_reward: xpReward,
        task_date: normalizedScheduling.task_date,
        completed: false,
        completed_at: null,
        is_main_quest: params.isMainQuest ?? false,
        scheduled_time: normalizedScheduling.scheduled_time,
        estimated_duration: params.estimatedDuration || null,
        recurrence_pattern: recurrenceWrite.fields.recurrence_pattern as string | null,
        recurrence_days: recurrenceWrite.fields.recurrence_days as number[] | null,
        recurrence_month_days: (recurrenceWrite.fields.recurrence_month_days as number[] | null | undefined) ?? null,
        recurrence_custom_period: (recurrenceWrite.fields.recurrence_custom_period as "week" | "month" | null | undefined) ?? null,
        recurrence_end_date: (recurrenceWrite.fields.recurrence_end_date as string | null | undefined) ?? null,
        schedule_timezone: params.keepTimeFixed ? Intl.DateTimeFormat().resolvedOptions().timeZone : null,
        flexibility: params.keepTimeFixed ? "fixed" : "preferred",
        must_calendar_block: params.keepTimeFixed === true,
        is_recurring: recurrenceWrite.hasRecurrence,
        reminder_enabled: reminderEnabled,
        reminder_minutes_before: reminderMinutesBefore,
        reminder_offsets_minutes: reminderOffsets,
        reminder_sent_offsets_minutes: [],
        reminder_sent: false,
        parent_template_id: null,
        category: detectedCategory,
        is_bonus: false,
        created_at: new Date().toISOString(),
        priority: null,
        is_top_three: null,
        actual_time_spent: null,
        ai_generated: null,
        context_id: null,
        source: resolveQuestSource(params.source, normalizedScheduling),
        habit_source_id: null,
        epic_id: params.epicId || null,
        sort_order: 0,
        contact_id: params.contactId || null,
        auto_log_interaction: params.autoLogInteraction ?? true,
        image_url: primaryImageUrl,
        notes: params.notes || null,
        location: params.location || null,
        attachments: normalizedAttachments.map((attachment) => ({
          fileUrl: attachment.fileUrl,
          filePath: attachment.filePath,
          fileName: attachment.fileName,
          mimeType: attachment.mimeType,
          fileSizeBytes: attachment.fileSizeBytes,
          isImage: attachment.isImage,
          sortOrder: attachment.sortOrder,
        })),
        subtasks: cleanedSubtasks.map((title, index) => ({
          id: normalizeUuidLikeId(createOfflinePlannerId("subtask")),
          title,
          completed: false,
          sort_order: index,
        })),
      };

      const queuedCreatePayload = {
        ...(params.trackCompanionCreation ? {companion_creation_operation:localTaskId} : {}),
        id: localTaskId,
        task_text: params.taskText,
          epic_id: params.epicId || null,
        difficulty: params.difficulty,
        xp_reward: xpReward,
        task_date: normalizedScheduling.task_date,
        is_main_quest: params.isMainQuest ?? false,
        scheduled_time: normalizedScheduling.scheduled_time,
        estimated_duration: params.estimatedDuration || null,
        schedule_timezone: params.keepTimeFixed ? Intl.DateTimeFormat().resolvedOptions().timeZone : null,
        flexibility: params.keepTimeFixed ? "fixed" : "preferred",
        must_calendar_block: params.keepTimeFixed === true,
        ...recurrenceWrite.fields,
        is_recurring: recurrenceWrite.hasRecurrence,
        reminder_enabled: reminderEnabled,
        reminder_minutes_before: reminderMinutesBefore,
        reminder_offsets_minutes: reminderOffsets,
        reminder_sent_offsets_minutes: [],
        category: detectedCategory,
        notes: params.notes || null,
        contact_id: params.contactId || null,
        auto_log_interaction: params.autoLogInteraction ?? true,
        image_url: primaryImageUrl,
        location: params.location || null,
        source: resolveQuestSource(params.source, normalizedScheduling),
        subtasks: localTaskRow.subtasks?.map((subtask) => ({
          id: subtask.id,
          title: subtask.title,
          completed: false,
          completed_at: null,
          sort_order: subtask.sort_order ?? 0,
        })) ?? [],
      };

      const buildTaskCreateResult = (
        taskData: Partial<DailyTask> | null | undefined,
        attachmentPersistResult: TaskAttachmentPersistResult,
        postCreateWarnings: TaskCreateWarning[],
      ): TaskCreateMutationResult => ({
        ...localTaskRow,
        ...(taskData ?? {}),
        attachmentsSkippedDueToSchema: attachmentPersistResult.attachmentsSkippedDueToSchema,
        postCreateWarnings,
      });

      let localPersistMs: number | null = null;
      let remoteInsertMs: number | null = null;
      let existenceCheckMs: number | null = null;
      let attachmentPersistMs: number | null = null;
      let subtaskPersistMs: number | null = null;

      const trackTaskCreateResult = (result: TaskCreateMutationResult) => {
        trackResilienceEvent("task_create_result", {
          queued: result.queued ?? false,
          queueReason: result.queueReason ?? null,
          syncPending: result.syncPending ?? false,
          localPersistMs,
          remoteInsertMs,
          existenceCheckMs,
          attachmentPersistMs,
          subtaskPersistMs,
          partialSuccess: result.postCreateWarnings.length > 0,
          postCreateWarnings: result.postCreateWarnings,
        });
      };

      const queueCreateTask = async (queueReason: TaskCreateQueueReason): Promise<TaskCreateMutationResult> => {
        await queueTaskAction("CREATE_TASK", queuedCreatePayload);

        const queuedResult: TaskCreateMutationResult = {
          ...localTaskRow,
          queued: true,
          queueReason,
          syncPending: true,
          attachmentsSkippedDueToSchema: false,
          postCreateWarnings: [],
        };
        trackTaskCreateResult(queuedResult);
        return queuedResult;
      };

      try {
        const localPersistStartedAt = Date.now();
        await persistLocalTaskRow(localTaskRow);
        await persistLocalSubtasks(localTaskId, cleanedSubtasks, localTaskRow.subtasks?.map((subtask) => ({
          id: subtask.id,
          title: subtask.title,
          completed: subtask.completed,
          sort_order: subtask.sort_order,
        })));
        localPersistMs = Date.now() - localPersistStartedAt;

        if (shouldQueueWrites) {
          return queueCreateTask("offline");
        }

        const insertPayload = {
          ...(params.trackCompanionCreation ? {companion_creation_operation:getRemoteTaskId(localTaskId)} : {}),
          id: getRemoteTaskId(localTaskId),
          user_id: user.id,
          task_text: params.taskText,
          epic_id: params.epicId || null,
          difficulty: params.difficulty,
          xp_reward: xpReward,
          task_date: normalizedScheduling.task_date,
          is_main_quest: params.isMainQuest ?? false,
          scheduled_time: normalizedScheduling.scheduled_time,
          estimated_duration: params.estimatedDuration || null,
          schedule_timezone: params.keepTimeFixed ? Intl.DateTimeFormat().resolvedOptions().timeZone : null,
        flexibility: params.keepTimeFixed ? "fixed" : "preferred",
          must_calendar_block: params.keepTimeFixed === true,
          ...recurrenceWrite.fields,
          is_recurring: recurrenceWrite.hasRecurrence,
          reminder_enabled: reminderEnabled,
          reminder_minutes_before: reminderMinutesBefore,
          reminder_offsets_minutes: reminderOffsets,
          reminder_sent_offsets_minutes: [],
          category: detectedCategory,
          is_bonus: false,
          notes: params.notes || null,
          contact_id: params.contactId || null,
          auto_log_interaction: params.autoLogInteraction ?? true,
          image_url: primaryImageUrl,
          location: params.location || null,
          source: resolveQuestSource(params.source, normalizedScheduling),
        };

        let persistedRemoteTask: Partial<DailyTask> | null = null;
        let fallbackUsed = false;
        const remoteInsertStartedAt = Date.now();

        try {
          const abortController = new AbortController();
          const insertResult = await withTimeout(
            () => runDailyTaskWriteWithRecurrenceFallback(
              insertPayload,
              (nextPayload) => {
                const insertQuery = supabase
                  .from("daily_tasks")
                  .insert(nextPayload as never);

                insertQuery.abortSignal(abortController.signal);
                return insertQuery.select().single();
              },
            ),
            {
              timeoutMs: CREATE_TASK_REMOTE_TIMEOUT_MS,
              operation: "create quest insert",
              timeoutCode: "TASK_CREATE_TIMEOUT",
              onTimeout: () => abortController.abort(),
            },
          );

          remoteInsertMs = Date.now() - remoteInsertStartedAt;
          fallbackUsed = insertResult.fallbackUsed;
          if (insertResult.error) throw insertResult.error;
          persistedRemoteTask = insertResult.data as Partial<DailyTask> | null;
        } catch (error) {
          remoteInsertMs = Date.now() - remoteInsertStartedAt;

          if (error instanceof TimeoutError) {
            const existenceCheckStartedAt = Date.now();
            const existingRemoteTask = await pollWithDeadline({
              task: () => fetchRemoteTaskById(localTaskId),
              intervalMs: CREATE_TASK_EXISTENCE_CHECK_INTERVAL_MS,
              deadlineMs: CREATE_TASK_EXISTENCE_CHECK_MS,
            });
            existenceCheckMs = Date.now() - existenceCheckStartedAt;

            if (existingRemoteTask) {
              persistedRemoteTask = existingRemoteTask;
            } else {
              const queueReason = resolveTaskCreateQueueReason(resilienceState, error);
              reportApiFailure(error, {
                source: "task_add_timeout",
                queueReason,
                localPersistMs,
                remoteInsertMs,
                existenceCheckMs,
              });
              return queueCreateTask(queueReason);
            }
          } else if (isQueueableWriteError(error)) {
            const queueReason = resolveTaskCreateQueueReason(resilienceState, error);
            reportApiFailure(error, {
              source: "task_add",
              queueReason,
              localPersistMs,
              remoteInsertMs,
              existenceCheckMs,
            });
            return queueCreateTask(queueReason);
          } else {
            throw error;
          }
        }

        if (fallbackUsed) {
          console.warn("daily_tasks insert retried without month recurrence columns due to schema drift");
        }

        let attachmentPersistResult = emptyAttachmentPersistResult();
        const postCreateWarnings: TaskCreateWarning[] = [];

        if (persistedRemoteTask?.id) {
          const remoteTaskId = persistedRemoteTask.id;
          const [attachmentWarnings, subtaskWarnings] = await Promise.all([
            (async (): Promise<TaskCreateWarning[]> => {
              if (normalizedAttachments.length === 0) return [];

              const attachmentPersistStartedAt = Date.now();
              try {
                attachmentPersistResult = await persistTaskAttachments(
                  remoteTaskId,
                  normalizedAttachments,
                  { replaceExisting: false },
                );
                attachmentPersistMs = Date.now() - attachmentPersistStartedAt;

                return attachmentPersistResult.attachmentsSkippedDueToSchema
                  ? ["attachments_skipped_schema"]
                  : [];
              } catch (attachmentsError) {
                attachmentPersistMs = Date.now() - attachmentPersistStartedAt;
                reportApiFailure(attachmentsError, {
                  source: "task_add_attachments_nonfatal",
                  remoteTaskId,
                });
                return ["attachments_failed"];
              }
            })(),
            (async (): Promise<TaskCreateWarning[]> => {
              if (cleanedSubtasks.length === 0) return [];

              const subtaskPersistStartedAt = Date.now();
              try {
                await persistRemoteSubtasks(
                  remoteTaskId,
                  (localTaskRow.subtasks ?? []) as NonNullable<DailyTask["subtasks"]>,
                );
                subtaskPersistMs = Date.now() - subtaskPersistStartedAt;
                return [];
              } catch (subtasksError) {
                subtaskPersistMs = Date.now() - subtaskPersistStartedAt;
                reportApiFailure(subtasksError, {
                  source: "task_add_subtasks_nonfatal",
                  remoteTaskId,
                });
                return ["subtasks_failed"];
              }
            })(),
          ]);

          postCreateWarnings.push(...attachmentWarnings, ...subtaskWarnings);
        }

        const createResult = buildTaskCreateResult(
          persistedRemoteTask,
          attachmentPersistResult,
          postCreateWarnings,
        );
        trackTaskCreateResult(createResult);
        return createResult;
      } catch (error) {
        await rollbackLocalTaskCreate(localTaskId).catch((rollbackError) => {
          console.warn("Failed to roll back local quest after create error:", rollbackError);
        });
        reportApiFailure(error, {
          source: "task_add_nonqueueable",
          localPersistMs,
          remoteInsertMs,
          existenceCheckMs,
        });
        throw error;
      }
      } finally {
        // Includes validation and local reads, not only the remote insert.
        addInProgress.current = false;
      }
    }),
    onMutate: async (params: AddTaskParams) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['daily-tasks'] });
      await queryClient.cancelQueries({ queryKey: ['calendar-tasks'] });

      // Snapshot previous values
      const previousDailyTasks = queryClient.getQueriesData({ queryKey: ['daily-tasks'] });
      const previousCalendarTasks = queryClient.getQueriesData({ queryKey: ['calendar-tasks'] });

      const normalizedScheduling = normalizeTaskSchedulingState({
        task_date: params.taskDate !== undefined ? params.taskDate : taskDate,
        scheduled_time: params.scheduledTime || null,
        habit_source_id: null,
        source: params.source ?? (params.taskDate === null ? 'inbox' : 'manual'),
      });
      const recurrenceWrite = buildRecurrenceWriteFields({
        recurrencePattern: params.recurrencePattern,
        recurrenceDays: params.recurrenceDays,
        recurrenceMonthDays: params.recurrenceMonthDays,
        recurrenceCustomPeriod: params.recurrenceCustomPeriod,
        recurrenceEndDate: params.recurrenceEndDate,
      });
      const reminderOffsets = resolveQuestReminderOffsets({
        reminderEnabled: params.reminderEnabled,
        reminderMinutesBefore: params.reminderMinutesBefore,
        reminderOffsetsMinutes: params.reminderOffsetsMinutes,
      });
      const reminderEnabled = reminderOffsets.length > 0;
      const reminderMinutesBefore = getPrimaryQuestReminderOffset(reminderOffsets);

      // Create optimistic task with all required fields
      const primaryImageUrl = firstImageFromAttachments(params.attachments) ?? params.imageUrl ?? null;
      const optimisticTask = {
        id: `temp-${Date.now()}`,
        user_id: user?.id,
        task_text: params.taskText,
        difficulty: params.difficulty,
        task_date: normalizedScheduling.task_date,
        completed: false,
        completed_at: null,
        is_main_quest: params.isMainQuest ?? false,
        scheduled_time: normalizedScheduling.scheduled_time,
        estimated_duration: params.estimatedDuration || null,
        xp_reward: getEffectiveQuestXP(params.difficulty, 1),
        created_at: new Date().toISOString(),
        category: detectCategory(params.taskText, params.category),
        is_bonus: false,
        is_recurring: recurrenceWrite.hasRecurrence,
        recurrence_pattern: recurrenceWrite.fields.recurrence_pattern as string | null,
        recurrence_days: recurrenceWrite.fields.recurrence_days as number[] | null,
        recurrence_month_days: (recurrenceWrite.fields.recurrence_month_days as number[] | null | undefined) ?? null,
        recurrence_custom_period: (recurrenceWrite.fields.recurrence_custom_period as RecurrenceCustomPeriod | null | undefined) ?? null,
        recurrence_end_date: (recurrenceWrite.fields.recurrence_end_date as string | null | undefined) ?? null,
        reminder_enabled: reminderEnabled,
        reminder_minutes_before: reminderMinutesBefore,
        reminder_offsets_minutes: reminderOffsets,
        reminder_sent_offsets_minutes: [],
        reminder_sent: false,
        parent_template_id: null,
        notes: params.notes || null,
        image_url: primaryImageUrl,
        location: params.location || null,
        source: resolveQuestSource(params.source, normalizedScheduling),
      };

      // Only update the specific day query to avoid cross-day cache pollution
      if (optimisticTask.task_date) {
        queryClient.setQueryData(['daily-tasks', user?.id, optimisticTask.task_date], (old: any) => {
          if (!old || !Array.isArray(old)) return old;
          return [optimisticTask, ...old];
        });
      }

      return { previousDailyTasks, previousCalendarTasks };
    },
    onError: (error: Error, _params, context) => {
      // Rollback on error
      if (context?.previousDailyTasks) {
        context.previousDailyTasks.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data);
        });
      }
      if (context?.previousCalendarTasks) {
        context.previousCalendarTasks.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data);
        });
      }
      reportApiFailure(error, { source: "task_add_onError" });
      toast({
        title: "Failed to add quest",
        description: getTaskMutationErrorMessage(error),
        variant: "destructive",
      });
    },
    onSettled: () => {
      // Refetch to sync with server
      queryClient.invalidateQueries({ queryKey: ['daily-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['calendar-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['manual-campaign-tasks'] });
      void queryClient.invalidateQueries({queryKey: ['campaign-milestone-activity']});
      queryClient.invalidateQueries({ queryKey: ['inbox-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['inbox-count'] });
    },
    onSuccess: (data, params) => {
      const createdTask = data as TaskCreateMutationResult | undefined;
      emitTaskAddedEvent(createdTask);

      if (createdTask?.queued) {
        const queuedToast = getQueuedTaskCreateToastMessage(
          createdTask.queueReason,
        );
        toast(queuedToast);
        return;
      }
      if (params.showAddedToast !== false) toast({ title: "Quest added!" });
      const warningToast = getTaskCreateWarningToast(createdTask?.postCreateWarnings ?? []);
      if (warningToast) {
        toast(warningToast);
      }
      
      // Track task creation for learning
      if (data) {
        trackTaskCreation(
          data.scheduled_time,
          data.difficulty || 'medium',
          data.category,
          data.task_text
        );
      }
    },
  });

  const toggleTask = useMutation({
    mutationFn: async (variables: ToggleTaskVariables) => withTaskSyncLock(async () => {
      const { taskId, completed, xpReward, forceUndo = false } = variables;
      if (!user?.id) throw new Error('User not authenticated');
      const remoteTaskId = getRemoteTaskId(taskId);
      const localTask = await getLocalTaskRecord(taskId);
      const intendedCompletedAt = completed ? new Date().toISOString() : null;

      if (localTask) {
        await persistLocalTaskRow({
          ...localTask,
          completed,
          completed_at: forceUndo || !completed ? null : intendedCompletedAt,
        });
      }

      if (shouldQueueWrites) {
        const localHabitSourceId = localTask?.habit_source_id ?? null;
        const localTaskDate = localTask?.task_date ?? taskDate ?? format(new Date(), 'yyyy-MM-dd');

        if (localHabitSourceId) {
          const completionId = await persistLocalHabitCompletion(
            localHabitSourceId,
            localTaskDate,
            completed && !forceUndo,
          );

          await queueAction({
            actionKind: "HABIT_COMPLETION_SET",
            entityType: "habit_completion",
            entityId: localHabitSourceId,
            payload: {
              completionId: completionId ?? undefined,
              habitId: localHabitSourceId,
              date: localTaskDate,
              completed: completed && !forceUndo,
            },
          });
        }

        const queuedCompletedAt = completed && !forceUndo ? intendedCompletedAt : null;
        await queueTaskAction("COMPLETE_TASK", buildQueuedTogglePayload(variables, queuedCompletedAt));
        return {
          queued: true,
          taskId,
          completed,
          xpAwarded: 0,
          toastReason: null,
          wasAlreadyCompleted: false,
          isUndo: false,
          taskText: localTask?.task_text ?? "Quest",
          habitSourceId: localHabitSourceId,
          taskDifficulty: localTask?.difficulty ?? null,
          taskScheduledTime: localTask?.scheduled_time ?? null,
          taskCategory: localTask?.category ?? null,
          taskDate: localTaskDate,
          epicId: localTask?.epic_id ?? null,
          epicTitle: localTask?.epic_title ?? null,
          completedAt: queuedCompletedAt,
        };
      }

      const existingTask = await fetchToggleTaskRemoteState(remoteTaskId);

      const wasAlreadyCompleted = (existingTask?.completed_at ?? localTask?.completed_at ?? null) !== null;
      const taskText = existingTask?.task_text || localTask?.task_text || 'Task';
      const habitSourceId = existingTask?.habit_source_id ?? localTask?.habit_source_id ?? null;
      const taskDateValue = existingTask?.task_date || localTask?.task_date || format(new Date(), 'yyyy-MM-dd');
      const isMainQuest = existingTask?.is_main_quest === true || localTask?.is_main_quest === true;
      const storedTaskXP = Number(existingTask?.xp_reward ?? localTask?.xp_reward ?? xpReward);
      const mainQuestXP = Math.round(storedTaskXP * MAIN_QUEST_XP_MULTIPLIER);
      const normalizedTaskXP = isMainQuest && xpReward <= storedTaskXP
        ? mainQuestXP
        : xpReward;
      const taskDifficulty = existingTask?.difficulty || localTask?.difficulty || 'medium';
      const taskScheduledTime = existingTask?.scheduled_time || localTask?.scheduled_time || null;
      const taskEstimatedDuration = existingTask?.estimated_duration ?? localTask?.estimated_duration ?? null;
      const taskScheduleTimezone = existingTask?.schedule_timezone ?? localTask?.schedule_timezone ?? null;
      const taskCategory = existingTask?.category || localTask?.category || null;
      const contactId = existingTask?.contact_id ?? localTask?.contact_id ?? null;
      const autoLogInteraction = existingTask?.auto_log_interaction ?? localTask?.auto_log_interaction ?? true;
      const contact = (existingTask?.contact as { id: string; name: string; avatar_url: string | null } | null)
        ?? localTask?.contact
        ?? null;
      const epicId = existingTask?.epic_id ?? localTask?.epic_id ?? null;
      const epicTitle = existingTask?.epics?.title ?? localTask?.epic_title ?? null;
      const reconcileCompletedTask = async (taskState: ToggleTaskRemoteState | null, completedAt?: string | null) => {
        const resolvedTaskText = taskState?.task_text || existingTask?.task_text || localTask?.task_text || 'Task';
        const resolvedHabitSourceId = taskState?.habit_source_id ?? existingTask?.habit_source_id ?? localTask?.habit_source_id ?? null;
        const resolvedTaskDate = taskState?.task_date || existingTask?.task_date || localTask?.task_date || format(new Date(), 'yyyy-MM-dd');
        const resolvedTaskDifficulty = taskState?.difficulty || existingTask?.difficulty || localTask?.difficulty || 'medium';
        const resolvedTaskScheduledTime = taskState?.scheduled_time || existingTask?.scheduled_time || localTask?.scheduled_time || null;
        const resolvedTaskCategory = taskState?.category || existingTask?.category || localTask?.category || null;
        const resolvedEpicId = taskState?.epic_id ?? existingTask?.epic_id ?? localTask?.epic_id ?? null;
        const resolvedEpicTitle = taskState?.epics?.title ?? existingTask?.epics?.title ?? localTask?.epic_title ?? null;
        const resolvedContactId = taskState?.contact_id ?? existingTask?.contact_id ?? localTask?.contact_id ?? null;
        const resolvedAutoLogInteraction = taskState?.auto_log_interaction
          ?? existingTask?.auto_log_interaction
          ?? localTask?.auto_log_interaction
          ?? true;
        const resolvedContact = (taskState?.contact as { id: string; name: string; avatar_url: string | null } | null)
          ?? (existingTask?.contact as { id: string; name: string; avatar_url: string | null } | null)
          ?? localTask?.contact
          ?? null;
        const resolvedCompletedAt = completedAt ?? taskState?.completed_at ?? existingTask?.completed_at ?? localTask?.completed_at ?? new Date().toISOString();

        if (localTask) {
          await persistLocalTaskRow({
            ...localTask,
            completed: true,
            completed_at: resolvedCompletedAt,
          });
        }

        await syncHabitCompletionState(resolvedHabitSourceId, resolvedTaskDate, true);
        // The state write may have succeeded while the XP request was interrupted.
        // Reconcile the saved completion rather than permanently losing its award.
        const { error: rewardError } = await supabase.rpc("reconcile_planner_completion_xp", {
          p_task_id: remoteTaskId,
        });
        if (rewardError) throw rewardError;
        void queryClient.invalidateQueries({ queryKey: ["companion", user.id] });

        return {
          taskId,
          completed: true,
          xpAwarded: 0,
          bonusXP: 0,
          toastReason: null,
          wasAlreadyCompleted: true,
          isUndo: false,
          taskText: resolvedTaskText,
          habitSourceId: resolvedHabitSourceId,
          taskDate: resolvedTaskDate,
          taskDifficulty: resolvedTaskDifficulty,
          taskScheduledTime: resolvedTaskScheduledTime,
          taskCategory: resolvedTaskCategory,
          epicId: resolvedEpicId,
          epicTitle: resolvedEpicTitle,
          contactId: resolvedContactId,
          autoLogInteraction: resolvedAutoLogInteraction,
          contact: resolvedContact,
        };
      };

      // Allow undo if forceUndo is true, otherwise block unchecking
      if (wasAlreadyCompleted && !completed && !forceUndo) {
        throw new Error('Cannot uncheck completed tasks');
      }

      // Handle undo case - revert task and deduct XP
      if (!completed && forceUndo) {
        const { error } = await supabase
          .from('daily_tasks')
          .update({ completed: false, completed_at: null })
          .eq('id', remoteTaskId)
          .eq('user_id', user.id);

        if (error) throw error;
        if (localTask) {
          await persistLocalTaskRow({
            ...localTask,
            completed: false,
            completed_at: null,
          });
        }

        // Deduct the XP that was awarded
        if (normalizedTaskXP > 0) {
          await awardCustomXP(-normalizedTaskXP, 'task_undo', 'Quest undone', { task_id: remoteTaskId });
        }

        // If this was a habit-sourced task, remove the habit completion
        await syncHabitCompletionState(habitSourceId, taskDateValue, false);

        return { taskId, completed: false, xpAwarded: 0, wasAlreadyCompleted: true, isUndo: true, taskText, habitSourceId };
      }

      if (!completed) {
        const { error } = await supabase
          .from('daily_tasks')
          .update({ completed: false, completed_at: null })
          .eq('id', remoteTaskId)
          .eq('user_id', user.id);

        if (error) throw error;
        if (localTask) {
          await persistLocalTaskRow({
            ...localTask,
            completed: false,
            completed_at: null,
          });
        }

        // If this was a habit-sourced task, remove the habit completion
        await syncHabitCompletionState(habitSourceId, taskDateValue, false);

        return { taskId, completed: false, xpAwarded: 0, wasAlreadyCompleted, isUndo: false, taskText, habitSourceId };
      }

      if (wasAlreadyCompleted) {
        return reconcileCompletedTask(existingTask, existingTask?.completed_at ?? localTask?.completed_at ?? null);
      }

      const { bonusXP, toastReason } = await calculateGuildBonus(user.id, normalizedTaskXP);
      const totalXP = normalizedTaskXP + bonusXP;
      const completedAt = new Date().toISOString();

      const { data: updateResult, error: updateError } = await supabase
        .from('daily_tasks')
        .update({ completed: true, completed_at: completedAt })
        .eq('id', remoteTaskId)
        .eq('user_id', user.id)
        .eq('completed', false)
        .select();

      if (updateError) throw updateError;
      if (!updateResult || updateResult.length === 0) {
        const refetchedTask = await fetchToggleTaskRemoteState(remoteTaskId);

        if (refetchedTask?.completed_at) {
          return reconcileCompletedTask(refetchedTask, refetchedTask.completed_at);
        }

        throw new Error(refetchedTask ? 'Failed to confirm quest completion' : 'Task not found');
      }
      if (localTask) {
        await persistLocalTaskRow({
          ...localTask,
          completed: true,
          completed_at: completedAt,
        });
      }

      const awardResult = await awardCustomXP(totalXP, 'task_complete', toastReason, { task_id: remoteTaskId });
      const awardedXP = awardResult?.xpAwarded ?? 0;

      // If this is a habit-sourced task, sync with habit_completions
      await syncHabitCompletionState(habitSourceId, taskDateValue, true);

      return { 
        taskId, 
        completed: true, 
        xpAwarded: awardedXP, 
        bonusXP, 
        toastReason, 
        wasAlreadyCompleted, 
        isUndo: false, 
        taskText, 
        habitSourceId,
        taskDate: taskDateValue,
        taskDifficulty,
        taskScheduledTime,
        taskEstimatedDuration,
        taskScheduleTimezone,
        taskCategory,
        epicId,
        epicTitle,
        completionFeedback: variables.completionFeedback ?? null,
        completedAt,
        contactId,
        autoLogInteraction,
        contact,
      };
    }),
    onSuccess: async (result: any) => {
      const {
        completed,
        xpAwarded,
        toastReason,
        wasAlreadyCompleted,
        isUndo,
        taskId,
        taskText,
        habitSourceId,
        taskDate,
        taskDifficulty,
        taskScheduledTime,
        taskEstimatedDuration,
        taskScheduleTimezone,
        taskCategory,
        epicId,
        epicTitle,
        completionFeedback,
        completedAt,
        contactId,
      } = result ?? {};
      queryClient.invalidateQueries({ queryKey: ['daily-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['calendar-tasks'] });

      queryClient.invalidateQueries({ queryKey: ['manual-campaign-tasks'] });
      void queryClient.invalidateQueries({queryKey: ['campaign-milestone-activity']});
      if (epicId && !habitSourceId) {
        void queryClient.invalidateQueries({queryKey: ['milestones',epicId]});
        queryClient.invalidateQueries({ queryKey: ['epics'] });
      }
      if (habitSourceId) {
        queryClient.invalidateQueries({ queryKey: ['milestones'] });
        queryClient.invalidateQueries({ queryKey: ['ritual-history'] });
        queryClient.invalidateQueries({ queryKey: ['habit-completions'] });
        queryClient.invalidateQueries({ queryKey: ['habits'] });
        queryClient.invalidateQueries({ queryKey: ['habit-surfacing'] });
        queryClient.invalidateQueries({ queryKey: ['epics'] });
      }

      if (completed === false) {
        syncCompletionFeedbackQueuedDayCompletion(taskId, false, taskDate, completedAt);
      }

      if (result?.queued) {
        if (completed === true && !wasAlreadyCompleted) {
          syncCompletionFeedbackQueuedDayCompletion(taskId, true, taskDate, completedAt);
        }
        toast({
          title: "Quest update queued",
          description: "We'll sync this change when connection is restored.",
        });
        return;
      }

      // Handle undo success
      queryClient.invalidateQueries({ queryKey: ['companion-daily-celebration'] });
      if (isUndo) {
        if (typeof taskId === "string") {
          tasksAwaitingRedoFeedbackSuppression.current.add(taskId);
        }
        toast({ 
          title: "Quest undone", 
          description: "XP has been adjusted",
        });
        return;
      }

      if (completed && !wasAlreadyCompleted) {
        if (xpAwarded > 0) {
          showXPToast(xpAwarded, toastReason || 'Quest Complete!');
        }
        const now = completedAt ? new Date(completedAt) : new Date();
        const wasOnTime = isTaskCompletionOnTime(taskScheduledTime, now, {taskDate, estimatedDuration:taskEstimatedDuration, scheduleTimezone:taskScheduleTimezone});
        const disciplineAward = getTaskCompletionDisciplineAward({
          taskId,
          taskDate: taskDate || format(now, "yyyy-MM-dd"),
          habitSourceId: habitSourceId ?? null,
          scheduledTime: taskScheduledTime ?? null,
          completedAt: now,
          estimatedDuration: taskEstimatedDuration,
          scheduleTimezone: taskScheduleTimezone,
        });

        if (companion?.id && disciplineAward) {
          if (disciplineAward.kind === "habit_complete") {
            awardDisciplineForHabitCompletion({
              companionId: companion.id,
              habitId: disciplineAward.habitId,
              date: disciplineAward.date,
            }).catch(console.error);
          } else {
            awardDisciplineForPlannedTaskOnTime({
              companionId: companion.id,
              taskId: disciplineAward.taskId,
            }).catch(console.error);
          }
        }

        if (companion?.id) {
          awardBehaviorStat({
            companionId: companion.id,
            source: "task",
            sourceId: taskId,
            title: taskText,
            date: taskDate ?? null,
            category: taskCategory ?? null,
            difficulty: taskDifficulty ?? null,
            contactId: contactId ?? null,
          }).catch(console.error);
        }

        window.dispatchEvent(new CustomEvent('mission-completed'));
        window.dispatchEvent(new CustomEvent('quest-completed'));

        const shouldSuppressRedoFeedback = typeof taskId === "string"
          && tasksAwaitingRedoFeedbackSuppression.current.delete(taskId);
        const feedbackCompletedAt = typeof completedAt === "string"
          ? completedAt
          : now.toISOString();

        const completionFeedbackDaySignals = shouldSuppressRedoFeedback
          ? {}
          : getCompletionFeedbackDaySignals(
            taskId,
            taskDate,
            feedbackCompletedAt,
          );
        rememberCompletionFeedbackLocalDayCompletion(
          taskId,
          taskDate,
          feedbackCompletedAt,
        );
        if (!shouldSuppressRedoFeedback) {
          void triggerCompletionFeedback(
            {
              taskId,
              taskTitle: taskText,
              completionSource: completionFeedback?.completionSource ?? (habitSourceId ? "ritual" : "quest"),
              completedAt: feedbackCompletedAt,
              taskDate: taskDate ?? null,
              scheduledTime: taskScheduledTime ?? null,
              difficulty: taskDifficulty ?? null,
              category: taskCategory ?? null,
              habitSourceId: habitSourceId ?? null,
              epicId: epicId ?? null,
              epicTitle: epicTitle ?? null,
              completedAllRituals: completionFeedback?.completedAllRituals === true,
              firstRitualToday: completionFeedback?.firstRitualToday === true,
              ...completionFeedbackDaySignals,
            },
            {
              action: {
                label: "Undo",
                ariaLabel: `Undo completion for ${taskText}`,
                onSelect: () => {
                  toggleTask.mutate({
                    taskId,
                    completed: false,
                    xpReward: xpAwarded,
                    forceUndo: true,
                  });
                },
              },
            },
          ).catch((feedbackError) => {
            console.warn("[TaskMutations] Completion feedback failed:", feedbackError);
          });
        }

        console.log('[TaskMutations] About to track completion:', {
          taskId,
          taskText: taskText?.substring(0, 50),
          taskDifficulty,
          taskCategory,
        });
        
        try {
          await trackTaskCompletion({
            taskId,
            completedAt: now.toISOString(),
            difficulty: taskDifficulty || 'medium',
            scheduledTime: taskScheduledTime,
            actualCompletionHour: now.getHours(),
            dayOfWeek: now.getDay(),
            wasOnTime,
            category: taskCategory || undefined,
            taskText,
          });
          console.log('[TaskMutations] trackTaskCompletion succeeded');
        } catch (trackError) {
          console.error('[TaskMutations] trackTaskCompletion failed:', trackError);
        }
      }
    },
    onError: (error: Error, variables: ToggleTaskVariables) => {
      if (isQueueableWriteError(error)) {
        reportApiFailure(error, { source: "task_toggle_onError" });
        const queuedCompletedAt = variables.completed && !(variables.forceUndo ?? false)
          ? new Date().toISOString()
          : null;
        const queuedPayload = buildQueuedTogglePayload(variables, queuedCompletedAt);
        const completedForQueue = variables.completed && !(variables.forceUndo ?? false);
        const fallbackTaskDate = taskDate ?? format(new Date(), 'yyyy-MM-dd');
        syncCompletionFeedbackQueuedDayCompletion(
          variables.taskId,
          completedForQueue,
          fallbackTaskDate,
          queuedCompletedAt,
        );
        void (async () => {
          try {
            const localTask = await getPlannerRecord<DailyTask>('daily_tasks', variables.taskId);
            const habitSourceId = localTask?.habit_source_id ?? null;
            const taskDateValue = localTask?.task_date ?? fallbackTaskDate;

            if (taskDateValue !== fallbackTaskDate) {
              if (completedForQueue) {
                forgetCompletionFeedbackLocalDayCompletion(
                  variables.taskId,
                  fallbackTaskDate,
                  queuedCompletedAt,
                );
              }
              syncCompletionFeedbackQueuedDayCompletion(
                variables.taskId,
                completedForQueue,
                taskDateValue,
                queuedCompletedAt,
              );
            }

            if (!habitSourceId) return;
            const completionId = await persistLocalHabitCompletion(
              habitSourceId,
              taskDateValue,
              completedForQueue,
            );

            await queueAction({
              actionKind: "HABIT_COMPLETION_SET",
              entityType: "habit_completion",
              entityId: habitSourceId,
              payload: {
                completionId: completionId ?? undefined,
                habitId: habitSourceId,
                date: taskDateValue,
                completed: completedForQueue,
              },
            });
          } catch (queuePrepError) {
            console.warn("[TaskMutations] Failed to prepare queued completion side effects:", queuePrepError);
            syncCompletionFeedbackQueuedDayCompletion(
              variables.taskId,
              completedForQueue,
              fallbackTaskDate,
              queuedCompletedAt,
            );
          }
        })();
        void queueTaskAction("COMPLETE_TASK", queuedPayload);

        toast({
          title: "Quest update queued",
          description: "We'll sync this change when connection is restored.",
        });
        return;
      }

      reportApiFailure(error, { source: "task_toggle_onError_nonqueueable" });
      const errorMessage = error.message === 'Please wait...' 
        ? 'Please wait for the previous action to complete'
        : error.message.includes('Failed to fetch') || error.message.includes('Load failed')
        ? 'Network error. Please check your connection and try again.'
        : error.message;
      
      toast({ title: "Failed to toggle quest", description: errorMessage, variant: "destructive" });
    },
    retry: 2,
    retryDelay: 1000,
  });

  const deleteTask = useMutation({
    mutationFn: async (taskId: string) => withTaskSyncLock(async () => {
      if (!user?.id) throw new Error('User not authenticated');
      if (!taskId) throw new Error('Invalid task ID');
      const remoteTaskId = getRemoteTaskId(taskId);
      const [existingSubtasks, localTask, remoteTask] = await Promise.all([
        getLocalSubtasksForAnyTaskId<Array<{ id: string }>[number]>(taskId),
        getPlannerRecord<DailyTask>("daily_tasks", taskId),
        remoteTaskId !== taskId
          ? getPlannerRecord<DailyTask>("daily_tasks", remoteTaskId)
          : Promise.resolve(null),
      ]);
      const existingTask = localTask ?? remoteTask;
      const deletedTaskEntities: DeletedPlannerEntity[] = [
        {
          entityType: "task",
          entityId: taskId,
          title: existingTask?.task_text ?? null,
          metadata: {
            remoteTaskId,
            taskDate: existingTask?.task_date ?? null,
            epicId: existingTask?.epic_id ?? null,
            habitSourceId: existingTask?.habit_source_id ?? null,
          },
        },
        ...(remoteTaskId !== taskId
          ? [{
            entityType: "task" as const,
            entityId: remoteTaskId,
            title: existingTask?.task_text ?? null,
            metadata: {
              localTaskId: taskId,
              taskDate: existingTask?.task_date ?? null,
              epicId: existingTask?.epic_id ?? null,
              habitSourceId: existingTask?.habit_source_id ?? null,
            },
          }]
          : []),
      ];
      await forgetDeletedPlannerEntities({
        userId: user.id,
        source: "task_delete",
        entities: deletedTaskEntities,
      });
      await removePlannerRecord("daily_tasks", taskId);
      if (remoteTaskId !== taskId) {
        await removePlannerRecord("daily_tasks", remoteTaskId);
      }
      if (existingSubtasks.length > 0) {
        await removePlannerRecords("subtasks", existingSubtasks.map((subtask) => subtask.id));
      }
      
      if (shouldQueueWrites) {
        await queueTaskAction("DELETE_TASK", {
          taskId,
          remoteTaskId,
          taskTitle: existingTask?.task_text ?? null,
          taskDate: existingTask?.task_date ?? null,
          epicId: existingTask?.epic_id ?? null,
          habitSourceId: existingTask?.habit_source_id ?? null,
        });
        return { queued: true };
      }

      const { error } = await supabase
        .from('daily_tasks')
        .delete()
        .eq('id', remoteTaskId)
        .eq('user_id', user.id);
      
      if (error) throw error;
      return { queued: false };
    }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['daily-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['calendar-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['manual-campaign-tasks'] });
      void queryClient.invalidateQueries({queryKey: ['campaign-milestone-activity']});
      queryClient.invalidateQueries({ queryKey: ['epics'] });
      if ((result as { queued?: boolean } | undefined)?.queued) {
        toast({
          title: "Quest deletion queued",
          description: "We'll sync this deletion when connection is restored.",
        });
      }
    },
    onError: (error: Error, taskId) => {
      if (isQueueableWriteError(error)) {
        reportApiFailure(error, { source: "task_delete_onError" });
        void queueTaskAction("DELETE_TASK", {
          taskId,
          remoteTaskId: getRemoteTaskId(taskId),
        });
        toast({
          title: "Quest deletion queued",
          description: "We'll sync this deletion when connection is restored.",
        });
        return;
      }
      reportApiFailure(error, { source: "task_delete_onError_nonqueueable" });
      toast({ title: "Failed to delete quest", description: error.message, variant: "destructive" });
    },
  });

  const deleteSeries = useMutation({
    mutationFn: async (taskId:string) => withTaskSyncLock(async()=>{
      if(shouldQueueWrites)throw new Error("Connect and let your changes sync before deleting an entire series.");
      const ids=await deleteQuestSeriesRemote(getRemoteTaskId(taskId));
      // Clear every affected local day only after the server commits the deletion.
      for(const id of ids){const subtasks=await getLocalSubtasksForAnyTaskId<{id:string}>(id);if(subtasks.length)await removePlannerRecords("subtasks",subtasks.map(s=>s.id));}
      await removePlannerRecords("daily_tasks",ids);
      await forgetDeletedPlannerEntities({userId:getRequiredUserId(),source:"task_delete",entities:ids.map(id=>({entityType:"task" as const,entityId:id}))});
      return ids;
    }),
    onSuccess:()=>{for(const key of ['daily-tasks','calendar-tasks','manual-campaign-tasks','campaign-milestone-activity','epics','quest-planner-snapshot'])void queryClient.invalidateQueries({queryKey:[key]});},
  });

  // Restore a deleted task (for undo functionality)
  const restoreTask = useMutation({
    mutationFn: async (taskData: {
      task_text: string;
      task_date: string | null;
      xp_reward?: number;
      difficulty?: string | null;
      scheduled_time?: string | null;
      estimated_duration?: number | null;
      is_main_quest?: boolean;
      epic_id?: string | null;
      sort_order?: number | null;
      notes?: string | null;
      priority?: string | null;
      category?: string | null;
      habit_source_id?: string | null;
      is_recurring?: boolean;
      recurrence_pattern?: string | null;
      recurrence_days?: number[] | null;
      recurrence_month_days?: number[] | null;
      recurrence_custom_period?: "week" | "month" | null;
      recurrence_end_date?: string | null;
      reminder_enabled?: boolean;
      reminder_minutes_before?: number | null;
      reminder_offsets_minutes?: number[] | null;
      source?: string | null;
    }) => withTaskSyncLock(async () => {
      if (!user?.id) throw new Error('User not authenticated');
      const restoredTaskId = normalizeUuidLikeId(createOfflinePlannerId("task"));

      const normalizedScheduling = normalizeTaskSchedulingState({
        task_date: taskData.task_date ?? null,
        scheduled_time: taskData.scheduled_time ?? null,
        habit_source_id: taskData.habit_source_id ?? null,
        source: taskData.source ?? null,
      });
      const recurrenceWrite = buildRecurrenceWriteFields({
        recurrencePattern: taskData.recurrence_pattern,
        recurrenceDays: taskData.recurrence_days,
        recurrenceMonthDays: taskData.recurrence_month_days,
        recurrenceCustomPeriod: taskData.recurrence_custom_period,
        recurrenceEndDate: taskData.recurrence_end_date,
      });
      const reminderOffsets = resolveQuestReminderOffsets({
        reminderEnabled: taskData.reminder_enabled,
        reminderMinutesBefore: taskData.reminder_minutes_before,
        reminderOffsetsMinutes: taskData.reminder_offsets_minutes,
      });
      const reminderEnabled = reminderOffsets.length > 0;
      const reminderMinutesBefore = getPrimaryQuestReminderOffset(reminderOffsets);
      const insertPayload = {
        id: getRemoteTaskId(restoredTaskId),
        user_id: user.id,
        task_text: taskData.task_text,
        task_date: normalizedScheduling.task_date,
        xp_reward: taskData.xp_reward ?? 10,
        difficulty: taskData.difficulty ?? 'medium',
        scheduled_time: normalizedScheduling.scheduled_time,
        estimated_duration: taskData.estimated_duration,
        is_main_quest: taskData.is_main_quest ?? false,
        epic_id: taskData.epic_id,
        sort_order: taskData.sort_order,
        notes: taskData.notes,
        priority: taskData.priority,
        category: taskData.category,
        habit_source_id: taskData.habit_source_id,
        is_recurring: taskData.is_recurring ?? recurrenceWrite.hasRecurrence,
        ...recurrenceWrite.fields,
        reminder_enabled: reminderEnabled,
        reminder_minutes_before: reminderMinutesBefore,
        reminder_offsets_minutes: reminderOffsets,
        reminder_sent_offsets_minutes: [],
        source: normalizedScheduling.source ?? (normalizedScheduling.task_date === null ? 'inbox' : 'manual'),
      };

      await persistLocalTaskRow({
        ...(insertPayload as DailyTask),
        id: restoredTaskId,
        completed: false,
        completed_at: null,
        reminder_sent: false,
        reminder_sent_offsets_minutes: [],
        contact_id: null,
        auto_log_interaction: true,
        image_url: null,
        notes: taskData.notes ?? null,
        location: null,
        actual_time_spent: null,
        ai_generated: null,
        context_id: null,
        attachments: [],
        subtasks: [],
      });

      if (shouldQueueWrites) {
        await queueTaskAction("CREATE_TASK", {
          ...insertPayload,
          id: restoredTaskId,
        });
        return {
          ...(insertPayload as DailyTask),
          id: restoredTaskId,
          completed: false,
          completed_at: null,
          queued: true,
        };
      }

      try {
        const { data, error, fallbackUsed } = await runDailyTaskWriteWithRecurrenceFallback(
          insertPayload,
          (nextPayload) => supabase
            .from('daily_tasks')
            .insert(nextPayload as never)
            .select()
            .single(),
        );

        if (fallbackUsed) {
          console.warn('daily_tasks restore retried without month recurrence columns due to schema drift');
        }

        if (error) throw error;
        return data;
      } catch (error) {
        await rollbackLocalTaskCreate(restoredTaskId).catch((rollbackError) => {
          console.warn("Failed to roll back local restored quest after error:", rollbackError);
        });
        throw error;
      }
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['daily-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['calendar-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['manual-campaign-tasks'] });
      void queryClient.invalidateQueries({queryKey: ['campaign-milestone-activity']});
      queryClient.invalidateQueries({ queryKey: ['epics'] });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to restore quest", description: error.message, variant: "destructive" });
    },
  });

  const setMainQuest = useMutation({
    mutationFn: async (taskId: string) => withTaskSyncLock(async () => {
      if (!user?.id) throw new Error('User not authenticated');
      const remoteTaskId = getRemoteTaskId(taskId);
      const localTasksForDate = await getLocalTasksByDate<DailyTask>(user.id, taskDate);
      const task = localTasksForDate.find((candidate) => getRemoteTaskId(candidate.id) === remoteTaskId);

      if (!task) throw new Error('Task not found or access denied');

      await Promise.all(
        localTasksForDate.map((candidate) =>
          persistLocalTaskRow({
            ...candidate,
            is_main_quest: getRemoteTaskId(candidate.id) === remoteTaskId,
          }),
        ),
      );

      if (shouldQueueWrites) {
        await queueAction({
          actionKind: "TASK_SET_MAIN_QUEST",
          entityType: "task",
          entityId: taskId,
          payload: {
            taskId,
            taskDate,
          },
        });
        return { queued: true };
      }

      await supabase
        .from('daily_tasks')
        .update({ is_main_quest: false })
        .eq('user_id', user.id)
        .eq('task_date', taskDate);

      const { error: updateError } = await supabase
        .from('daily_tasks')
        .update({ is_main_quest: true })
        .eq('id', remoteTaskId)
        .eq('user_id', user.id);

      if (updateError) {
        await queueAction({
          actionKind: "TASK_SET_MAIN_QUEST",
          entityType: "task",
          entityId: taskId,
          payload: {
            taskId,
            taskDate,
          },
        });
        return { queued: true };
      }

      return { queued: false };
    }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['daily-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['calendar-tasks'] });
      toast({
        title: result?.queued ? "Main quest saved offline" : "Main quest updated!",
        description: result?.queued ? "We'll sync this change when connection is restored." : undefined,
      });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update main quest", description: error.message, variant: "destructive" });
    },
  });

  const updateTask = useMutation({
    mutationFn: async ({ taskId, updates, expectedOccurrence }: TaskUpdateVariables) => withTaskSyncLock(async () => {
      if (!user?.id) throw new Error('User not authenticated');
      const remoteTaskId = getRemoteTaskId(taskId);
      const localTask = await getLocalTaskRecord(taskId);
      if (expectedOccurrence) {
        if (shouldQueueWrites) throw new Error('Reconnect so I can check this occurrence again.');
        if (!updates.scheduled_time || Object.keys(updates).length !== 1 || remoteTaskId === expectedOccurrence.parentId)
          throw new Error('Choose an individual occurrence to move.');
        // Compare and update the dated child in one write. Never replay this as an unscoped offline update.
        const expected = expectedOccurrence;
        let query = supabase.from('daily_tasks')
          .update({ scheduled_time: updates.scheduled_time, ...(expected.parentId ? {recurrence_override: true} : {}) })
          .eq('id', remoteTaskId)
          .eq('user_id', user.id)
          .is('excluded_from_planner_at', null)
          .is('session_outcome', null)
          .eq('is_recurring', false)
          .is('habit_source_id', null)
          .eq('completed', false)
          .eq('task_date', expected.date)
          .eq('scheduled_time', expected.time)
          .eq('task_text', expected.title);
        query = expected.parentId === null ? query.is('parent_template_id', null) : query.eq('parent_template_id', expected.parentId);
        query = expected.duration === null ? query.is('estimated_duration', null) : query.eq('estimated_duration', expected.duration);
        query = expected.timezone === null ? query.is('schedule_timezone', null) : query.eq('schedule_timezone', expected.timezone);
        query = expected.end === null ? query.is('schedule_end_time', null) : query.eq('schedule_end_time', expected.end);
        const { data, error } = await query.select('id,scheduled_time,schedule_end_time,recurrence_override').maybeSingle();
        if (error) throw error;
        if (!data) throw new Error('This occurrence changed before the move. Ask me to check it again.');
        if (localTask) await persistLocalTaskRow({ ...localTask, ...data });
        return {
          normalizedToInbox: false, strippedScheduledTime: false, movedFromInboxToScheduled: false,
          attachmentsSkippedDueToSchema: false, queued: false,
        };
      }
      updates = canonicalScheduleChange(localTask, updates);
      let normalizedToInbox = false;
      let strippedScheduledTime = false;
      let movedFromInboxToScheduled = false;
      let attachmentsSkippedDueToSchema = false;
      let existingScheduling:
        | {
          task_date: string | null;
          scheduled_time: string | null;
          habit_source_id: string | null;
          source?: string | null;
          recurrence_pattern?: string | null;
        }
        | null = null;

      // Build update object with only provided fields
      const updateData: Record<string, unknown> = {};
      if (updates.schedule_timezone !== undefined) updateData.schedule_timezone = updates.schedule_timezone;
      if (updates.flexibility !== undefined) {updateData.flexibility=updates.flexibility; updateData.must_calendar_block=updates.flexibility === "fixed";}
      
      if (updates.task_text !== undefined) {
        updateData.task_text = updates.task_text;
      }
      if (updates.task_date !== undefined) {
        updateData.task_date = updates.task_date;
      }
      if (updates.difficulty !== undefined) {
        updateData.difficulty = updates.difficulty;
      }
      if (updates.scheduled_time !== undefined) {
        updateData.scheduled_time = updates.scheduled_time;
      }
      if (updates.estimated_duration !== undefined) {
        updateData.estimated_duration = updates.estimated_duration;
      }
      if (updates.recurrence_pattern !== undefined) {
        updateData.recurrence_pattern = updates.recurrence_pattern;
      }
      if (updates.recurrence_days !== undefined) {
        updateData.recurrence_days = updates.recurrence_days;
      }
      if (updates.recurrence_month_days !== undefined) {
        updateData.recurrence_month_days = updates.recurrence_month_days;
      }
      if (updates.recurrence_custom_period !== undefined) {
        updateData.recurrence_custom_period = updates.recurrence_custom_period;
      }
      if (updates.recurrence_end_date !== undefined) {
        updateData.recurrence_end_date = updates.recurrence_end_date;
      }
      if (
        updates.reminder_enabled !== undefined
        || updates.reminder_minutes_before !== undefined
        || updates.reminder_offsets_minutes !== undefined
      ) {
        let reminderOffsets: number[];

        if (updates.reminder_enabled === false) {
          reminderOffsets = [];
        } else if (updates.reminder_offsets_minutes !== undefined) {
          reminderOffsets = resolveQuestReminderOffsets({
            reminderEnabled: updates.reminder_enabled ?? false,
            reminderMinutesBefore: updates.reminder_minutes_before ?? localTask?.reminder_minutes_before,
            reminderOffsetsMinutes: updates.reminder_offsets_minutes,
          });
        } else if (updates.reminder_minutes_before !== undefined) {
          reminderOffsets = resolveQuestReminderOffsets({
            reminderEnabled: updates.reminder_enabled ?? true,
            reminderMinutesBefore: updates.reminder_minutes_before,
            reminderOffsetsMinutes: null,
          });
        } else {
          reminderOffsets = resolveQuestReminderOffsets({
            reminderEnabled: updates.reminder_enabled ?? localTask?.reminder_enabled,
            reminderMinutesBefore: localTask?.reminder_minutes_before,
            reminderOffsetsMinutes: localTask?.reminder_offsets_minutes,
          });
        }

        updateData.reminder_enabled = reminderOffsets.length > 0;
        updateData.reminder_minutes_before = getPrimaryQuestReminderOffset(reminderOffsets);
        updateData.reminder_offsets_minutes = reminderOffsets;
        updateData.reminder_sent = false;
        updateData.reminder_sent_offsets_minutes = [];
      }
      if (updates.notes !== undefined) {
        updateData.notes = updates.notes;
      }
      
      // Handle category with validation
      if (updates.category !== undefined || updates.task_text !== undefined) {
        const validatedCategory = updates.category && validCategories.includes(updates.category as TaskCategory)
          ? updates.category
          : updates.task_text 
            ? detectCategory(updates.task_text, updates.category || undefined)
            : updates.category;
        updateData.category = validatedCategory;
      }
      
      // Handle image_url
      if (updates.image_url !== undefined) {
        updateData.image_url = updates.image_url;
      }

      const hasAttachmentUpdates = updates.attachments !== undefined;
      if (hasAttachmentUpdates) {
        updateData.image_url = firstImageFromAttachments(updates.attachments) ?? null;
      }
      
      // Handle location
      if (updates.location !== undefined) {
        updateData.location = updates.location;
      }

      const recurrenceFieldsUpdated = (
        updates.recurrence_pattern !== undefined
        || updates.recurrence_days !== undefined
        || updates.recurrence_month_days !== undefined
        || updates.recurrence_custom_period !== undefined
        || updates.recurrence_end_date !== undefined
      );

      if (!shouldQueueWrites && (
        updates.task_date !== undefined
        || updates.scheduled_time !== undefined
        || recurrenceFieldsUpdated
      )) {
        existingScheduling = await fetchTaskSchedulingState(taskId);
      }

      if (!shouldQueueWrites && (updates.task_date !== undefined || updates.scheduled_time !== undefined)) {
        if (!existingScheduling) {
          existingScheduling = await fetchTaskSchedulingState(taskId);
        }

        const normalizedScheduling = normalizeTaskSchedulingUpdate(existingScheduling, {
          task_date: updates.task_date,
          scheduled_time: updates.scheduled_time,
        });

        updateData.task_date = normalizedScheduling.task_date;
        updateData.scheduled_time = normalizedScheduling.scheduled_time;

        if (normalizedScheduling.source !== existingScheduling.source) {
          updateData.source = normalizedScheduling.source;
        }

        normalizedToInbox = normalizedScheduling.normalizedToInbox;
        strippedScheduledTime = normalizedScheduling.strippedScheduledTime;
        movedFromInboxToScheduled = normalizedScheduling.movedFromInboxToScheduled;
      }

      const nextRecurrencePattern = normalizeRecurrencePattern(
        updates.recurrence_pattern !== undefined
          ? updates.recurrence_pattern
          : (existingScheduling?.recurrence_pattern as string | null | undefined) ?? null,
      );
      const nextScheduledTime: string | null = typeof updateData.scheduled_time === 'string' || updateData.scheduled_time === null
        ? (updateData.scheduled_time as string | null)
        : (existingScheduling?.scheduled_time as string | null | undefined) ?? null;

      if (recurrenceFieldsUpdated) {
        updateData.is_recurring = hasRecurrencePattern(nextRecurrencePattern);
      }

      if (recurrenceRequiresScheduledTime(nextRecurrencePattern, nextScheduledTime)) {
        throw buildRecurrenceRequiresScheduledTimeError();
      }

      if (
        shouldQueueWrites
        && updates.recurrence_pattern !== undefined
        && hasRecurrencePattern(updates.recurrence_pattern)
        && updates.scheduled_time !== undefined
        && !updates.scheduled_time
      ) {
        throw buildRecurrenceRequiresScheduledTimeError();
      }

      if (Object.keys(updateData).length === 0) {
        return {
          normalizedToInbox,
          strippedScheduledTime,
          movedFromInboxToScheduled,
          attachmentsSkippedDueToSchema,
          queued: false,
        };
      }

      if (localTask) {
        await persistLocalTaskRow({
          ...localTask,
          ...updateData,
          attachments: updates.attachments !== undefined
            ? updates.attachments.map((attachment) => ({
              fileUrl: attachment.fileUrl,
              filePath: attachment.filePath,
              fileName: attachment.fileName,
              mimeType: attachment.mimeType,
              fileSizeBytes: attachment.fileSizeBytes,
              isImage: attachment.isImage,
              sortOrder: attachment.sortOrder,
            }))
            : localTask.attachments,
        });
      }

      if (shouldQueueWrites) {
        await queueTaskAction("UPDATE_TASK", buildQueuedTaskUpdatePayload(taskId, updateData));
        return {
          normalizedToInbox,
          strippedScheduledTime,
          movedFromInboxToScheduled,
          attachmentsSkippedDueToSchema,
          queued: true,
        };
      }

      const { error, fallbackUsed } = await runDailyTaskWriteWithRecurrenceFallback(
        updateData,
        (nextPayload) => supabase
          .from('daily_tasks')
          .update(nextPayload as never)
          .eq('id', remoteTaskId)
          .eq('user_id', user.id),
      );

      if (fallbackUsed) {
        console.warn('daily_tasks update retried without month recurrence columns due to schema drift');
      }

      if (error) throw error;

      if (hasAttachmentUpdates) {
        const attachmentPersistResult = await persistTaskAttachments(remoteTaskId, updates.attachments ?? [], {
          replaceExisting: true,
        });
        attachmentsSkippedDueToSchema = attachmentPersistResult.attachmentsSkippedDueToSchema;
      }

      return {
        normalizedToInbox,
        strippedScheduledTime,
        movedFromInboxToScheduled,
        attachmentsSkippedDueToSchema,
        queued: false,
      };
    }),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['daily-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['calendar-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['manual-campaign-tasks'] });
      void queryClient.invalidateQueries({queryKey: ['campaign-milestone-activity']});

      if (data?.queued) {
        toast({
          title: "Quest update queued",
          description: "We'll sync this change when connection is restored.",
        });
        return;
      }

      if (data?.attachmentsSkippedDueToSchema) {
        toast({
          title: "Attachments unavailable",
          description: "Quest saved, but attachments could not be stored. Please try again after the backend migration finishes.",
        });
      }

      const definedFields = Object.entries(variables.updates)
        .filter(([, value]) => value !== undefined)
        .map(([key]) => key);
      const isScheduledTimeOnlyUpdate = definedFields.length === 1 && definedFields[0] === 'scheduled_time';

      if (data?.normalizedToInbox) {
        toast({
          title: "Moved to Inbox",
          description: "Regular quests without a time are kept in Inbox.",
        });
        return;
      }

      if (data?.movedFromInboxToScheduled) {
        toast({
          title: "Moved to Quests",
          description: "Added a time, so this quest is now scheduled in Quests.",
        });
        return;
      }

      if (!isScheduledTimeOnlyUpdate) {
        toast({ title: "Quest updated!" });
      }
    },
    onError: (error: Error, variables: TaskUpdateVariables) => {
      if (!variables.expectedOccurrence && isQueueableWriteError(error)) {
        reportApiFailure(error, { source: "task_update_onError" });
        void queueTaskAction("UPDATE_TASK", buildQueuedTaskUpdatePayload(variables.taskId, variables.updates));

        toast({
          title: "Quest update queued",
          description: "We'll sync this change when connection is restored.",
        });
        return;
      }

      reportApiFailure(error, { source: "task_update_onError_nonqueueable" });
      toast({
        title: "Failed to update quest",
        description: getTaskMutationErrorMessage(error),
        variant: "destructive",
      });
    },
  });

  const reorderTasks = useMutation({
    mutationFn: async (reorderedTasks: { id: string; sort_order: number }[]) => withTaskSyncLock(async () => {
      if (!user?.id) throw new Error('User not authenticated');

      for (const task of reorderedTasks) {
        const localTask = await getLocalTaskRecord(task.id);
        if (localTask) {
          await persistLocalTaskRow({
            ...localTask,
            sort_order: task.sort_order,
          });
        }
      }

      if (shouldQueueWrites) {
        await Promise.all(
          reorderedTasks.map((task) =>
            queueTaskAction("UPDATE_TASK", {
              taskId: task.id,
              updates: { sort_order: task.sort_order },
            }),
          ),
        );
        return { queued: true };
      }

      // Update all tasks with their new sort order
      for (const task of reorderedTasks) {
        const remoteTaskId = getRemoteTaskId(task.id);
        const { error } = await supabase
          .from('daily_tasks')
          .update({ sort_order: task.sort_order })
          .eq('id', remoteTaskId)
          .eq('user_id', user.id);

        if (error) {
          await queueTaskAction("UPDATE_TASK", {
            taskId: task.id,
            updates: { sort_order: task.sort_order },
          });
        }
      }
      return { queued: false };
    }),
    onMutate: async (reorderedTasks: { id: string; sort_order: number }[]) => {
      // Cancel outgoing refetches to prevent race conditions
      await queryClient.cancelQueries({ queryKey: ['daily-tasks'] });
      await queryClient.cancelQueries({ queryKey: ['calendar-tasks'] });

      // Snapshot previous values for rollback
      const previousDailyTasks = queryClient.getQueriesData({ queryKey: ['daily-tasks'] });
      const previousCalendarTasks = queryClient.getQueriesData({ queryKey: ['calendar-tasks'] });

      // Create a map of new sort orders
      const sortOrderMap = new Map(reorderedTasks.map(t => [t.id, t.sort_order]));

      // Optimistically update all daily-tasks queries
      queryClient.setQueriesData({ queryKey: ['daily-tasks'] }, (old: any) => {
        if (!old || !Array.isArray(old)) return old;
        return [...old]
          .map(task => ({
            ...task,
            sort_order: sortOrderMap.has(task.id) 
              ? sortOrderMap.get(task.id) 
              : task.sort_order
          }))
          .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999));
      });

      // Optimistically update all calendar-tasks queries
      queryClient.setQueriesData({ queryKey: ['calendar-tasks'] }, (old: any) => {
        if (!old || !Array.isArray(old)) return old;
        return [...old]
          .map(task => ({
            ...task,
            sort_order: sortOrderMap.has(task.id) 
              ? sortOrderMap.get(task.id) 
              : task.sort_order
          }))
          .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999));
      });

      return { previousDailyTasks, previousCalendarTasks };
    },
    onError: (error: Error, _params, context) => {
      // Rollback to previous state on error
      if (context?.previousDailyTasks) {
        context.previousDailyTasks.forEach(([queryKey, data]: [any, any]) => {
          queryClient.setQueryData(queryKey, data);
        });
      }
      if (context?.previousCalendarTasks) {
        context.previousCalendarTasks.forEach(([queryKey, data]: [any, any]) => {
          queryClient.setQueryData(queryKey, data);
        });
      }
      toast({ title: "Failed to reorder quests", description: error.message, variant: "destructive" });
    },
    onSettled: () => {
      // Sync with server after mutation settles
      queryClient.invalidateQueries({ queryKey: ['daily-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['calendar-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['manual-campaign-tasks'] });
      void queryClient.invalidateQueries({queryKey: ['campaign-milestone-activity']});
    },
  });

  // Move task to a different time section
  const moveTaskToSection = useMutation({
    mutationFn: async ({ taskId, targetSection }: {
      taskId: string;
      targetSection: 'morning' | 'afternoon' | 'evening' | 'unscheduled';
    }) => withTaskSyncLock(async () => {
      if (!user?.id) throw new Error('User not authenticated');
      const remoteTaskId = getRemoteTaskId(taskId);
      const localTask = await getLocalTaskRecord(taskId);
      
      // Map section to scheduled_time
      const sectionTimeMap: Record<string, string | null> = {
        morning: '09:00',
        afternoon: '14:00',
        evening: '19:00',
        unscheduled: null,
      };

      const newTime = sectionTimeMap[targetSection];
      const existingScheduling = await fetchTaskSchedulingState(taskId);
      const normalizedScheduling = normalizeTaskSchedulingUpdate(existingScheduling, canonicalScheduleChange(localTask, {
        scheduled_time: newTime,
      }));

      const updateData: Record<string, unknown> = {
        task_date: normalizedScheduling.task_date,
        scheduled_time: normalizedScheduling.scheduled_time,
        sort_order: 0, // Place at top of new section
      };

      if (normalizedScheduling.source !== existingScheduling.source) {
        updateData.source = normalizedScheduling.source;
      }

      if (localTask) {
        await persistLocalTaskRow({
          ...localTask,
          ...(updateData as Partial<DailyTask>),
        });
      }

      if (shouldQueueWrites) {
        await queueTaskAction("UPDATE_TASK", {
          taskId,
          updates: updateData,
        });
        return { ...normalizedScheduling, queued: true };
      }

      const { error } = await supabase
        .from('daily_tasks')
        .update(updateData)
        .eq('id', remoteTaskId)
        .eq('user_id', user.id);

      if (error) {
        await queueTaskAction("UPDATE_TASK", {
          taskId,
          updates: updateData,
        });
        return { ...normalizedScheduling, queued: true };
      }
      return { ...normalizedScheduling, queued: false };
    }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['daily-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['calendar-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['manual-campaign-tasks'] });
      void queryClient.invalidateQueries({queryKey: ['campaign-milestone-activity']});
      if (data?.queued) {
        toast({
          title: "Quest move queued",
          description: "We'll sync this move when connection is restored.",
        });
      }
      if (data?.normalizedToInbox) {
        toast({
          title: "Moved to Inbox",
          description: "Regular quests without a time are kept in Inbox.",
        });
      }
    },
    onError: (error: Error) => {
      toast({ title: "Failed to move quest", description: error.message, variant: "destructive" });
    },
  });

  // Move task to a different date (cross-day drag)
  const moveTaskToDate = useMutation({
    mutationFn: async ({ taskId, targetDate }: {
      taskId: string;
      targetDate: string;
    }) => withTaskSyncLock(async () => {
      if (!user?.id) throw new Error('User not authenticated');
      const remoteTaskId = getRemoteTaskId(taskId);
      const localTask = await getLocalTaskRecord(taskId);
      const existingScheduling = await fetchTaskSchedulingState(taskId);
      const normalizedScheduling = normalizeTaskSchedulingUpdate(existingScheduling, canonicalScheduleChange(localTask, {
        task_date: targetDate, scheduled_time: localTask ? projectQuest(localTask).scheduled_time : existingScheduling.scheduled_time,
      }));

      const updateData: Record<string, unknown> = {
        task_date: normalizedScheduling.task_date,
        scheduled_time: normalizedScheduling.scheduled_time,
        sort_order: 0,
      };

      if (normalizedScheduling.source !== existingScheduling.source) {
        updateData.source = normalizedScheduling.source;
      }

      if (localTask) {
        await persistLocalTaskRow({
          ...localTask,
          ...(updateData as Partial<DailyTask>),
        });
      }

      if (shouldQueueWrites) {
        await queueTaskAction("UPDATE_TASK", {
          taskId,
          updates: updateData,
        });
        return {
          taskId,
          targetDate: normalizedScheduling.task_date,
          normalizedToInbox: normalizedScheduling.normalizedToInbox,
          queued: true,
        };
      }

      const { error } = await supabase
        .from('daily_tasks')
        .update(updateData)
        .eq('id', remoteTaskId)
        .eq('user_id', user.id);

      if (error) {
        await queueTaskAction("UPDATE_TASK", {
          taskId,
          updates: updateData,
        });
        return {
          taskId,
          targetDate: normalizedScheduling.task_date,
          normalizedToInbox: normalizedScheduling.normalizedToInbox,
          queued: true,
        };
      }
      return {
        taskId,
        targetDate: normalizedScheduling.task_date,
        normalizedToInbox: normalizedScheduling.normalizedToInbox,
        queued: false,
      };
    }),
    onMutate: async () => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['daily-tasks'] });
      await queryClient.cancelQueries({ queryKey: ['calendar-tasks'] });

      // Snapshot previous values
      const previousDaily = queryClient.getQueriesData({ queryKey: ['daily-tasks'] });
      const previousCalendar = queryClient.getQueriesData({ queryKey: ['calendar-tasks'] });

      return { previousDaily, previousCalendar };
    },
    onError: (error: Error, _vars, context) => {
      // Rollback on error
      if (context?.previousDaily) {
        context.previousDaily.forEach(([key, data]) => queryClient.setQueryData(key, data));
      }
      if (context?.previousCalendar) {
        context.previousCalendar.forEach(([key, data]) => queryClient.setQueryData(key, data));
      }
      toast({ title: "Failed to move quest", description: error.message, variant: "destructive" });
    },
    onSuccess: (data) => {
      if (data?.queued) {
        toast({
          title: "Quest move queued",
          description: "We'll sync this move when connection is restored.",
        });
      }
      if (data?.normalizedToInbox) {
        toast({
          title: "Moved to Inbox",
          description: "Regular quests without a time are kept in Inbox.",
        });
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['daily-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['calendar-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['manual-campaign-tasks'] });
      void queryClient.invalidateQueries({queryKey: ['campaign-milestone-activity']});
    },
  });

  return {
    addTask: addTask.mutateAsync,
    toggleTask: toggleTask.mutate,
    toggleTaskAsync: toggleTask.mutateAsync,
    deleteTask: deleteTask.mutateAsync,
    deleteQuestSeries: deleteSeries.mutateAsync,
    restoreTask: restoreTask.mutateAsync,
    setMainQuest: setMainQuest.mutate,
    updateTask: updateTask.mutateAsync,
    reorderTasks: reorderTasks.mutate,
    moveTaskToSection: moveTaskToSection.mutate,
    moveTaskToDate: moveTaskToDate.mutate,
    moveTaskToDateAsync: moveTaskToDate.mutateAsync,
    isAdding: addTask.isPending,
    isToggling: toggleTask.isPending,
    isDeleting: deleteTask.isPending || deleteSeries.isPending,
    isRestoring: restoreTask.isPending,
    isUpdating: updateTask.isPending,
    isReordering: reorderTasks.isPending,
    isMoving: moveTaskToSection.isPending,
    isMovingDate: moveTaskToDate.isPending,
  };
};

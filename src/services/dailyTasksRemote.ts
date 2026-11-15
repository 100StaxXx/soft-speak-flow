import type { QuestCreditFields } from "@/components/calendar/QuestCredit";
import { materializeQuests } from './materializeQuests';
import { shiftCommitmentDate } from '../../supabase/functions/_shared/commitmentSchedule';
import { supabase } from "@/integrations/supabase/client";
import type { TaskAttachment } from "@/types/questAttachments";
import { createQuestAttachmentSignedUrlMap } from "@/utils/questAttachmentUrls";

export interface DailySubtask {
  id: string;
  title: string;
  completed: boolean | null;
  sort_order: number | null;
}

export interface DailyTask extends QuestCreditFields {
  session_outcome?: string | null;
  session_series_anchor?: string | null;
  id: string;
  schedule_timezone?: string | null;
  schedule_end_time?: string | null;
  schedule_source_date?: string | null;
  schedule_source_time?: string | null;
  recurrence_override?: boolean;
  manual_series_id?: string | null;
  user_id: string;
  task_text: string;
  difficulty: string | null;
  xp_reward: number;
  task_date: string | null;
  completed: boolean | null;
  completed_at: string | null;
  excluded_from_planner_at?: string | null;
  is_main_quest: boolean | null;
  scheduled_time: string | null;
  estimated_duration: number | null;
  recurrence_pattern: string | null;
  recurrence_days: number[] | null;
  recurrence_month_days?: number[] | null;
  recurrence_custom_period?: "week" | "month" | null;
  recurrence_end_date?: string | null;
  is_recurring: boolean | null;
  reminder_enabled: boolean | null;
  reminder_minutes_before: number | null;
  reminder_offsets_minutes?: number[] | null;
  reminder_sent_offsets_minutes?: number[] | null;
  reminder_sent: boolean | null;
  parent_template_id: string | null;
  category: string | null;
  is_bonus: boolean | null;
  created_at: string | null;
  priority: string | null;
  flexibility?: "fixed" | "preferred" | "flexible" | null;
  energy_type?: "deep" | "admin" | "physical" | "errand" | "social" | "creative" | "recovery" | null;
  must_calendar_block?: boolean | null;
  deadline_at?: string | null;
  is_top_three: boolean | null;
  actual_time_spent: number | null;
  ai_generated: boolean | null;
  context_id: string | null;
  source: string | null;
  habit_source_id: string | null;
  epic_id: string | null;
  epic_title?: string | null;
  sort_order?: number | null;
  contact_id: string | null;
  auto_log_interaction: boolean | null;
  contact?: {
    id: string;
    name: string;
    avatar_url: string | null;
  } | null;
  image_url: string | null;
  attachments?: TaskAttachment[];
  notes: string | null;
  location: string | null;
  subtasks?: DailySubtask[];
}

const DAILY_TASKS_SELECT_WITH_ATTACHMENTS = `
  *,
  epics(title),
  contact:contacts!contact_id(id, name, avatar_url),
  subtasks(id, title, completed, sort_order),
  task_attachments(id, task_id, file_url, file_path, file_name, mime_type, file_size_bytes, is_image, sort_order, created_at)
`;
const DAILY_TASKS_SELECT_WITHOUT_ATTACHMENTS = `
  *,
  epics(title),
  contact:contacts!contact_id(id, name, avatar_url),
  subtasks(id, title, completed, sort_order)
`;

export async function selectWithAgendaCredit<T extends { error: { message?: string } | null }>(
  select: string, fetch: (columns: string) => PromiseLike<T>,
): Promise<T> {
  const result = await fetch(select + ", agenda_milestone_credit");
  if (result.error?.message?.includes("agenda_milestone_credit")) return fetch(select);
  return result;
}

export const NETWORK_TASK_FETCH_ERROR_MESSAGE = "Network error. Please check your connection and try again.";

function isNetworkFetchFailure(error: { message?: string } | null): boolean {
  const message = error?.message?.toLowerCase() ?? "";
  return message.includes("load failed")
    || message.includes("failed to fetch")
    || message.includes("network request failed")
    || message.includes("typeerror: failed to fetch");
}

function isTaskAttachmentsRelationError(
  error: { code?: string; message?: string; details?: string; hint?: string } | null,
): boolean {
  if (!error) return false;

  const code = (error.code ?? "").toUpperCase();
  const haystack = `${error.message ?? ""} ${error.details ?? ""} ${error.hint ?? ""}`.toLowerCase();

  return haystack.includes("task_attachments")
    && (
      code.startsWith("PGRST")
      || haystack.includes("relationship")
      || haystack.includes("embed")
      || haystack.includes("could not find")
    );
}

async function mapDailyTaskRows(data: unknown[] | null | undefined): Promise<DailyTask[]> {
  const rawTasks = (data || []) as unknown as Array<DailyTask & Record<string, unknown>>;
  const signedUrlMap = await createQuestAttachmentSignedUrlMap(
    rawTasks.flatMap((task) =>
      (((task.task_attachments as Array<{ file_path: string }> | null) ?? []).map((attachment) => attachment.file_path)),
    ),
  );

  return rawTasks.map((task) => {
    const attachments = (((task.task_attachments as Array<{
      id: string;
      task_id: string;
      file_url: string;
      file_path: string;
      file_name: string;
      mime_type: string;
      file_size_bytes: number;
      is_image: boolean;
      sort_order: number | null;
      created_at: string;
    }> | null) ?? [])
      .slice()
      .sort((a, b) => (a.sort_order ?? Number.MAX_SAFE_INTEGER) - (b.sort_order ?? Number.MAX_SAFE_INTEGER))
      .map((attachment) => ({
        id: attachment.id,
        taskId: attachment.task_id,
        fileUrl: signedUrlMap.get(attachment.file_path) ?? attachment.file_url,
        filePath: attachment.file_path,
        fileName: attachment.file_name,
        mimeType: attachment.mime_type,
        fileSizeBytes: attachment.file_size_bytes,
        isImage: attachment.is_image,
        sortOrder: attachment.sort_order ?? undefined,
        createdAt: attachment.created_at,
      })));

    return {
      ...task,
      epic_title: (task.epics as { title: string } | null)?.title || null,
      contact: task.contact as { id: string; name: string; avatar_url: string | null } | null,
      image_url: attachments.find((attachment) => attachment.isImage)?.fileUrl ?? task.image_url,
      subtasks: ((task.subtasks as DailySubtask[] | null) ?? [])
        .slice()
        .sort((a, b) => (a.sort_order ?? Number.MAX_SAFE_INTEGER) - (b.sort_order ?? Number.MAX_SAFE_INTEGER)),
      attachments,
    };
  }) as DailyTask[];
}

function throwDailyTasksFetchError(error: { message?: string } | null, label: string): never {
  if (isNetworkFetchFailure(error)) {
    console.warn(`${label} (network):`, {
      message: error?.message,
    });
    throw new Error(NETWORK_TASK_FETCH_ERROR_MESSAGE);
  }

  console.error(label, error);
  throw error;
}

export async function fetchDailyTasksRemote(userId: string, taskDate: string): Promise<DailyTask[]> {
  await materializeQuests(taskDate);
  const fetchWithSelect = (selectClause: string) =>
    supabase
      .from("daily_tasks")
      .select(selectClause)
      .eq("user_id", userId)
      .or(`task_date.eq.${taskDate},and(schedule_timezone.not.is.null,task_date.gte.${shiftCommitmentDate(taskDate,-1)},task_date.lte.${shiftCommitmentDate(taskDate,1)})`)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

  let { data, error } = await selectWithAgendaCredit(DAILY_TASKS_SELECT_WITH_ATTACHMENTS, fetchWithSelect);

  if (isTaskAttachmentsRelationError(error)) {
    console.warn("daily_tasks query could not embed task_attachments, retrying without attachments relation");
    ({ data, error } = await selectWithAgendaCredit(DAILY_TASKS_SELECT_WITHOUT_ATTACHMENTS, fetchWithSelect));
  }

  if (error) {
    throwDailyTasksFetchError(error, "Failed to fetch daily tasks");
  }

  return mapDailyTaskRows(data);
}

export async function fetchDailyTaskByIdRemote(userId: string, taskId: string): Promise<DailyTask | null> {
  const fetchWithSelect = (selectClause: string) =>
    supabase
      .from("daily_tasks")
      .select(selectClause)
      .eq("user_id", userId)
      .eq("id", taskId)
      .maybeSingle();

  let { data, error } = await selectWithAgendaCredit(DAILY_TASKS_SELECT_WITH_ATTACHMENTS, fetchWithSelect);

  if (isTaskAttachmentsRelationError(error)) {
    console.warn("daily_tasks by id query could not embed task_attachments, retrying without attachments relation");
    ({ data, error } = await selectWithAgendaCredit(DAILY_TASKS_SELECT_WITHOUT_ATTACHMENTS, fetchWithSelect));
  }

  if (error) {
    throwDailyTasksFetchError(error, "Failed to fetch daily task by id");
  }

  return (await mapDailyTaskRows(data ? [data] : [])).at(0) ?? null;
}

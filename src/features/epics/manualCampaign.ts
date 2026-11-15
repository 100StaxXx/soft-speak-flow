import { addDays, differenceInCalendarDays, format, isValid, parseISO } from "date-fns";

export interface ManualCampaignTask {
  id: string;
  title: string;
  date: string;
  time: string;
  minutes: number;
  repeat: "none" | "daily" | "weekly";
  repeatUntil: string;
  notes: string;
}
export interface ManualMilestone {
  id: string;
  title: string;
  doneWhen: string;
  targetDate: string;
  taskIds: string[];
  helperIds?: string[];
  targetCount: number | null;
}

export interface ManualCampaignDraft {
  milestones?: ManualMilestone[];
  id: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  tasks: ManualCampaignTask[];
}
export function isManualCampaignDraft(value: unknown): value is ManualCampaignDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Record<string, unknown>;
  return ["id", "title", "description", "startDate", "endDate"].every(key => typeof draft[key] === "string")
    && (draft.milestones === undefined || (Array.isArray(draft.milestones) && draft.milestones.length <= 100
      && draft.milestones.every(m => m && ["id", "title", "doneWhen", "targetDate"].every(key => typeof m[key] === "string")
        && (m.helperIds === undefined || (Array.isArray(m.helperIds) && m.helperIds.every((id: unknown) => typeof id === "string")))
        && Array.isArray(m.taskIds) && m.taskIds.every((id: unknown) => typeof id === "string")
        && (m.targetCount === null || Number.isInteger(m.targetCount)))))
    && Array.isArray(draft.tasks) && draft.tasks.length <= 100
    && draft.tasks.every(task => task && typeof task === "object"
      && ["id", "title", "date", "time", "repeatUntil", "notes"].every(key => typeof task[key] === "string")
      && typeof task.minutes === "number" && ["none", "daily", "weekly"].includes(task.repeat));
}
export const newManualTask = (date: string): ManualCampaignTask => ({
  id: crypto.randomUUID(), title: "", date, time: "", minutes: 30, repeat: "none", repeatUntil: date, notes: "",
});
export const newManualCampaign = (): ManualCampaignDraft => {
  const today = format(new Date(), "yyyy-MM-dd");
  return { id: crypto.randomUUID(), title: "", description: "", startDate: today, endDate: "", tasks: [newManualTask(today)] };
};
const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && isValid(parseISO(value)) && format(parseISO(value), "yyyy-MM-dd") === value;

/** Expand only the recurrence the user chose. No inferred tasks or rescheduling. */
export function buildManualCampaign(draft: ManualCampaignDraft) {
  if (!draft.title.trim() || draft.title.trim().length > 120) throw new Error("Give your campaign a name of up to 120 characters.");
  if (!validDate(draft.startDate)) throw new Error("Choose a valid start date.");
  if (!draft.tasks.length) throw new Error("Add at least one task.");
  const tasks: Array<{ title: string; date: string; time: string; minutes: number; notes: string; sort_order: number; manual_series_id?: string }> = [];
  const occurrences = new Map<string, number[]>();
  for (const [index, task] of draft.tasks.entries()) {
    if (occurrences.has(task.id)) throw new Error("Two tasks share a draft ID. Duplicate the task again.");
    const positions: number[] = [];
    occurrences.set(task.id, positions);
    const label = `Task ${index + 1}`;
    if (!task.title.trim() || task.title.trim().length > 240) throw new Error(`${label} needs a name of up to 240 characters.`);
    if (!validDate(task.date) || task.date < draft.startDate) throw new Error(`${label} needs a date on or after the campaign start.`);
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(task.time)) throw new Error(`${label} needs a time.`);
    if (!Number.isInteger(task.minutes) || task.minutes < 1 || task.minutes > 1440) throw new Error(`${label} needs a duration between 1 and 1440 minutes.`);
    if (!["none", "daily", "weekly"].includes(task.repeat)) throw new Error(`${label} has an invalid repeat setting.`);
    const until = task.repeat === "none" ? task.date : task.repeatUntil;
    if (!validDate(until) || until < task.date) throw new Error(`${label} needs a repeat end date on or after its first date.`);
    if (differenceInCalendarDays(parseISO(until), parseISO(draft.startDate)) > 730) throw new Error("Keep this campaign within two years.");
    for (let date = task.date; date <= until; date = format(addDays(parseISO(date), task.repeat === "weekly" ? 7 : 1), "yyyy-MM-dd")) {
      positions.push(tasks.length);
      tasks.push({ ...(task.repeat !== "none" ? {manual_series_id: task.id} : {}), title: task.title.trim(), date, time: task.time, minutes: task.minutes, notes: task.notes.trim(), sort_order: tasks.length });
      if (tasks.length > 100) throw new Error("Keep this campaign to 100 scheduled tasks or fewer.");
    }
  }
  const lastDate = tasks.reduce((latest, task) => task.date > latest ? task.date : latest, draft.startDate);
  const endDate = draft.endDate || lastDate;
  if (!validDate(endDate) || endDate < lastDate) throw new Error("The target date must include all of your tasks.");
  if (differenceInCalendarDays(parseISO(endDate), parseISO(draft.startDate)) > 730) throw new Error("Keep this campaign within two years.");
  const milestones = (draft.milestones ?? []).map(m => {
    if (!m.title.trim()) throw new Error("Give each milestone a name.");
    if (m.targetDate && (!validDate(m.targetDate) || m.targetDate < draft.startDate || m.targetDate > endDate))
      throw new Error("Choose a milestone date within the campaign.");
    if ([...m.taskIds,...(m.helperIds ?? [])].some(id => !occurrences.has(id))) throw new Error("A linked task was removed. Update the milestone before continuing.");
    const task_positions = [...new Set(m.taskIds)].flatMap(id => occurrences.get(id)!);
    if (m.targetCount !== null) {
      const available = task_positions.filter(i => tasks[i].date <= (m.targetDate || endDate)).length;
      if (!Number.isInteger(m.targetCount) || m.targetCount < 1) throw new Error("Choose a positive number of completed tasks.");
      if (available < m.targetCount) throw new Error(`Only ${available} linked tasks fit by the milestone date. Adjust the target or the linked tasks.`);
    }
    const helper_positions = [...new Set(m.helperIds ?? [])].filter(id => !m.taskIds.includes(id)).flatMap(id=>occurrences.get(id)!);
    return { ...(helper_positions.length ? {helper_positions} : {}), id: m.id, title: m.title.trim(), done_when: m.doneWhen.trim(), target_date: m.targetDate || null, target_count: m.targetCount, task_positions };
  });
  return { milestones, id: draft.id, title: draft.title.trim(), description: draft.description.trim(), start_date: draft.startDate, end_date: endDate, tasks };
}
export type ManualCampaignInput = ReturnType<typeof buildManualCampaign>;

/** Keep every date in the save payload; show one review row per authored series and variant. */
export function manualReviewItems(tasks: ManualCampaignInput["tasks"]) {
  const groups = new Map<string, typeof tasks>();
  for (const task of tasks) {
    const key = task.manual_series_id ? JSON.stringify([task.manual_series_id,task.title,task.time,task.minutes,task.notes]) : String(task.sort_order);
    const group = groups.get(key);
    if (group) group.push(task); else groups.set(key,[task]);
  }
  return [...groups.values()];
}

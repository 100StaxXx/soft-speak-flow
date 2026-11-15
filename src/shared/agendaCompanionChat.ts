import type { PendingActionView } from "@/types/companionAgent";
import type { CompanionPlannerProposal } from "@/types/companionPlanner";

const openings = [
  "What would you like to plan?",
  "Choose one thing to make room for today.",
  "Review your day or shape the next step.",
  "Start with a task, a goal, or a little breathing room.",
  "What matters most on your agenda?",
  "A clear next step starts here.",
] as const;
let openingIndex = Math.floor(Math.random() * openings.length);

/** Called on opening, never on each render. No network or generated media needed. */
export function nextAgendaGreeting() {
  return openings[openingIndex++ % openings.length];
}

export function formatPlannerMessage(message: string) {
  const text = message.trim().replace(/^[“"]([\s\S]*)[”"]$/, "$1");
  return text || "\u00a0";
}

/** Translate the agent's normalized draft into the existing quest editor contract. */
export function pendingActionToQuestDraft(action: PendingActionView | null): CompanionPlannerProposal | null {
  if (action?.actionType !== "task_create" || action.status !== "pending") return null;
  const p = action.normalizedPayload;
  if (!p || typeof p !== "object" || Array.isArray(p) || typeof p.title !== "string" || !p.title.trim()) return null;
  return {
    id: action.id, kind: "create_quest", title: p.title, summary: action.summary,
    status: "pending", readyToConfirm: true,
    payload: {
      ...p, taskText: p.title, taskDate: p.task_date, scheduledTime: p.scheduled_time,
      draftDestination: p.task_date == null ? "inbox" : "scheduled",
      estimatedDuration: p.estimated_duration ?? p.duration_minutes,
      notes: p.notes ?? p.more_information,
      reminderEnabled: p.reminder_enabled, reminderMinutesBefore: p.reminder_minutes_before,
      recurrencePattern: p.recurrence_pattern, recurrenceDays: p.recurrence_days,
      recurrenceMonthDays: p.recurrence_month_days, recurrenceCustomPeriod: p.recurrence_custom_period,
      subtasks: Array.isArray(p.subtasks) ? p.subtasks.map((item) =>
        typeof item === "string" ? item : item && typeof item === "object" && !Array.isArray(item) ? item.title : null,
      ).filter((item) => typeof item === "string") : [],
    },
  };
}

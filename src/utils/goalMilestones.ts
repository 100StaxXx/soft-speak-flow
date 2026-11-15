import { parseISO, differenceInCalendarDays, startOfDay } from "date-fns";
export type MilestoneProgressMode = "legacy_checkpoint" | "weighted";
export interface ProgressMilestone {
  id: string; completed_at: string | null; milestone_percent: number;
  progress_weight?: number | null; sort_order?: number | null; phase_order?: number | null;
}
export function sortGoalMilestones<T extends ProgressMilestone>(items: T[]): T[] {
  return [...items].sort((a, b) => (a.sort_order ?? a.phase_order ?? a.milestone_percent) - (b.sort_order ?? b.phase_order ?? b.milestone_percent) || a.milestone_percent - b.milestone_percent);
}
export function milestoneProgress(items: ProgressMilestone[], mode: MilestoneProgressMode = "legacy_checkpoint") {
  if (mode === "legacy_checkpoint") return Math.max(0, ...items.filter(m => m.completed_at).map(m => m.milestone_percent));
  const weight = (m: ProgressMilestone) => Math.max(0.01, m.progress_weight ?? 1);
  const total = items.reduce((sum, m) => sum + weight(m), 0);
  const progress = total ? Math.round(100 * items.filter(m => m.completed_at).reduce((sum, m) => sum + weight(m), 0) / total) : 0;
  return items.some(m => !m.completed_at) ? Math.min(99, progress) : progress;
}
export function milestoneDaysUntil(date: string, now = new Date()) {
  return differenceInCalendarDays(startOfDay(parseISO(date)), startOfDay(now));
}
export interface MilestoneDetails {
  title: string; description: string | null; target_date: string | null;
  done_when: string | null; target_value: number | null; current_value: number; unit: string | null;
  helper_habit_ids?: string[]; practice_instruction?: string | null;
  linked_habit_ids: string[]; auto_complete: boolean; measure_kind: "manual" | "ritual_completions" | "task_completions";
  progress_weight: number;
}
export function validateMilestoneDetails(value: MilestoneDetails): string | null {
  if (!value.title.trim()) return "Give this milestone a name.";
  if (value.target_date && (!/^\d{4}-\d{2}-\d{2}$/.test(value.target_date) || Number.isNaN(parseISO(value.target_date).getTime()))) return "Choose a valid target date.";
  if (!Number.isFinite(value.current_value) || value.current_value < 0) return "Current progress must be zero or greater.";
  if (value.target_value !== null && (!Number.isFinite(value.target_value) || value.target_value <= 0)) return "The target must be greater than zero.";
  if (!Number.isFinite(value.progress_weight) || value.progress_weight <= 0 || value.progress_weight > 100) return "Choose a milestone weight between 1 and 100.";
  if (value.auto_complete && !value.target_value) return "Set a target before enabling automatic completion.";
  if (value.measure_kind === "ritual_completions" && !value.linked_habit_ids.length) return "Link a ritual to count its completions.";
  return null;
}

export function milestonePathPositions(items: ProgressMilestone[], mode: MilestoneProgressMode) {
  const ordered = sortGoalMilestones(items);
  const total = ordered.reduce((sum, m) => sum + (m.progress_weight ?? 1), 0);
  let accumulated = 0;
  return new Map(ordered.map(m => {
    accumulated += m.progress_weight ?? 1;
    return [m.id, mode === "weighted" && total ? 100 * accumulated / total : m.milestone_percent];
  }));
}

import { addDays, format, parseISO, startOfDay } from "date-fns";
import { isHabitScheduledForDate, type HabitSchedule } from "./habitSchedule";

export interface RitualScheduleSnapshot {
  from: string;
  frequency: string;
  custom_days: number[] | null;
  custom_month_days: number[] | null;
  paused: boolean;
}
export interface RitualSettings {
  paused?: boolean;
  history?: RitualScheduleSnapshot[];
  exceptions?: Record<string, { kind: "skip" | "move" | "clear"; to?: string }>;
}
export interface PlannedRitual extends HabitSchedule {
  id: string;
  title: string;
  difficulty?: string | null;
  estimated_minutes?: number | null;
  preferred_time?: string | null;
  created_at?: string | null;
  ritual_settings?: RitualSettings | null;
}
export interface RitualCompletion { habit_id: string | null; date?: string; completed_at: string | null; outcome?: "skipped" | "partial" | "moved" }

export function normalizeRitualSettings(value: unknown): RitualSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const data = value as RitualSettings;
  return {
    paused: data.paused === true,
    history: Array.isArray(data.history) ? data.history.filter(item => item && /^\d{4}-\d{2}-\d{2}$/.test(item.from) && typeof item.frequency === "string") : [],
    exceptions: data.exceptions && typeof data.exceptions === "object" && !Array.isArray(data.exceptions) ? data.exceptions : {},
  };
}

export function recordRitualSchedule(
  previous: PlannedRitual,
  next: HabitSchedule,
  date: string,
  settings: RitualSettings = normalizeRitualSettings(previous.ritual_settings),
): RitualSettings {
  const old = normalizeRitualSettings(previous.ritual_settings);
  const snapshot = (schedule: HabitSchedule, from: string, paused: boolean): RitualScheduleSnapshot => ({
    from, frequency: schedule.frequency || "daily", custom_days: schedule.custom_days ?? null,
    custom_month_days: schedule.custom_month_days ?? null, paused,
  });
  const baseline = snapshot(previous, previous.created_at ? format(parseISO(previous.created_at), "yyyy-MM-dd") : "1970-01-01", old.paused === true);
  const history = (old.history?.length ? old.history : [baseline]).filter(item => item.from !== date);
  history.push(snapshot(next, date, settings.paused === true));
  return { ...settings, history: history.sort((a, b) => a.from.localeCompare(b.from)) };
}

/** Closed local calendar days only: today's unfinished routine is not a failure. */
export function getRitualConsistency(ritual: PlannedRitual, completions: RitualCompletion[], now = new Date(), days = 14) {
  const dates = new Set(completions.filter(c => c.habit_id === ritual.id && c.completed_at).map(c => c.date ?? format(parseISO(c.completed_at!), "yyyy-MM-dd")));
  const outcomes = new Map(completions.filter(c=>c.habit_id === ritual.id && c.outcome).map(c=>[c.date,c.outcome]));
  let confirmed = 0;
  let unconfirmed = 0;
  let expected = 0, completed = 0, firstExpected = 0, firstDone = 0, secondExpected = 0, secondDone = 0;
  const created = ritual.created_at ? format(parseISO(ritual.created_at), "yyyy-MM-dd") : null;
  for (let offset = days; offset >= 1; offset--) {
    const day = addDays(startOfDay(now), -offset);
    const key = format(day, "yyyy-MM-dd");
    if (created && key < created) continue;
    if (!isHabitScheduledForDate(ritual, day, (day.getDay() + 6) % 7)) continue;
    const done = dates.has(key);
    const outcome = outcomes.get(key);
    if (!done && outcome === "moved") continue;
    expected++;
    if (!done && !outcome) { unconfirmed++; continue; }
    confirmed++;
    if (done) completed++;
    if (offset > days / 2) { firstExpected++; if (done) firstDone++; }
    else { secondExpected++; if (done) secondDone++; }
  }
  const rate = confirmed ? Math.round(completed / confirmed * 100) : null;
  const delta = firstExpected && secondExpected ? secondDone / secondExpected - firstDone / firstExpected : 0;
  return { expected, completed, confirmed, unconfirmed, rate, trend: delta > 0.15 ? "improving" as const : delta < -0.15 ? "declining" as const : "stable" as const };
}

export function getNextRitualDate(ritual: HabitSchedule, now = new Date()): Date | null {
  for (let i = 1; i <= 366; i++) {
    const day = addDays(startOfDay(now), i);
    if (isHabitScheduledForDate(ritual, day, (day.getDay() + 6) % 7)) return day;
  }
  return null;
}

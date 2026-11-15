import { addDays, format, parseISO } from "date-fns";
import type { Milestone } from "@/hooks/useMilestones";
import { ritualScheduledOnDate } from "@/shared/ritualSchedule";
import type { PlannedRitual } from "@/utils/ritualPlan";

export interface Activity {
  id: string;
  day: string;
  kind: "ritual" | "task" | "booking";
  done: boolean;
  marked: string | null;
  outcome?: string | null;
  recorded_minutes?: number | null;
  title: string;
  minutes?: number | null;
  time?: string | null;
}
export function countsFor(m: Milestone, a: Activity) {
  return a.kind === "ritual" ? m.linked_habit_ids?.includes(a.id) : a.kind === "task" && m.linked_task_ids?.includes(a.id);
}
export function sessionForecast(m: Milestone, rituals: PlannedRitual[], activity: Activity[], today: string, start: string, now = new Date()) {
  const evidence = activity.filter(a => a.done && countsFor(m,a));
  const past = new Map<string, Activity>();
  const confirmed = new Set(evidence.map(a => a.id + "/" + a.day));
  for (const a of activity) {
    const key = a.id + "/" + a.day;
    const linked = countsFor(m,a) || (a.kind === "booking" && m.linked_habit_ids?.includes(a.id));
    if (linked && !a.done && a.day >= start && a.day < today && !confirmed.has(key)) past.set(key,a);
  }
  const unconfirmed = [...past.values()].filter(a => !a.outcome || a.outcome === "dismissed");
  const partial = [...past.values()].filter(a => a.outcome === "partial");
  const pending = new Map<string,string>();
  const logged = new Set(evidence.map(a => a.id + "/" + a.day));
  const add = (id: string, day: string, time?: string | null, minutes?: number | null) => {
    if (day===today && time && format(now,"yyyy-MM-dd")===today) {
      const begin=parseISO(day+"T"+time).getTime();
      if (begin + (minutes || 30)*60000 <= now.getTime()) return;
    }
    if (day >= today && day >= start && !logged.has(id+"/"+day)) pending.set(id+"/"+day,day);
  };
  for (const a of activity) {
    if (a.done) continue;
    if (countsFor(m,a)) add(a.id,a.day,a.time,a.minutes);
    if (a.kind !== "booking" || !m.linked_habit_ids?.includes(a.id)) continue;
    const h=rituals.find(ritual=>ritual.id===a.id);
    const exception=h?.ritual_settings?.exceptions?.[a.day]?.kind;
    if (h && !h.ritual_settings?.paused && exception!=="skip" && exception!=="move") add(a.id,a.day,a.time,a.minutes);
  }
  const deadline = m.target_date?.slice(0,10);
  const counting = rituals.filter(h => m.linked_habit_ids?.includes(h.id));
  if (deadline && counting.length) {
    // A monthly ritual can have its next occurrence in the following month.
    const last = format(addDays(parseISO(deadline < today ? today : deadline), 62),"yyyy-MM-dd");
    for (let d = parseISO(start > today ? start : today); format(d,"yyyy-MM-dd") <= last; d=addDays(d,1)) {
      const day = format(d,"yyyy-MM-dd");
      for (const h of counting) if (ritualScheduledOnDate(h,day)) add(h.id,day,h.preferred_time,h.estimated_minutes);
    }
  }
  const dates = [...pending.values()].sort();
  return {evidence, unconfirmed, partial, remaining:Math.max(0,(m.target_value ?? 0)-evidence.length),
    byTarget:deadline ? dates.filter(day => day <= deadline) : [], nextAfter:deadline ? dates.find(day=>day>deadline) : undefined};
}
export function outcomeAfterPractice(milestones: Milestone[], activity: Activity[], today: string) {
  // Ask about at most one outcome for the most recent relevant practice.
  const recent = activity.filter(a => a.done && a.kind !== "booking" && a.marked && format(new Date(a.marked),"yyyy-MM-dd")===today)
    .sort((a,b)=>(b.marked ?? "").localeCompare(a.marked ?? ""));
  for (const a of recent) {
    const relevant = milestones.filter(m => m.measure_kind === "manual" && !m.auto_complete && countsFor(m,a));
    const sessionTime = Date.parse(a.marked!);
    if (relevant.some(m => [m.completed_at,m.outcome_prompt_dismissed_at].some(t => t && Date.parse(t)>=sessionTime))) return null;
    const open = relevant.find(m => !m.completed_at && !m.outcome_prompt_dismissed);
    if (open) return open;
  }
  return null;
}

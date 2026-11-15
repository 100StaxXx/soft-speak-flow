import { milestoneDisplayTitle } from "@/utils/milestoneNames";
import { useLocalDay } from "@/hooks/useLocalDay";
import { format, parseISO } from "date-fns";
import type { Milestone } from "@/hooks/useMilestones";
import { getRitualConsistency, type PlannedRitual, type RitualCompletion } from "@/utils/ritualPlan";
import { isHabitScheduledForDate } from "@/utils/habitSchedule";
import { sortGoalMilestones } from "@/utils/goalMilestones";
interface Props { activity?: import("react").ReactNode; milestones: Milestone[]; rituals: PlannedRitual[]; completions: RitualCompletion[]; historyReady: boolean }
export function GoalNextStep({ activity, milestones, rituals, completions, historyReady }: Props) {
  const next = sortGoalMilestones(milestones).find(m => !m.completed_at);
  const today = useLocalDay(true);
  const day = parseISO(today);
  const finished = new Set(completions.filter(c => c.date === today && c.completed_at).map(c => c.habit_id));
  const supporting = rituals.filter(h => (next?.linked_habit_ids?.includes(h.id) || next?.helper_habit_ids?.includes(h.id)));
  const due = supporting.filter(h => isHabitScheduledForDate(h, day, (day.getDay() + 6) % 7));
  const stats = rituals.map(h => getRitualConsistency(h, completions, day));
  const expected = stats.reduce((sum, item) => sum + item.expected, 0);
  const completed = stats.reduce((sum, item) => sum + item.completed, 0);
  return <section aria-label="Your next step" className="mb-4 rounded-2xl border border-slate-600 bg-slate-900 p-4 text-slate-100">
    <p className="text-xs font-semibold uppercase tracking-wide text-sky-200">{next ? "Next milestone" : milestones.length ? "Milestones achieved" : "Build your next step"}</p>
    <h3 className="mt-2 text-base font-semibold leading-snug">{(next ? milestoneDisplayTitle(next.title, next.milestone_percent) : null) ?? (milestones.length ? "Take a moment to celebrate your progress." : "Add a clear outcome to work toward.")}</h3>
    {next?.target_date && <p className="mt-1 text-xs text-slate-300">Target {format(parseISO(next.target_date), "MMM d, yyyy")}</p>}
    {next?.done_when && <p className="mt-2 text-sm leading-relaxed">Done when: {next.done_when}</p>}
    {activity ?? (next?.target_value != null && <p className="mt-2 text-sm">{next.current_value ?? 0} / {next.target_value} {next.unit}</p>)}
    {next && <div className="mt-3 border-t border-slate-600 pt-3"><p className="text-xs font-semibold">{due.length ? "Supporting actions today" : supporting.length ? "Supporting rituals" : "Connect your daily actions"}</p>
      {supporting.length ? <ul className="mt-2 space-y-2">{(due.length ? due : supporting).slice(0, 3).map(h => <li key={h.id} className="text-sm">{finished.has(h.id) ? "✓ " : ""}{h.title}{finished.has(h.id) ? " · Done today" : ""}{h.estimated_minutes ? <span className="text-slate-300"> · {h.estimated_minutes} min</span> : null}</li>)}</ul> : <p className="mt-1 text-xs text-slate-300">Open Milestones to link the rituals that help you get there.</p>}
    </div>}
    {rituals.length > 0 && <p className="mt-3 text-xs text-slate-300">Ritual consistency · {historyReady && expected ? `${completed} completed · ${stats.reduce((sum,item)=>sum+item.unconfirmed,0)} unconfirmed in the last 14 days` : "Not enough recorded history yet"}</p>}
  </section>;
}

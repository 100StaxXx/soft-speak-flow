import { ritualScheduledOnDate } from "@/shared/ritualSchedule";
import type { JourneyMilestone, JourneyRitual } from "@/hooks/useJourneySchedule";

export interface DraftMilestoneRule {
  doneWhen: string;
  ritualIds: string[];
  helperIds?: string[];
  practiceInstruction?: string;
  sessionTarget: number | null;
}

export function milestoneRule(m: JourneyMilestone): DraftMilestoneRule {
  if (m.rule) return m.rule;
  const ritual = m.timing?.ritualId;
  const target = m.completionTarget;
  return {
    doneWhen: m.description || m.title,
    helperIds: m.helperRitualIds ?? [],
    practiceInstruction: m.practiceInstruction,
    ritualIds: ritual ? [ritual] : [],
    // The fourth session can be a sensible date to demonstrate a skill.
    // Only an explicitly count-based goal treats attendance as its measure.
    sessionTarget: m.completionBasis === "sessions" && ritual && typeof target === "number" ? target : null,
  };
}

export function checkMilestone(m: JourneyMilestone, rituals: JourneyRitual[], start: string, end: string): string | null {
  const rule = milestoneRule(m);
  if (!m.title.trim()) return "Give this milestone a name.";
  const target = Date.parse(m.targetDate + "T00:00:00Z");
  if (!Number.isFinite(target) || new Date(target).toISOString().slice(0,10) !== m.targetDate || m.targetDate < start || m.targetDate > end)
    return "Choose a target date within the campaign.";
  if ([...rule.ritualIds, ...(rule.helperIds ?? [])].some(id => rituals.filter(r => r.id === id).length !== 1))
    return "A supporting ritual changed. Review the link for this milestone.";
  if (rule.sessionTarget === null) return null;
  if (!Number.isSafeInteger(rule.sessionTarget) || rule.sessionTarget < 1) return "Choose a whole number of sessions above zero.";
  if (!rule.ritualIds.length) return "Choose a ritual whose check-ins count.";
  const linked = rituals.filter(r => rule.ritualIds.includes(r.id));
  let count = 0;
  let byTarget = 0;
  const lastDay = Date.parse(end + "T00:00:00Z");
  for (let date = Date.parse(start + "T00:00:00Z"); date <= lastDay; date += 86400000) {
    const day = new Date(date).toISOString().slice(0,10);
    count += linked.filter(r => ritualScheduledOnDate({
      frequency: r.frequency, custom_days: r.customDays, custom_month_days: r.customMonthDays, customPeriod: r.customPeriod,
    }, day)).length;
    if (day <= m.targetDate) byTarget = count;
    if (count >= rule.sessionTarget) return day <= m.targetDate ? null :
      `Only ${byTarget} of ${rule.sessionTarget} sessions fit by the target date. The earliest date that fits is ${day}.`;
  }
  return `Only ${count} of ${rule.sessionTarget} sessions fit before the campaign ends. Adjust the target or ritual schedule.`;
}

export interface StoredMilestoneRule {
  helper_habit_ids?: string[];
  practice_instruction?: string | null;
  done_when?: string | null;
  linked_habit_ids?: string[];
  measure_kind?: "manual" | "ritual_completions";
  target_value?: number | null;
  auto_complete?: boolean;
  unit?: string | null;
}

export function storedMilestoneRule(rule: DraftMilestoneRule | undefined, habitId: (draftId: string) => string | undefined): StoredMilestoneRule {
  if (!rule) return {};
  const resolve = (links: string[]) => [...new Set(links)].map(id => {
    const saved = habitId(id);
    if (!saved) throw new Error("A supporting ritual is missing. Review the milestone before saving.");
    return saved;
  });
  const ids = resolve(rule.ritualIds);
  const helpers = resolve((rule.helperIds ?? []).filter(id => !rule.ritualIds.includes(id)));
  const target = rule.sessionTarget;
  if (target !== null && (!Number.isSafeInteger(target) || target < 1 || !ids.length)) throw new Error("A session target needs a positive whole number and a supporting ritual.");
  return {
    helper_habit_ids: helpers, practice_instruction: rule.practiceInstruction?.trim() || null,
    done_when: rule.doneWhen.trim() || null, linked_habit_ids: ids,
    measure_kind: target === null ? "manual" : "ritual_completions", target_value: target,
    unit: target === null ? null : "sessions", auto_complete: target !== null,
  };
}


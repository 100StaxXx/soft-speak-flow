import { describe, it, expect } from "vitest";
import { parseISO } from "date-fns";
import { getRitualConsistency, recordRitualSchedule, type PlannedRitual } from "./ritualPlan";
import { isHabitScheduledForDate } from "./habitSchedule";
const ritual: PlannedRitual = { id: "one", title: "Walk", frequency: "weekly", custom_days: [0], created_at: "2026-01-01" };
const due = (h: PlannedRitual, date: string) => { const d = parseISO(date); return isHabitScheduledForDate(h, d, (d.getDay() + 6) % 7); };
describe("ritual planning", () => {
  it("measures weekly rituals against scheduled occurrences, deduplicates and excludes today", () => {
    const completions = ["2026-10-05", "2026-10-12", "2026-10-12", "2026-10-18"].map(date => ({ habit_id: "one", date, completed_at: `${date}T12:00:00Z` }));
    expect(getRitualConsistency(ritual, completions, parseISO("2026-10-18"))).toMatchObject({ expected: 2, completed: 2, rate: 100 });
  });
  it("preserves historical schedules when pausing and resuming", () => {
    let h = { ...ritual, frequency: "daily" };
    h = { ...h, ritual_settings: recordRitualSchedule(h, h, "2026-10-10", { paused: true }) };
    expect(due(h, "2026-10-09")).toBe(true); expect(due(h, "2026-10-11")).toBe(false);
    h = { ...h, ritual_settings: recordRitualSchedule(h, h, "2026-10-15", { ...h.ritual_settings, paused: false }) };
    expect(due(h, "2026-10-12")).toBe(false); expect(due(h, "2026-10-16")).toBe(true);
  });
  it("moves one occurrence without changing recurrence and can restore it", () => {
    const h = { ...ritual, ritual_settings: { exceptions: { "2026-10-12": { kind: "move" as const, to: "2026-10-13" } } } };
    expect(due(h, "2026-10-12")).toBe(false); expect(due(h, "2026-10-13")).toBe(true); expect(due(h, "2026-10-19")).toBe(true);
    expect(due({ ...h, ritual_settings: { exceptions: { "2026-10-12": { kind: "clear" } } } }, "2026-10-12")).toBe(true);
  });
  it("does not penalize skips or days before creation", () => {
    const h = { ...ritual, frequency: "daily", created_at: "2026-10-15", ritual_settings: { exceptions: { "2026-10-16": { kind: "skip" as const } } } };
    expect(getRitualConsistency(h, [], parseISO("2026-10-18"))).toMatchObject({ expected: 2, completed: 0, unconfirmed: 2, rate: null });
  });
  it("bases consistency on known outcomes and ignores an unconfirmed Reading night",()=>{
    const h={...ritual,title:"Reading",frequency:"daily",created_at:"2026-11-06"};
    const stats=getRitualConsistency(h,[{habit_id:h.id,date:"2026-11-06",completed_at:"2026-11-06T20:45:00"},
      {habit_id:h.id,date:"2026-11-07",completed_at:null,outcome:"skipped"},
      {habit_id:h.id,date:"2026-11-08",completed_at:null,outcome:"moved"}],parseISO("2026-11-10"));
    expect(stats).toMatchObject({expected:3,confirmed:2,completed:1,unconfirmed:1,rate:50});
  });
  it("clamps month-end schedules and measures calendar days across daylight saving", () => {
    const h = { ...ritual, frequency: "monthly", custom_days: null, custom_month_days: [31] };
    expect(due(h, "2026-02-28")).toBe(true); expect(due(h, "2026-02-27")).toBe(false);
    expect(getRitualConsistency({ ...ritual, frequency: "daily" }, [], parseISO("2026-11-08"))).toMatchObject({ expected: 14 });
  });
  it("pausing includes previously moved occurrences", () => {
    const moved = { ...ritual, ritual_settings: { exceptions: { "2026-10-12": { kind: "move" as const, to: "2026-10-13" } } } };
    const paused = { ...moved, ritual_settings: recordRitualSchedule(moved, moved, "2026-10-12", { ...moved.ritual_settings, paused: true }) };
    expect(due(paused, "2026-10-13")).toBe(false);
  });

});

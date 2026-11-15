import { describe, it, expect } from "vitest";
import { milestoneProgress, milestoneDaysUntil, sortGoalMilestones, validateMilestoneDetails } from "./goalMilestones";
const rows = [25, 50, 100].map((p, i) => ({ id: `${i}`, milestone_percent: p, completed_at: i === 2 ? "2026-10-18" : null, progress_weight: 1 }));
describe("goal milestone progress", () => {
 it("preserves legacy progress while weighted progress counts only achieved outcomes", () => { expect(milestoneProgress(rows)).toBe(100); expect(milestoneProgress(rows, "weighted")).toBe(33); });
 it("supports unequal weights and undo without negative progress", () => { expect(milestoneProgress(rows.map((r,i)=>({...r,progress_weight:i===2?2:1})),"weighted")).toBe(50); expect(milestoneProgress(rows.map(r=>({...r,completed_at:null})),"weighted")).toBe(0); });
 it("sorts without mutating cached rows", () => { const old = [...rows]; expect(sortGoalMilestones(rows.map((r,i)=>({...r,sort_order:2-i})))[0].id).toBe("2"); expect(rows).toEqual(old); });
 it("treats date-only deadlines as local calendar dates", () => { expect(milestoneDaysUntil("2026-10-18",new Date(2026,9,18,23))).toBe(0); });
 it("requires measurable criteria before automatic completion", () => { expect(validateMilestoneDetails({ title:"Walk",description:null,target_date:null,done_when:null,target_value:null,current_value:0,unit:null,linked_habit_ids:[],auto_complete:true,measure_kind:"manual",progress_weight:1 })).toContain("target"); });
});

it("never rounds unfinished weighted work to 100%", () => {
  expect(milestoneProgress([{ id: "big", milestone_percent: 99, progress_weight: 100, completed_at: "done" }, { id: "small", milestone_percent: 100, progress_weight: 0.01, completed_at: null }], "weighted")).toBe(99);
});

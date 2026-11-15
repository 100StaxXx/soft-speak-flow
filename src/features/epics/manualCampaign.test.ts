import { describe, it, expect } from "vitest";
import { buildManualCampaign, type ManualCampaignDraft } from "./manualCampaign";
const draft = (): ManualCampaignDraft => ({ id: "request-1", title: "My race", description: "A first 5K", startDate: "2026-10-01", endDate: "", tasks: [
  { id: "task-1", title: "  Run 2 km  ", date: "2026-10-03", time: "07:45", minutes: 25, repeat: "none", repeatUntil: "2026-10-03", notes: "Stay easy" },
] });
describe("manual campaign plan", () => {
  it("preserves specific dates, times, duration, notes and user order", () => {
    const input = draft();
    input.tasks.push({ ...input.tasks[0], id: "task-2", title: "Buy shoes", date: "2026-10-02", time: "18:10", minutes: 40 });
    expect(buildManualCampaign(input)).toMatchObject({ id: "request-1", start_date: "2026-10-01", end_date: "2026-10-03", tasks: [
      { title: "Run 2 km", date: "2026-10-03", time: "07:45", minutes: 25, sort_order: 0, notes: "Stay easy" },
      { title: "Buy shoes", date: "2026-10-02", time: "18:10", sort_order: 1 },
    ] });
  });
  it("expands only the chosen repeat dates, including through DST", () => {
    const input = draft();
    input.tasks[0] = { ...input.tasks[0], date: "2026-10-31", repeat: "daily", repeatUntil: "2026-11-02" };
    expect(buildManualCampaign(input).tasks.map(task => [task.date, task.time])).toEqual([
      ["2026-10-31", "07:45"], ["2026-11-01", "07:45"], ["2026-11-02", "07:45"],
    ]);
    input.tasks[0].repeat = "weekly";
    input.tasks[0].repeatUntil = "2026-11-14";
    expect(buildManualCampaign(input).tasks.map(task => task.date)).toEqual(["2026-10-31", "2026-11-07", "2026-11-14"]);
  });
  it.each([
    ["missing time", (d: ManualCampaignDraft) => { d.tasks[0].time = ""; }],
    ["invalid date", (d: ManualCampaignDraft) => { d.tasks[0].date = "2026-02-30"; }],
    ["before start", (d: ManualCampaignDraft) => { d.tasks[0].date = "2026-09-30"; }],
    ["empty", (d: ManualCampaignDraft) => { d.tasks = []; }],
    ["zero duration", (d: ManualCampaignDraft) => { d.tasks[0].minutes = 0; }],
    ["too short target", (d: ManualCampaignDraft) => { d.endDate = "2026-10-02"; }],
    ["too many occurrences", (d: ManualCampaignDraft) => { d.tasks[0].repeat = "daily"; d.tasks[0].repeatUntil = "2027-10-03"; }],
  ])("rejects %s without inventing defaults", (_, change) => {
    const input = draft(); change(input); expect(() => buildManualCampaign(input)).toThrow();
  });
  it("maps milestone links by task identity through repeats, reordering, and matching titles", () => {
    const input = draft();
    const run = {...input.tasks[0], repeat: "daily" as const, repeatUntil:"2026-10-05"};
    input.tasks = [{...run, id:"other", repeat:"none"}, run];
    input.milestones = [{id:"m", title:"Run twice", doneWhen:"Two sessions", targetDate:"2026-10-04", taskIds:[run.id], targetCount:2}];
    expect(buildManualCampaign(input).milestones[0]).toMatchObject({task_positions:[1,2,3],target_count:2});
    input.milestones[0].targetCount = 3;
    expect(() => buildManualCampaign(input)).toThrow("Only 2 linked tasks fit");
    input.endDate = "2026-10-05";
    input.tasks.pop();
    expect(() => buildManualCampaign(input)).toThrow("linked task was removed");
  });
  it("allows a same-day campaign and never moves overlapping times", () => {
    const input = draft(); input.startDate = input.tasks[0].date;
    input.tasks.push({ ...input.tasks[0], id: "second" });
    const output = buildManualCampaign(input);
    expect(output.start_date).toBe(output.end_date);
    expect(output.tasks.map(task => task.time)).toEqual(["07:45", "07:45"]);
  });
});

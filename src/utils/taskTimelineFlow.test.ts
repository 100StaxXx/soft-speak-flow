import { describe, expect, it } from "vitest";
import { buildTaskTimelineFlow } from "./taskTimelineFlow";

describe("taskTimelineFlow", () => {
  it("keeps sequential short rituals in one lane and caps their padded height", () => {
    const result = buildTaskTimelineFlow([
      { id: "stretch", scheduled_time: "07:30", estimated_duration: 15 },
      { id: "run", scheduled_time: "07:45", estimated_duration: 60 },
    ], undefined, { minimumVisualDurationMinutes: 64 / 1.2 });
    expect(result.byTaskId.get("stretch")).toMatchObject({ endMinute: 465, overlapCount: 0, laneIndex: 0, laneCount: 1 });
    expect(result.byTaskId.get("run")).toMatchObject({ overlapCount: 0, laneIndex: 0, laneCount: 1 });
    expect(result.byTaskId.get("stretch")!.visualEndMinute).toBe(465);
  });

  it("keeps 7 PM language practice and 7:30 PM reading full width", () => {
    const { byTaskId } = buildTaskTimelineFlow([
      { id: "language", scheduled_time: "19:00", estimated_duration: 30 },
      { id: "reading", scheduled_time: "19:30", estimated_duration: 30 },
    ], undefined, { minimumVisualDurationMinutes: 64 / 1.2 });
    expect(byTaskId.get("language")).toMatchObject({laneIndex: 0, laneCount: 1, overlapCount: 0, visualEndMinute: 1170});
    expect(byTaskId.get("reading")).toMatchObject({laneIndex: 0, laneCount: 1, overlapCount: 0});
  });

  it("keeps true back-to-back full-height appointments in the same lane", () => {
    const flow = buildTaskTimelineFlow([
      { id: "a", scheduled_time: "09:00", estimated_duration: 60 },
      { id: "b", scheduled_time: "10:00", estimated_duration: 60 },
    ], undefined, { minimumVisualDurationMinutes: 64 / 1.2 });
    expect([...flow.byTaskId.values()].map(item => item.laneCount)).toEqual([1, 1]);
  });

  it("never gives intersecting visible rectangles the same lane, including short quests", () => {
    const tasks = Array.from({ length: 32 }, (_, i) => ({ id: String(i), scheduled_time: `${String(7 + Math.floor(i / 12)).padStart(2, "0")}:${String((i * 5) % 60).padStart(2, "0")}`, estimated_duration: i % 3 ? 5 : 60 }));
    const entries = [...buildTaskTimelineFlow(tasks, undefined, { minimumVisualDurationMinutes: 64 / 1.2 }).byTaskId.values()];
    for (const a of entries) for (const b of entries) {
      if (a.id !== b.id && a.startMinute < b.visualEndMinute && b.startMinute < a.visualEndMinute) {
        expect(a.laneIndex).not.toBe(b.laneIndex);
        expect(a.laneCount).toBe(b.laneCount);
      }
    }
  });

  it("keeps non-overlapping tasks in a single lane", () => {
    const result = buildTaskTimelineFlow([
      { id: "a", scheduled_time: "09:00", estimated_duration: 30 },
      { id: "b", scheduled_time: "10:00", estimated_duration: 30 },
    ]);

    expect(result.orderedTaskIds).toEqual(["a", "b"]);
    expect(result.byTaskId.get("a")).toEqual(
      expect.objectContaining({
        laneIndex: 0,
        laneCount: 1,
        overlapCount: 0,
        gapBeforeMinutes: 0,
      }),
    );
    expect(result.byTaskId.get("b")).toEqual(
      expect.objectContaining({
        laneIndex: 0,
        laneCount: 1,
        overlapCount: 0,
        gapBeforeMinutes: 60,
      }),
    );
  });

  it("assigns overlap lanes and cluster lane counts", () => {
    const result = buildTaskTimelineFlow([
      { id: "a", scheduled_time: "09:00", estimated_duration: 90 },
      { id: "b", scheduled_time: "09:30", estimated_duration: 45 },
      { id: "c", scheduled_time: "10:00", estimated_duration: 30 },
      { id: "d", scheduled_time: "11:00", estimated_duration: 30 },
    ]);

    expect(result.byTaskId.get("a")).toEqual(
      expect.objectContaining({ laneIndex: 0, laneCount: 3, overlapCount: 2 }),
    );
    expect(result.byTaskId.get("b")).toEqual(
      expect.objectContaining({ laneIndex: 1, laneCount: 3, overlapCount: 2 }),
    );
    expect(result.byTaskId.get("c")).toEqual(
      expect.objectContaining({ laneIndex: 2, laneCount: 3, overlapCount: 2 }),
    );
    expect(result.byTaskId.get("d")).toEqual(
      expect.objectContaining({ laneIndex: 0, laneCount: 1, overlapCount: 0 }),
    );
  });

  it("applies scheduled-time overrides to ordering and lane assignment", () => {
    const tasks = [
      { id: "a", scheduled_time: "09:00", estimated_duration: 30 },
      { id: "b", scheduled_time: "10:00", estimated_duration: 60 },
      { id: "c", scheduled_time: "11:00", estimated_duration: 30 },
    ];

    const baseline = buildTaskTimelineFlow(tasks);
    expect(baseline.orderedTaskIds).toEqual(["a", "b", "c"]);
    expect(baseline.byTaskId.get("c")).toEqual(
      expect.objectContaining({ laneIndex: 0, overlapCount: 0 }),
    );

    const preview = buildTaskTimelineFlow(tasks, { c: "09:20" });
    expect(preview.orderedTaskIds).toEqual(["a", "c", "b"]);
    expect(preview.byTaskId.get("c")).toEqual(
      expect.objectContaining({ laneIndex: 1, overlapCount: 1 }),
    );
  });

  it("uses a 30-minute fallback duration when estimated duration is missing", () => {
    const result = buildTaskTimelineFlow([
      { id: "a", scheduled_time: "09:00", estimated_duration: null },
      { id: "b", scheduled_time: "09:20", estimated_duration: null },
    ]);

    expect(result.byTaskId.get("a")).toEqual(
      expect.objectContaining({
        endMinute: 570,
        laneIndex: 0,
        laneCount: 2,
        overlapCount: 1,
      }),
    );
    expect(result.byTaskId.get("b")).toEqual(
      expect.objectContaining({
        endMinute: 590,
        laneIndex: 1,
        laneCount: 2,
        overlapCount: 1,
      }),
    );
  });
});

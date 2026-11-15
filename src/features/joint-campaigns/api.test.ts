import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: vi.fn() },
}));
import {
  jointProgress,
  parseJointInvite,
  type JointMilestone,
  type JointContribution,
} from "./api";
const c = (
  status: JointContribution["status"],
  done = false,
): JointContribution => ({
  id: "c",
  user_id: "u",
  status,
  completed_at: done ? "2026-10-21" : null,
});
const m = (...contributions: JointContribution[]): JointMilestone => ({
  id: "m",
  source_id: "s",
  title: "Read",
  milestone_percent: 50,
  target_date: null,
  celebrated_at: null,
  contributions,
});
describe("joint progress", () => {
  it("keeps an empty plan at zero", () =>
    expect(jointProgress([])).toEqual({ percent: 0, total: 0, completed: 0 }));
  it("weights milestones equally regardless of group size", () =>
    expect(
      jointProgress([
        m(c("accepted", true)),
        m(c("accepted", true), c("invited")),
      ]),
    ).toEqual({ percent: 75, total: 2, completed: 1 }));
  it("does not hide declined or pending commitments", () =>
    expect(
      jointProgress([m(c("accepted", true), c("declined"), c("invited"))])
        .percent,
    ).toBe(33));
  it("retains completed work after a member leaves", () =>
    expect(jointProgress([m(c("left", true), c("accepted"))]).percent).toBe(
      50,
    ));
  it("removes cancelled and unfinished departed work", () =>
    expect(
      jointProgress([m(c("left"), c("cancelled"), c("accepted", true))]),
    ).toEqual({ percent: 100, total: 1, completed: 1 }));
  it("does not round unfinished work to 100%", () =>
    expect(
      jointProgress(
        Array.from({ length: 100 }, (_, i) =>
          m(c("accepted", true), c("accepted", i !== 0)),
        ),
      ).percent,
    ).toBe(99));
  it("undo lowers progress even after a celebration", () =>
    expect(
      jointProgress([{ ...m(c("accepted")), celebrated_at: "yesterday" }])
        .percent,
    ).toBe(0));
});
describe("private invite parsing", () => {
  const code = "CQM-0123456789ABCDEF0123456789ABCDEF";
  it.each([
    code,
    code.toLowerCase(),
    `https://cosmiq.app/join/${code}`,
    `cosmiq://join/${code}`,
  ])("accepts an exact code or link: %s", (value) =>
    expect(parseJointInvite(value)).toBe(code),
  );
  it.each([
    "CQM-123",
    "EPIC-FOO",
    `extra ${code} text`,
    "javascript:alert(1)",
    "",
    `CQM-${"A".repeat(33)}`,
  ])("rejects invalid values: %s", (value) =>
    expect(parseJointInvite(value)).toBeNull(),
  );
});

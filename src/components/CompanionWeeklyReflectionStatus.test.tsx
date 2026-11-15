import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompanionWeeklyReflectionStatus } from "./CompanionWeeklyReflectionStatus";
import type { CompanionStatAnalysis } from "@/shared/companionStatAnalysis";

const analysis = {
  generatedAt: "2026-09-20T19:00:00Z", timezone: "America/Los_Angeles",
  activitySnapshot: { activityStartDate: "2026-09-14", activityEndDate: "2026-09-20", plannedTasks: 4,
    completedTasks: 2, campaignTaskCompletions: 1, habitCompletions: 3, eveningReflections: 2 },
} as CompanionStatAnalysis;

afterEach(() => vi.useRealTimers());
describe("weekly reflection availability", () => {
  it("uses server clock correction and unlocks at the seven-day boundary", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-27T20:00:00Z")); // device is one hour fast
    const onRefresh = vi.fn();
    render(<CompanionWeeklyReflectionStatus analysis={analysis} serverClockOffsetMs={-3_600_000}
      nextAvailableAt="2026-09-27T19:01:00Z" isRefreshing={false} onRefresh={onRefresh} />);
    expect(screen.getByText(/One new card and reading every seven days/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next analysis in 1m" })).toBeDisabled();
    act(() => vi.advanceTimersByTime(60_000));
    fireEvent.click(screen.getByRole("button", { name: "Analyze this week" }));
    expect(onRefresh).toHaveBeenCalledOnce();
  });
  it("blocks a second device while a generation is in progress", () => {
    render(<CompanionWeeklyReflectionStatus analysis={analysis} isRefreshing={false} isGenerating onRefresh={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Reading your week…" })).toBeDisabled();
  });
  it("does not invent task counts for an older saved report", () => {
    const legacy = { ...analysis, activitySnapshot: { ...analysis.activitySnapshot, completedTasks: undefined, plannedTasks: undefined } };
    render(<CompanionWeeklyReflectionStatus analysis={legacy} isRefreshing={false} onRefresh={vi.fn()} />);
    expect(screen.queryByText(/of .* complete/)).not.toBeInTheDocument();
    expect(screen.getByText(/One new card and reading every seven days/)).toBeInTheDocument();
  });
});

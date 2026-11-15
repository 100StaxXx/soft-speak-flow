import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PropsWithChildren } from "react";

const mocks = vi.hoisted(() => ({
  user: { id: "one" },
  writes: [] as Array<Record<string, unknown>>,
  results: {} as Record<string, { data?: unknown[]; count?: number; error?: unknown }>,
  success: vi.fn(), sound: vi.fn(),
}));
vi.mock("./useAuth", () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock("@/components/ui/sonner", () => ({ toast: { success: mocks.success } }));
vi.mock("@/utils/soundEffects", () => ({ playAchievementUnlock: mocks.sound }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: (table: string) => {
    let completed = false;
    const builder = {
      select: () => builder,
      eq: (field: string, value: unknown) => { if (field === "completed" && value === true) completed = true; return builder; },
      in: () => builder, or: () => builder, limit: () => builder,
      upsert: (row: Record<string, unknown>) => { mocks.writes.push(row); return builder; },
      maybeSingle: async () => ({ data: { id: "new" }, error: null }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve(resolve({ data: [], count: 0, error: null,
        ...mocks.results[`${table}${completed ? ":completed" : ""}`] })),
    };
    return builder;
  },
} }));
import { useAchievements } from "./useAchievements";
const setup = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { ...renderHook(() => useAchievements(), { wrapper }), invalidate };
};
const earned = () => mocks.writes.map(row => row.achievement_type);
describe("achievement delivery", () => {
  beforeEach(() => {
    mocks.user = { id: "one" }; mocks.writes = []; mocks.results = {};
    vi.clearAllMocks();
  });
  it("refreshes badges and encouragement metadata immediately after earning", async () => {
    const { result, invalidate } = setup();
    await act(() => result.current.checkFirstTimeAchievements("habit"));
    expect(earned()).toEqual(["first_habit"]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["achievements", "one"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["achievement-pep-talks", "one"] });
  });
  it("does not let another account's session cache suppress a badge", async () => {
    const { result, rerender } = setup();
    await act(() => result.current.checkFirstTimeAchievements("habit"));
    await act(() => result.current.checkFirstTimeAchievements("habit"));
    expect(mocks.writes).toHaveLength(1);
    mocks.user = { id: "two" }; rerender();
    await act(() => result.current.checkFirstTimeAchievements("habit"));
    expect(mocks.writes.map(row => row.user_id)).toEqual(["one", "two"]);
  });
  it("does not mint another Astral badge ladder", async () => {
    const { result } = setup();
    await act(() => result.current.checkAdversaryDefeatAchievements("distraction", 51));
    expect(earned()).toEqual([]);
  });
  it("only celebrates the three core consistency milestones", async () => {
    const { result } = setup();
    await act(() => result.current.checkStreakAchievements(30));
    expect(earned()).toEqual(["streak_3_day", "streak_7_day", "streak_30_day"]);
  });
  it("awards one journey-complete badge regardless of story type", async () => {
    const { result } = setup();
    await act(() => result.current.checkStoryCompletionAchievement(null));
    await act(() => result.current.checkStoryCompletionAchievement('mystery'));
    expect(earned()).toEqual(['journey_complete']);
  });
  it("does not re-award an existing legacy alias", async () => {
    mocks.results.achievements = { data: [{ id: 'legacy-badge' }] };
    const { result } = setup();
    await act(() => result.current.checkFirstTimeAchievements('mission'));
    expect(earned()).toEqual([]);
    expect(mocks.success).not.toHaveBeenCalled();
  });
  it("keeps retired perfect-day checks quiet", async () => {
    const { result } = setup();
    await act(() => result.current.checkDailyCompletionAchievement('2026-10-03'));
    expect(earned()).toEqual([]);
    expect(mocks.sound).not.toHaveBeenCalled();
  });
  it("lets evolution stand alone, retaining only the level-100 bond badge", async () => {
    const { result } = setup();
    await act(() => result.current.checkCompanionAchievements(81));
    expect(earned()).toEqual([]);
    await act(() => result.current.checkCompanionAchievements(100));
    expect(earned()).toEqual(["companion_level_100"]);
  });
});

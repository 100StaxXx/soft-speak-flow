import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const maybeSingle = vi.fn(() => Promise.resolve({ data: null, error: null }));
  const chain = {
    select: vi.fn(),
    eq: vi.fn(),
    gte: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    maybeSingle,
  };
  chain.select.mockReturnValue(chain);
  chain.eq.mockReturnValue(chain);
  chain.gte.mockReturnValue(chain);
  chain.order.mockReturnValue(chain);
  chain.limit.mockReturnValue(chain);

  return {
    chain,
    maybeSingle,
    from: vi.fn(() => chain),
    rpc: vi.fn(() => Promise.resolve({ data: [], error: null })),
    triggerEvent: vi.fn(),
    haptics: {
      light: vi.fn(),
      medium: vi.fn(),
      success: vi.fn(),
    },
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: mocks.from,
    rpc: mocks.rpc,
  },
}));

vi.mock("@/contexts/CompanionMotionContext", () => ({
  useCompanionMotionSafe: () => ({
    triggerEvent: mocks.triggerEvent,
  }),
}));

vi.mock("@/utils/haptics", () => ({ haptics: mocks.haptics }));

import { COMPANION_TAP_LINES } from "@/config/companionBehaviors";

import { useCompanionInteractions } from "./useCompanionInteractions";

const fakeAnimationClock = () => {
  vi.useFakeTimers();
  // Bind window's RAF to the same clock as its timeouts in jsdom.
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) =>
    window.setTimeout(() => callback(performance.now()), 16));
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => window.clearTimeout(id));
};

describe("useCompanionInteractions", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  beforeEach(() => {
    window.localStorage.clear();
    mocks.from.mockClear();
    mocks.rpc.mockClear();
    mocks.triggerEvent.mockClear();
    mocks.haptics.light.mockClear();
    mocks.haptics.medium.mockClear();
    mocks.haptics.success.mockClear();
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
  });

  it("keeps tap reactions without a daily stage or mood questionnaire", async () => {
    const { result, unmount } = renderHook(() => useCompanionInteractions({
      companionId: "companion-1",
      currentStage: 21,
      prefersReducedMotion: false,
    }));

    act(() => result.current.interact("tap"));
    expect(result.current.bubble?.prompt).toBeNull();
    expect(result.current.bubble?.message).toBeTruthy();
    expect(mocks.haptics.light).toHaveBeenCalledOnce();
    expect(mocks.triggerEvent).toHaveBeenCalledWith(expect.objectContaining({ type: "touch" }));

    await waitFor(() => {
      expect(mocks.rpc).toHaveBeenCalledWith("record_companion_interaction", expect.objectContaining({
        p_companion_id: "companion-1",
        p_kind: "tap",
        p_prompt_key: null,
        p_answer_key: null,
        p_stage: 21,
        p_local_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      }));
    });

    expect(
      Object.keys(window.localStorage).some((key) => key.includes("guardian-protect-v1")),
    ).toBe(false);
    unmount();
  });

  it("finishes the full caption rotation across tab visits, gestures and evolution before repeating", () => {
    const options = { companionId: "companion-1", currentStage: 1, prefersReducedMotion: true };
    const first = renderHook(() => useCompanionInteractions(options));
    const seen: string[] = [];
    for (let i = 0; i < 25; i += 1) {
      act(() => first.result.current.interact("tap"));
      seen.push(first.result.current.bubble!.message);
      act(() => first.result.current.interact("pet"));
    }
    first.unmount();
    const second = renderHook(() => useCompanionInteractions({ ...options, currentStage: 5 }));
    for (let i = 25; i < 50; i += 1) {
      act(() => second.result.current.interact("hold"));
      act(() => second.result.current.interact("keyboard"));
      seen.push(second.result.current.bubble!.message);
    }
    expect(seen).toEqual(COMPANION_TAP_LINES);
    act(() => second.result.current.interact("tap"));
    expect(second.result.current.bubble?.message).toBe(seen[0]);
    second.unmount();
  });

  it("advances rapid taps synchronously and keeps each companion's place separate", () => {
    const { result, rerender, unmount } = renderHook(({ id }) => useCompanionInteractions({
      companionId: id, currentStage: 1, prefersReducedMotion: true,
    }), { initialProps: { id: "companion-1" } });
    act(() => {
      result.current.interact("tap");
      result.current.interact("tap");
    });
    expect(result.current.bubble?.message).toBe(COMPANION_TAP_LINES[1]);
    rerender({ id: "companion-2" });
    act(() => result.current.interact("tap"));
    expect(result.current.bubble?.message).toBe(COMPANION_TAP_LINES[0]);
    rerender({ id: "companion-1" });
    act(() => result.current.interact("tap"));
    expect(result.current.bubble?.message).toBe(COMPANION_TAP_LINES[2]);
    unmount();
  });

  it("continues captions when local storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("storage blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("storage blocked"); });
    const { result, unmount } = renderHook(() => useCompanionInteractions({
      companionId: "companion-1", currentStage: 1, prefersReducedMotion: true,
    }));
    for (let i = 0; i < 3; i += 1) {
      act(() => result.current.interact("tap"));
      expect(result.current.bubble?.message).toBe(COMPANION_TAP_LINES[i]);
    }
    unmount();
  });

  it("does not load retired daily answers even if server memory exists", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: { answer_key: "focus" }, error: null });
    const { result, unmount } = renderHook(() => useCompanionInteractions({
      companionId: "companion-1",
      currentStage: 21,
      prefersReducedMotion: true,
    }));

    expect(mocks.from).not.toHaveBeenCalled();
    act(() => result.current.interact("tap"));

    expect(result.current.bubble?.prompt).toBeNull();
    expect(result.current.bubble?.message).toBeTruthy();
    unmount();
  });
  it.each([
    ["tap", "companion-behavior-surprise"],
    ["pet", "companion-behavior-nuzzle"],
    ["hold", "companion-behavior-eye-contact"],
  ] as const)("exposes the %s character reaction to the portrait layer", async (gesture, className) => {
    const { result, unmount } = renderHook(() => useCompanionInteractions({
      companionId: "companion-1", currentStage: 1, prefersReducedMotion: false,
    }));
    try {
      act(() => result.current.interact(gesture));
      await waitFor(() => expect(result.current.activeBehaviorClassName).toBe(className));
    } finally {
      unmount();
    }
  });

  it("starts its action cycle after mounting in a hidden page and returning", () => {
    fakeAnimationClock();
    vi.setSystemTime(new Date(2026, 8, 27, 12));
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    const { result, unmount } = renderHook(() => useCompanionInteractions({
      companionId: "companion-1", currentStage: 1, prefersReducedMotion: false,
    }));
    try {
      act(() => vi.advanceTimersByTime(20_000));
      expect(result.current.activeBehaviorId).toBeNull();
      visibility.mockReturnValue("visible");
      act(() => document.dispatchEvent(new Event("visibilitychange")));
      act(() => vi.advanceTimersByTime(3_020));
      expect(result.current.activeBehaviorId).toBe("hatchling_hop");
    } finally { unmount(); }
  });

  describe("visible action scheduling", () => {
    beforeEach(() => {
      fakeAnimationClock();
      vi.setSystemTime(new Date(2026, 8, 27, 12));
    });

    it("waits for the portrait, then rotates hop, glance, stretch, and nuzzle", () => {
      const { result, rerender, unmount } = renderHook(({ active }) => useCompanionInteractions({
        companionId: "companion-1", currentStage: 1, prefersReducedMotion: false, active,
      }), { initialProps: { active: false } });
      try {
        act(() => vi.advanceTimersByTime(30_000));
        expect(result.current.activeBehaviorId).toBeNull();
        rerender({ active: true });
        for (const [delay, behavior, duration] of [
          [3_000, "hatchling_hop", 1_650],
          [5_044, "ambient_glance", 2_600],
          [4_777, "ambient_stretch", 2_900],
          [4_510, "touch_nuzzle", 1_900],
        ] as const) {
          act(() => vi.advanceTimersByTime(delay + 20));
          expect(result.current.activeBehaviorId).toBe(behavior);
          act(() => vi.advanceTimersByTime(duration));
          expect(result.current.activeBehaviorId).toBeNull();
        }
        expect(mocks.rpc).not.toHaveBeenCalled();
      } finally { unmount(); }
    });

    it("cancels hidden actions and starts a fresh visible cycle", () => {
      const { result, rerender, unmount } = renderHook(({ active }) => useCompanionInteractions({
        companionId: "companion-1", currentStage: 1, prefersReducedMotion: false, active,
      }), { initialProps: { active: true } });
      try {
        act(() => vi.advanceTimersByTime(3_020));
        expect(result.current.activeBehaviorId).toBe("hatchling_hop");
        rerender({ active: false });
        expect(result.current.activeBehaviorClassName).toBe("");
        act(() => vi.advanceTimersByTime(30_000));
        expect(result.current.activeBehaviorId).toBeNull();
        rerender({ active: true });
        act(() => vi.advanceTimersByTime(3_020));
        expect(result.current.activeBehaviorId).toBe("hatchling_hop");
      } finally { unmount(); }
    });

    it("does not let an ambient timer interrupt a tap", () => {
      const { result, unmount } = renderHook(() => useCompanionInteractions({
        companionId: "companion-1", currentStage: 1, prefersReducedMotion: false,
      }));
      try {
        act(() => vi.advanceTimersByTime(2_900));
        act(() => result.current.interact("tap"));
        act(() => vi.advanceTimersByTime(200));
        expect(result.current.activeBehaviorId).toBe("touch_surprise");
        act(() => vi.advanceTimersByTime(1_300));
        expect(result.current.activeBehaviorId).toBeNull();
        act(() => vi.advanceTimersByTime(3_020));
        expect(result.current.activeBehaviorId).toBe("hatchling_hop");
      } finally { unmount(); }
    });

    it("cancels a superseded animation frame and cleans up on unmount", () => {
      const { result, unmount } = renderHook(() => useCompanionInteractions({
        companionId: "companion-1", currentStage: 1, prefersReducedMotion: false,
      }));
      act(() => {
        result.current.interact("tap");
        result.current.interact("pet");
      });
      act(() => vi.advanceTimersByTime(20));
      expect(result.current.activeBehaviorId).toBe("touch_nuzzle");
      act(() => vi.advanceTimersByTime(1_400));
      expect(result.current.activeBehaviorId).toBe("touch_nuzzle");
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    });

    it("uses a visible stretch at night instead of only subtle breathing", () => {
      vi.setSystemTime(new Date(2026, 8, 27, 23));
      const { result, unmount } = renderHook(() => useCompanionInteractions({
        companionId: "companion-1", currentStage: 1, prefersReducedMotion: false,
      }));
      try {
        act(() => vi.advanceTimersByTime(3_020));
        expect(result.current.activeBehaviorId).toBe("ambient_stretch");
      } finally { unmount(); }
    });

    it("never starts an automatic action for reduced motion", () => {
      const { result, unmount } = renderHook(() => useCompanionInteractions({
        companionId: "companion-1", currentStage: 1, prefersReducedMotion: true,
      }));
      try {
        act(() => vi.advanceTimersByTime(30_000));
        act(() => result.current.interact("tap"));
        act(() => vi.advanceTimersByTime(20));
        expect(result.current.activeBehaviorClassName).toBe("");
        expect(result.current.activeBehaviorId).toBeNull();
        expect(result.current.bubble?.message).toBeTruthy();
      } finally { unmount(); }
    });
  });
});

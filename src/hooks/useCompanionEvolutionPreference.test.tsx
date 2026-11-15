import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useCompanionEvolutionPreference } from "./useCompanionEvolutionPreference";

describe("optional companion evolution", () => {
  beforeEach(() => localStorage.clear());
  it("updates all mounted views, persists across reopening, and restores explicitly", () => {
    const a = renderHook(() => useCompanionEvolutionPreference("user", "companion"));
    const b = renderHook(() => useCompanionEvolutionPreference("user", "companion"));
    act(() => a.result.current.setDeferred(true));
    expect(b.result.current.deferred).toBe(true);
    a.unmount();
    const c = renderHook(() => useCompanionEvolutionPreference("user", "companion"));
    expect(c.result.current.deferred).toBe(true);
    act(() => c.result.current.setDeferred(false));
    expect(b.result.current.deferred).toBe(false);
  });
  it("isolates preferences by account and companion", () => {
    const view = renderHook(({ user, companion }) => useCompanionEvolutionPreference(user, companion), { initialProps: { user: "one", companion: "a" } });
    act(() => view.result.current.setDeferred(true));
    view.rerender({ user: "two", companion: "a" }); expect(view.result.current.deferred).toBe(false);
    view.rerender({ user: "one", companion: "b" }); expect(view.result.current.deferred).toBe(false);
    view.rerender({ user: "one", companion: "a" }); expect(view.result.current.deferred).toBe(true);
  });
  it("does not save a preference without an identified owner and companion", () => {
    const view = renderHook(() => useCompanionEvolutionPreference(null, "a"));
    act(() => view.result.current.setDeferred(true));
    expect(view.result.current.deferred).toBe(false);
    expect(localStorage.length).toBe(0);
  });
});

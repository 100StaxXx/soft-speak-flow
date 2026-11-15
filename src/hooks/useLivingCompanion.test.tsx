import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useLivingCompanion } from "./useLivingCompanion";
const mocks = vi.hoisted(() => ({ user: { id: "user-1" } as { id: string } | null, triggerEvent: vi.fn(), from: vi.fn(), invoke: vi.fn() }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock("@/contexts/CompanionMotionContext", () => ({ useCompanionMotionSafe: () => ({ triggerEvent: mocks.triggerEvent }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from, functions: { invoke: mocks.invoke } } }));
describe("nonverbal companion reactions", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.user = { id: "user-1" }; });
  it("preserves visual reactions without reading or writing dialogue history", async () => {
    const { result } = renderHook(useLivingCompanion);
    expect(await result.current.triggerReaction("quest", { momentType: "breakthrough" })).toBe(true);
    expect(mocks.triggerEvent).toHaveBeenCalledWith({ type: "streak", intensity: "heroic", reason: "Activity celebration" });
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it("preserves the focus-duration threshold", async () => {
    const { result } = renderHook(useLivingCompanion);
    expect(await result.current.triggerPomodoroComplete(14)).toBe(false);
    expect(mocks.triggerEvent).not.toHaveBeenCalled();
    expect(await result.current.triggerPomodoroComplete(15)).toBe(true);
    expect(mocks.triggerEvent).toHaveBeenCalledOnce();
  });
  it("does not produce reactions without an authenticated user", async () => {
    mocks.user = null;
    const { result } = renderHook(useLivingCompanion);
    expect(await result.current.triggerComeback()).toBe(false);
    expect(mocks.triggerEvent).not.toHaveBeenCalled();
  });
});

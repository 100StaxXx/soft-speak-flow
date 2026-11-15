import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCompletionFeedback } from "./useCompletionFeedback";
const mocks = vi.hoisted(() => ({ triggerEvent: vi.fn(), invoke: vi.fn(), success: vi.fn() }));
vi.mock("@/contexts/CompanionMotionContext", () => ({ useCompanionMotionSafe: () => ({ triggerEvent: mocks.triggerEvent }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: mocks.invoke } } }));
vi.mock("@/components/ui/sonner", () => ({ toast: { success: mocks.success } }));
describe("nonverbal completion feedback", () => {
  beforeEach(() => vi.clearAllMocks());
  it("celebrates with motion without generating a spoken or written pet reply", async () => {
    const { result } = renderHook(useCompletionFeedback);
    await result.current.triggerCompletionFeedback({ taskId: "quest-1", taskTitle: "Read" });
    expect(mocks.triggerEvent).toHaveBeenCalledWith({ type: "quest_complete", intensity: "medium", reason: "Completed activity" });
    expect(mocks.invoke).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
  });
  it("retains ritual animation and the Undo action as an app notification", async () => {
    const undo = vi.fn();
    const { result } = renderHook(useCompletionFeedback);
    await result.current.triggerCompletionFeedback({ taskId: "ritual-1", taskTitle: "Walk", completionSource: "ritual" }, { action: { label: "Undo", onSelect: undo } });
    expect(mocks.triggerEvent).toHaveBeenCalledWith(expect.objectContaining({ type: "streak" }));
    expect(mocks.success).toHaveBeenCalledWith("Quest complete", { description: "Walk", action: { label: "Undo", onClick: undo } });
    mocks.success.mock.calls[0][1].action.onClick();
    expect(undo).toHaveBeenCalledOnce();
  });
  it("ignores incomplete events", async () => {
    const { result } = renderHook(useCompletionFeedback);
    await result.current.triggerCompletionFeedback({ taskId: "", taskTitle: "" });
    expect(mocks.triggerEvent).not.toHaveBeenCalled();
  });
});

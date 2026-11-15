import { act, render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TalkPopupProvider, useTalkPopupContext, useTalkPopupContextSafe } from "./TalkPopupContext";

const mocks = vi.hoisted(() => ({ from: vi.fn(), popup: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));
vi.mock("@/components/companion/CompanionTalkPopup", () => ({ CompanionTalkPopup: mocks.popup }));

describe("nonverbal companion popup compatibility", () => {
  it("renders children without mounting dialogue or looking up a pet", async () => {
    render(<TalkPopupProvider><p>Agenda</p></TalkPopupProvider>);
    expect(screen.getByText("Agenda")).toBeInTheDocument();
    const { result } = renderHook(useTalkPopupContext, { wrapper: TalkPopupProvider });
    await act(async () => {
      await result.current.show({ message: "I am proud of you" });
      expect(await result.current.replaceCurrent({ message: "My new message" })).toBe(false);
      result.current.dismiss();
    });
    expect(result.current.isVisible).toBe(false);
    expect(screen.queryByText("I am proud of you")).not.toBeInTheDocument();
    expect(mocks.popup).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("keeps safe callers silent outside the provider", async () => {
    const { result } = renderHook(useTalkPopupContextSafe);
    await result.current.show({ message: "An old caller" });
    expect(result.current.isVisible).toBe(false);
    expect(await result.current.replaceCurrent({ message: "Replacement" })).toBe(false);
  });
});

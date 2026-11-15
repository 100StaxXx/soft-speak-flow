import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DraggableFAB } from "./DraggableFAB";
import { DRAGGABLE_FAB_STORAGE_KEY_V3 } from "@/hooks/useDraggableFAB";

const mocks = vi.hoisted(() => ({
  storage: new Map<string, string>(),
  planner: vi.fn(), quest: vi.fn(), focus: vi.fn(), resist: vi.fn(), generation: vi.fn(),
  tutorialStep: null as string | null,
  visual: {
    companionId: "companion-1", companionLabel: "Ignirath", currentStage: 1,
    imageUrl: "/ignirath-scene.png", currentSceneImageUrl: "/ignirath-scene.png",
    focalX: null, focalY: null, element: "fire", usesPortraitShell: false,
    launcherAwayImageUrl: "/ignirath-cutout.png", launcherAwayFocalX: null, launcherAwayFocalY: null,
    launcherAwayUsesPortraitShell: false, launcherAwayHasTransparentBackground: true,
  } as Record<string, unknown>,
}));
vi.mock("@/utils/storage", () => ({ safeLocalStorage: {
  getItem: (key: string) => mocks.storage.get(key) ?? null,
  setItem: (key: string, value: string) => { mocks.storage.set(key, value); return true; },
  removeItem: (key: string) => mocks.storage.delete(key),
} }));
vi.mock("@/hooks/useJourneysCompanionVisual", () => ({ useJourneysCompanionVisual: () => mocks.visual }));
vi.mock("@/hooks/useCompanionLauncherImage", () => ({ useCompanionLauncherImage: mocks.generation }));
vi.mock("@/hooks/usePostOnboardingMentorGuidance", () => ({ usePostOnboardingMentorGuidance: () => ({ currentStep: mocks.tutorialStep }) }));
vi.mock("@/hooks/useCompanionImageBackgroundCutout", () => ({ useCompanionImageBackgroundCutout: () => ({ cutoutSrc: null, status: "idle" }) }));

const props = () => ({ onCreateQuest: mocks.quest, onOpenCompanionPlanner: mocks.planner, onStartFocus: mocks.focus, onStartResist: mocks.resist });
const launcher = () => screen.getByTestId("journeys-companion-launcher-floating");
const open = () => fireEvent.click(launcher());
const choose = (id: string) => fireEvent.click(screen.getByTestId(`journeys-companion-launcher-option-${id}`));

describe("companion quick actions", () => {
  it("suppresses native callout and image dragging on the companion", () => {
    render(<DraggableFAB {...props()} />);
    for (const type of ["contextmenu", "dragstart"]) {
      const event = new Event(type, { bubbles: true, cancelable: true });
      expect(launcher().dispatchEvent(event)).toBe(false);
    }
    expect(launcher().querySelector("img")).toHaveAttribute("draggable", "false");
  });
  beforeEach(() => {
    vi.clearAllMocks(); mocks.storage.clear(); mocks.tutorialStep = null;
    mocks.visual = { ...mocks.visual, companionId: "companion-1", companionLabel: "Ignirath", currentStage: 1,
      currentSceneImageUrl: "/ignirath-scene.png", imageUrl: "/ignirath-scene.png", launcherAwayImageUrl: "/ignirath-cutout.png" };
    Object.defineProperty(window, "innerWidth", { value: 400, writable: true, configurable: true });
    Object.defineProperty(window, "innerHeight", { value: 800, writable: true, configurable: true });
    document.documentElement.style.setProperty("--bottom-nav-runtime-offset", "96px");
  });
  afterEach(() => vi.useRealTimers());

  it("restores the user's actual companion and exposes the four nonverbal shortcuts", () => {
    render(<DraggableFAB {...props()} />);
    expect(screen.getByRole("img", { name: "Ignirath" })).toHaveAttribute("src", "/ignirath-cutout.png");
    expect(launcher()).toHaveAttribute("aria-expanded", "false");
    open();
    const panel = screen.getByRole("dialog", { name: "Your next adventure" });
    expect(launcher()).toHaveAttribute("aria-expanded", "true");
    expect(launcher()).toHaveAttribute("aria-controls", panel.id);
    for (const label of ["Add Quest", "Plan My Day", "Start Focus", "Resist"]) {
      expect(within(panel).getByRole("button", { name: new RegExp(label) })).toBeEnabled();
    }
    expect(within(panel).getAllByRole("button")).toHaveLength(5); // Four actions plus close.
    expect(panel).not.toHaveTextContent(/chat|free talk|past chats/i);
    expect(mocks.planner).not.toHaveBeenCalled();
    expect(mocks.generation).not.toHaveBeenCalled();
  });

  it("keeps the same cutout when the companion turns toward the open menu", () => {
    render(<DraggableFAB {...props()} />);
    expect(launcher()).toHaveAttribute("data-face-direction", "away");
    expect(launcher().parentElement?.querySelector(".companion-quick-launcher-badge")).toBeNull();
    open();
    expect(launcher()).toHaveAttribute("data-face-direction", "front");
    expect(launcher().parentElement?.querySelector(".companion-quick-launcher-badge")).toBeNull();
    expect(screen.getByRole("img", { name: "Ignirath" })).toHaveAttribute("src", "/ignirath-cutout.png");
  });

  it("keeps the current companion background-free while a new launcher cutout is unavailable", () => {
    mocks.visual.launcherAwayImageUrl = null;
    render(<DraggableFAB {...props()} />);
    const image = screen.getByRole("img", { name: "Ignirath" });
    expect(image).toHaveAttribute("src", "/ignirath-scene.png");
    expect(image.parentElement).not.toHaveClass("bg-slate-900");
    expect(image.parentElement).not.toHaveClass("ring-4");
    open();
    expect(mocks.generation).not.toHaveBeenCalled();
  });

  it("keeps an egg visible before hatch", () => {
    mocks.visual.currentStage = 0;
    mocks.visual.launcherAwayImageUrl = "/egg.png";
    render(<DraggableFAB {...props()} />);
    expect(screen.getByRole("img", { name: "Ignirath" })).toHaveAttribute("src", "/egg.png");
    open();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it.each([["quest", "quest"], ["focus", "focus"], ["resist", "resist"]] as const)("routes %s directly without starting a planner conversation", async (id, callback) => {
    render(<DraggableFAB {...props()} />);
    open(); choose(id);
    expect(mocks[callback]).toHaveBeenCalledTimes(1);
    expect(mocks.planner).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("passes the selected day's full context to the neutral Planner", () => {
    const intent = { id: "date-context", message: "Plan selected day", target: "planner" as const,
      starterIntent: "plan_day" as const, selectedDate: "2026-10-06", briefingContext: null };
    const createIntent = vi.fn(() => intent);
    render(<DraggableFAB {...props()} planDayLabel="Plan Day" createPlanDayLaunchIntent={createIntent} />);
    open(); choose("plan-day");
    expect(createIntent).toHaveBeenCalledTimes(1);
    expect(mocks.planner).toHaveBeenCalledWith(intent);
  });

  it("uses a planner-only intent when there is no date-context factory", () => {
    render(<DraggableFAB {...props()} />);
    open(); choose("plan-day");
    expect(mocks.planner).toHaveBeenCalledWith(expect.objectContaining({ target: "planner", starterIntent: "plan_day", message: "Plan my day" }));
  });

  it("keeps tutorial New goal available only during its onboarding step", () => {
    mocks.tutorialStep = "new_goal";
    const goalEvent = vi.fn();
    window.addEventListener("companion-new-goal-started", goalEvent);
    render(<DraggableFAB {...props()} />);
    open(); choose("goal");
    expect(goalEvent).toHaveBeenCalledOnce();
    expect(mocks.planner).toHaveBeenCalledWith(expect.objectContaining({ starterIntent: "goal_breakdown_start", target: "planner" }));
    window.removeEventListener("companion-new-goal-started", goalEvent);
  });

  it("disables unwired shortcuts instead of showing dead actions", () => {
    render(<DraggableFAB onOpenCompanionPlanner={mocks.planner} />);
    open();
    expect(screen.getByTestId("journeys-companion-launcher-option-focus")).toBeDisabled();
    expect(screen.getByTestId("journeys-companion-launcher-option-quest")).toBeDisabled();
  });

  it("supports the legacy add-quest callback without requiring a planner callback", () => {
    render(<DraggableFAB onTap={mocks.quest} />);
    open(); choose("quest");
    expect(mocks.quest).toHaveBeenCalledOnce();
  });

  it("closes on a second launcher tap", async () => {
    render(<DraggableFAB {...props()} />);
    open(); fireEvent.pointerDown(launcher()); fireEvent.pointerUp(launcher()); fireEvent.click(launcher());
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("closes with Escape and returns keyboard focus to the launcher", async () => {
    render(<DraggableFAB {...props()} />);
    open(); fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(launcher()).toHaveFocus());
  });

  it("closes on an outside press", async () => {
    render(<><button data-testid="outside">Outside</button><DraggableFAB {...props()} /></>);
    open();
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    fireEvent.pointerDown(screen.getByTestId("outside"), { pointerType: "mouse" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("suppresses activation after dragging, and separates menu interactions from drag handlers", () => {
    vi.useFakeTimers(); render(<DraggableFAB {...props()} />);
    const root = launcher().parentElement!;
    act(() => {
      fireEvent.pointerDown(launcher(), { pointerId: 7, pointerType: "touch", button: 0, clientX: 300, clientY: 596 });
      vi.advanceTimersByTime(500);
      fireEvent.pointerMove(launcher(), { pointerId: 7, pointerType: "touch", clientX: 180, clientY: 220 });
      fireEvent.pointerUp(launcher(), { pointerId: 7, pointerType: "touch", clientX: 180, clientY: 220 });
    });
    fireEvent.click(launcher());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    act(() => { vi.runOnlyPendingTimers(); });
    open();
    expect(root.contains(screen.getByRole("dialog"))).toBe(false);
  });

  it("dismisses the menu when the account's companion changes", async () => {
    const view = render(<DraggableFAB {...props()} />);
    open(); mocks.visual.companionId = "new-account-companion";
    view.rerender(<DraggableFAB {...props()} />);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("captures pointer input on the button itself so real taps are not retargeted to its wrapper", () => {
    render(<DraggableFAB {...props()} />);
    const capture = vi.fn();
    launcher().setPointerCapture = capture;
    fireEvent.pointerDown(launcher(), { pointerId: 4, pointerType: "mouse", button: 0 });
    expect(capture).toHaveBeenCalledWith(4);
    fireEvent.pointerUp(launcher(), { pointerId: 4, pointerType: "mouse", button: 0 });
    open();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("fans out three icon-only Agenda actions and routes each one", () => {
    const talk = vi.fn();
    render(<DraggableFAB {...props()} onAskSchedule={talk} />);
    for (const [name, action] of [["Resist", mocks.resist], ["Pomodoro timer", mocks.focus], ["Talk", talk]] as const) {
      open();
      const icon = screen.getByRole("button", {name});
      expect(icon.textContent).toBe("");
      fireEvent.click(icon);
      expect(action).toHaveBeenCalledOnce();
    }
    expect(talk).toHaveBeenCalledWith("talk");
  });

  it.each([
    [16, 120, "left", "top"], [216, 520, "right", "bottom"],
  ])("anchors safely from saved position %s,%s", (x, y, horizontal, vertical) => {
    mocks.storage.set(DRAGGABLE_FAB_STORAGE_KEY_V3, JSON.stringify({ x, y }));
    render(<DraggableFAB {...props()} />); open();
    expect(screen.getByRole("dialog")).toHaveAttribute("data-popup-horizontal", horizontal);
    expect(screen.getByRole("dialog")).toHaveAttribute("data-popup-vertical", vertical);
  });
});

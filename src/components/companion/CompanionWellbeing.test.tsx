import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CompanionWellbeing } from "./CompanionWellbeing";
import { WELLBEING_OPTIONS, type WellbeingCategory } from "@/shared/companionWellbeing";
import { dailyWellbeingSuggestions } from "@/shared/dailyWellbeingSuggestions";
const mocks = vi.hoisted(() => ({
  user: { id: "user-1" } as { id: string } | null,
  state: { day: "2026-10-21", checked: {} as Record<string, boolean>, pending: {} as Record<string, boolean>, errors: {} as Record<string, string>, loading: false, loadError: false, toggle: vi.fn(), retry: vi.fn() },
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock("@/hooks/useWellbeingCheckIns", () => ({ useWellbeingCheckIns: () => mocks.state }));
const currentOption = (category: WellbeingCategory) => ({...WELLBEING_OPTIONS[category], suggestions: dailyWellbeingSuggestions(category, mocks.state.day, mocks.user?.id ?? "user-1")});
const props = { companionId: "one", currentStage: 5, sourceImageUrl: "one.png", isVisible: true };
describe("Mind Body Soul original activity layout", () => {
  beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); mocks.state.day = "2026-10-21"; mocks.user = { id: "user-1" }; Object.assign(mocks.state, { checked: {}, pending: {}, errors: {}, loading: false, loadError: false }); });
  it.each(["mind", "body", "soul"] as WellbeingCategory[])("opens %s options and checks an activity off directly", category => {
    const option = currentOption(category);
    render(<CompanionWellbeing {...props} />);
    fireEvent.click(screen.getByRole("button", { name: option.label }));
    expect(mocks.state.toggle).not.toHaveBeenCalled();
    option.suggestions.forEach(idea => expect(screen.getByRole("button", { name: `Check off: ${idea.title}` })).toBeEnabled());
    expect(screen.getByText(`${option.description} Only if it feels right.`)).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: `Check off: ${option.suggestions[1].title}` }));
    expect(mocks.state.toggle).toHaveBeenCalledExactlyOnceWith(category);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText(/Plan:|Create task/)).not.toBeInTheDocument();
  });
  it.each(["mind", "body", "soul"] as WellbeingCategory[])("crosses out only the completed %s activity and restores it on reopening", category => {
    const option = currentOption(category);
    let view = render(<CompanionWellbeing {...props} />);
    fireEvent.click(screen.getByRole("button", { name: option.label }));
    fireEvent.click(screen.getByRole("button", { name: `Check off: ${option.suggestions[1].title}` }));
    mocks.state.checked = { [category]: true }; mocks.state.pending = { [category]: true };
    view.rerender(<CompanionWellbeing {...props} />);
    expect(screen.getByText(option.suggestions[1].title)).not.toHaveClass("line-through");
    mocks.state.pending = {}; view.rerender(<CompanionWellbeing {...props} />);
    expect(screen.getByText(option.suggestions[1].title)).toHaveClass("line-through");
    expect(screen.getByText(option.suggestions[0].title)).not.toHaveClass("line-through");
    expect(screen.getByText(option.suggestions[2].title)).not.toHaveClass("line-through");
    view.unmount(); view = render(<CompanionWellbeing {...props} />);
    fireEvent.click(screen.getByRole("button", { name: option.label }));
    expect(screen.getByRole("button", { name: `Completed: ${option.suggestions[1].title}` })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: `Undo ${option.label} check-off` }));
    mocks.state.checked = {}; view.rerender(<CompanionWellbeing {...props} />);
    expect(screen.getByText(option.suggestions[1].title)).not.toHaveClass("line-through");
  });
  it("does not strike through failed saves, yesterday's choice, or another account's choice", () => {
    const title = currentOption("mind").suggestions[2].title;
    const view = render(<CompanionWellbeing {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Mind" }));
    fireEvent.click(screen.getByRole("button", { name: `Check off: ${title}` }));
    mocks.state.errors = { mind: "Couldn't save. Tap again to retry." };
    view.rerender(<CompanionWellbeing {...props} />);
    expect(screen.queryByText(title)).not.toHaveClass("line-through");
    mocks.state.checked = { mind: true }; mocks.state.day = "2026-10-22";
    view.rerender(<CompanionWellbeing {...props} />);
    expect(screen.queryByRole("button", {name: /^Completed:/})).not.toBeInTheDocument();
    mocks.state.day = "2026-10-21"; mocks.user = { id: "user-2" };
    view.rerender(<CompanionWellbeing {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Mind" }));
    expect(screen.queryByRole("button", {name: /^Completed:/})).not.toBeInTheDocument();
  });

  it("changes all three activities on the next mission day without changing layout", () => {
    const view = render(<CompanionWellbeing {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Mind" }));
    const today = screen.getAllByRole("button", { name: /^Check off:/ }).map(el => el.getAttribute("aria-label"));
    view.unmount();
    const next = render(<CompanionWellbeing {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Mind" }));
    expect(screen.getAllByRole("button", { name: /^Check off:/ }).map(el => el.getAttribute("aria-label"))).toEqual(today);
    mocks.state.day = "2026-10-22";
    next.rerender(<CompanionWellbeing {...props} />);
    const tomorrow = screen.getAllByRole("button", { name: /^Check off:/ });
    expect(tomorrow).toHaveLength(3);
    expect(tomorrow.every(el => !today.includes(el.getAttribute("aria-label")))).toBe(true);
    expect(mocks.state.toggle).not.toHaveBeenCalled();
  });
  it("keeps a completed activity from the old static list visible today", () => {
    const daily = currentOption("mind").suggestions;
    const legacy = WELLBEING_OPTIONS.mind.suggestions.find(idea => !daily.some(item => item.title === idea.title))!;
    localStorage.setItem("cosmiq-care-choices:user-1", JSON.stringify({day: mocks.state.day, titles: {mind: legacy.title}}));
    mocks.state.checked = {mind: true};
    const view = render(<CompanionWellbeing {...props} />);
    fireEvent.click(screen.getByRole("button", {name: "Mind"}));
    expect(screen.getByRole("button", {name: `Completed: ${legacy.title}`})).toBeDisabled();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    mocks.state.day = "2026-10-22"; mocks.state.checked = {};
    view.rerender(<CompanionWellbeing {...props} />);
    expect(screen.queryByRole("button", {name: /^Completed:/})).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", {name: /^Check off:/}).every(el => !el.hasAttribute("disabled"))).toBe(true);
  });
  it("has one category row, switches suggestions, and closes from the X or selected tab", () => {
    render(<CompanionWellbeing {...props} />);
    expect(screen.getAllByRole("button")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Mind" }));
    expect(screen.getByRole("button", { name: "Mind" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Soul" }));
    expect(screen.queryByText("Learn one small new thing")).not.toBeInTheDocument();
    expect(screen.getByText(currentOption("soul").suggestions[0].title)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close ideas" }));
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Body" }));
    fireEvent.click(screen.getByRole("button", { name: "Body" }));
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(mocks.state.toggle).not.toHaveBeenCalled();
  });
  it("prevents accidental undo through an activity and provides an explicit undo action", () => {
    mocks.state.checked = { mind: true };
    render(<CompanionWellbeing {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Mind" }));
    expect(screen.getByRole("status")).toHaveTextContent("Mind completed for today");
    screen.getAllByRole("button", { name: /^Check off:/ }).forEach(button => {
      expect(button).toBeDisabled(); fireEvent.click(button);
    });
    expect(mocks.state.toggle).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Undo Mind check-off" }));
    expect(mocks.state.toggle).toHaveBeenCalledExactlyOnceWith("mind");
  });
  it("blocks repeat completion while saving but still allows other categories", () => {
    mocks.state.pending = { mind: true }; mocks.state.errors = { body: "Couldn't save. Tap again to retry." };
    render(<CompanionWellbeing {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Mind" }));
    screen.getAllByRole("button", { name: /^Check off:/ }).forEach(button => expect(button).toBeDisabled());
    expect(screen.getByRole("status")).toHaveTextContent("Saving check-off");
    fireEvent.click(screen.getByRole("button", { name: "Body" }));
    expect(screen.getByRole("button", { name: `Check off: ${currentOption("body").suggestions[0].title}` })).toBeEnabled();
    expect(screen.getByRole("alert")).toHaveTextContent("Tap again to retry");
  });
  it("lets players browse after a load error but never overwrites unknown saved state", () => {
    mocks.state.loadError = true;
    render(<CompanionWellbeing {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Body" }));
    screen.getAllByRole("button", { name: /^Check off:/ }).forEach(button => expect(button).toBeDisabled());
    fireEvent.click(screen.getByRole("button", { name: "Retry" })); expect(mocks.state.retry).toHaveBeenCalledOnce();
    expect(mocks.state.toggle).not.toHaveBeenCalled();
  });
  it("disables actions while hidden and hides them for eggs or signed-out users", () => {
    const view = render(<CompanionWellbeing {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Soul" }));
    view.rerender(<CompanionWellbeing {...props} isVisible={false} />);
    expect(screen.getAllByRole("button").every(el => el.hasAttribute("disabled"))).toBe(true);
    view.rerender(<CompanionWellbeing {...props} currentStage={0} />);
    expect(screen.queryByRole("region", { name: "Mind Body Soul" })).not.toBeInTheDocument();
    mocks.user = null; view.rerender(<CompanionWellbeing {...props} />);
    expect(screen.queryByRole("region", { name: "Mind Body Soul" })).not.toBeInTheDocument();
  });
});

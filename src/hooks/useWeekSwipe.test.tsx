import { fireEvent, render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { useWeekSwipe } from "./useWeekSwipe";
function Surface({ onSwipe, allowButtons = false }: { onSwipe: (direction: -1 | 1) => void; allowButtons?: boolean }) {
  const handlers = useWeekSwipe(onSwipe, { allowButtons });
  return <div data-testid="surface" {...handlers}><button>Task</button><input aria-label="Input" /><div data-quest-card-shell>Draggable task</div></div>;
}
const point = (x: number, y = 100) => ({ clientX: x, clientY: y });
describe("week swipe", () => {
  it("pages left and right, never a short tap", () => {
    const onSwipe = vi.fn(); render(<Surface onSwipe={onSwipe} />); const el = screen.getByTestId("surface");
    fireEvent.touchStart(el, { touches: [point(200)] }); fireEvent.touchEnd(el, { changedTouches: [point(80)] });
    fireEvent.touchStart(el, { touches: [point(80)] }); fireEvent.touchEnd(el, { changedTouches: [point(200)] });
    fireEvent.touchStart(el, { touches: [point(80)] }); fireEvent.touchEnd(el, { changedTouches: [point(100)] });
    expect(onSwipe.mock.calls).toEqual([[1], [-1]]);
  });
  it("ignores vertical scroll, cancelled touch, edge gestures, multitouch and long presses", () => {
    const onSwipe = vi.fn(); render(<Surface onSwipe={onSwipe} />); const el = screen.getByTestId("surface");
    fireEvent.touchStart(el, { touches: [point(200)] }); fireEvent.touchMove(el, { touches: [point(190, 150)] }); fireEvent.touchEnd(el, { changedTouches: [point(80, 150)] });
    fireEvent.touchStart(el, { touches: [point(200)] }); fireEvent.touchCancel(el); fireEvent.touchEnd(el, { changedTouches: [point(80)] });
    fireEvent.touchStart(el, { touches: [point(5)] }); fireEvent.touchEnd(el, { changedTouches: [point(150)] });
    fireEvent.touchStart(el, { touches: [point(200), point(250)] }); fireEvent.touchEnd(el, { changedTouches: [point(80)] });
    const now = vi.spyOn(Date, "now").mockReturnValue(0);
    fireEvent.touchStart(el, { touches: [point(200)] }); now.mockReturnValue(600); fireEvent.touchEnd(el, { changedTouches: [point(80)] }); now.mockRestore();
    expect(onSwipe).not.toHaveBeenCalled();
  });
  it("leaves tasks, forms and dragging to their existing controls", () => {
    const onSwipe = vi.fn(); render(<Surface onSwipe={onSwipe} />);
    for (const el of [screen.getByRole("button"), screen.getByRole("textbox"), screen.getByText("Draggable task")]) {
      fireEvent.touchStart(el, { touches: [point(200)] }); fireEvent.touchEnd(el, { changedTouches: [point(80)] });
    }
    expect(onSwipe).not.toHaveBeenCalled();
  });
  it("allows swiping date buttons but suppresses the accidental click after swiping", () => {
    const onSwipe = vi.fn(); render(<Surface onSwipe={onSwipe} allowButtons />); const el = screen.getByRole("button");
    const onClick = vi.fn(); el.addEventListener("click", onClick);
    fireEvent.touchStart(el, { touches: [point(200)] }); fireEvent.touchEnd(el, { changedTouches: [point(80)] });
    fireEvent.click(el, { detail: 1 }); expect(onClick).not.toHaveBeenCalled(); expect(onSwipe).toHaveBeenCalledWith(1);
  });
});

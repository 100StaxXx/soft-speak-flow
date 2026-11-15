import { useState } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CalendarWeekStrip } from "./CalendarWeekStrip";

function pointer(el: HTMLElement, type: string, x: number, y = 100, extra = {}) {
  fireEvent(el, Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 }), {
    pointerId: 1, pointerType: "mouse", isPrimary: true, ...extra,
  }));
}

function setup(initialDate = "2026-10-17T12:00:00") {
  const onSelect = vi.fn();
  function Harness() {
    const [date, setDate] = useState(new Date(initialDate));
    return <><output>{date.toISOString()}</output><CalendarWeekStrip selectedDate={date}
      onDateSelect={next => { onSelect(next); setDate(next); }} tasksPerDay={{ "2026-10-17": 2 }} /></>;
  }
  render(<Harness />);
  const strip = screen.getByTestId("journeys-mobile-date-strip");
  vi.spyOn(strip, "getBoundingClientRect").mockReturnValue({ width: 390 } as DOMRect);
  return { strip, onSelect };
}

describe("CalendarWeekStrip", () => {
  it("follows a held drag before changing date, then settles and allows the previous day", async () => {
    const { strip, onSelect } = setup();
    pointer(strip, "pointerdown", 300);
    pointer(strip, "pointermove", 170);
    await waitFor(() => expect(strip.firstElementChild).toHaveStyle({ transform: "translateX(-130px)" }));
    expect(onSelect).not.toHaveBeenCalled();
    // A slow deliberate drag must work too, unlike the old 550ms swipe cutoff.
    await act(() => new Promise(resolve => setTimeout(resolve, 560)));
    pointer(strip, "pointerup", 170);
    expect(onSelect).toHaveBeenLastCalledWith(new Date("2026-10-18T12:00:00"));
    await screen.findByRole("button", { name: "Sunday, October 18, 2026" });
    await waitFor(() => expect(strip.firstElementChild).toHaveStyle({ transform: "none" }));
    pointer(strip, "pointerdown", 100);
    pointer(strip, "pointermove", 240);
    pointer(strip, "pointerup", 240);
    expect(onSelect).toHaveBeenLastCalledWith(new Date("2026-10-17T12:00:00"));
  });

  it("returns a short drag to its week and suppresses the resulting click", async () => {
    const { strip, onSelect } = setup();
    const day = screen.getByRole("button", { name: "Friday, October 16, 2026" });
    pointer(day, "pointerdown", 200);
    pointer(day, "pointermove", 185);
    pointer(day, "pointerup", 185);
    fireEvent.click(day, { detail: 1 });
    await waitFor(() => expect(strip.firstElementChild).toHaveStyle({ transform: "none" }));
    expect(onSelect).not.toHaveBeenCalled();
    pointer(day, "pointerdown", 200);
    pointer(day, "pointerup", 200);
    fireEvent.click(day, { detail: 1 });
    expect(onSelect).toHaveBeenCalledWith(new Date("2026-10-16T00:00:00"));
  });

  it("leaves vertical scroll, screen edges and cancelled gestures alone", async () => {
    const { strip, onSelect } = setup();
    pointer(strip, "pointerdown", 200);
    pointer(strip, "pointermove", 195, 140);
    pointer(strip, "pointermove", 80, 140);
    pointer(strip, "pointerup", 80, 140);
    pointer(strip, "pointerdown", 5, 100, { pointerType: "touch" });
    pointer(strip, "pointermove", 150);
    pointer(strip, "pointerup", 150);
    pointer(strip, "pointerdown", 300);
    pointer(strip, "pointermove", 100);
    pointer(strip, "pointercancel", 100);
    expect(onSelect).not.toHaveBeenCalled();
    await waitFor(() => expect(strip.firstElementChild).toHaveStyle({ transform: "none" }));
  });

  it("exposes only the visible week's dates to keyboard and screen readers", () => {
    const { strip } = setup();
    expect(within(strip).getAllByRole("button")).toHaveLength(7);
    expect(strip.querySelectorAll('[tabindex="0"]')).toHaveLength(7);
    expect(strip.querySelectorAll('[inert]')).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Saturday, October 17, 2026" })).toHaveAttribute("aria-pressed", "true");
  });

  it("animates external navigation and settles on the latest destination after rapid changes", async () => {
    const props = { onDateSelect: vi.fn(), tasksPerDay: {} };
    const { rerender } = render(<CalendarWeekStrip {...props} selectedDate={new Date("2026-10-17T12:00:00")} />);
    const strip = screen.getByTestId("journeys-mobile-date-strip");
    vi.spyOn(strip, "getBoundingClientRect").mockReturnValue({ width: 390 } as DOMRect);
    rerender(<CalendarWeekStrip {...props} selectedDate={new Date("2026-10-24T12:00:00")} />);
    expect(screen.getByRole("button", { name: "Saturday, October 17, 2026" })).toBeInTheDocument();
    rerender(<CalendarWeekStrip {...props} selectedDate={new Date("2027-01-02T12:00:00")} />);
    await screen.findByRole("button", { name: "Saturday, January 2, 2027" });
    await waitFor(() => expect(strip.firstElementChild).toHaveStyle({ transform: "none" }));
    expect(within(strip).getAllByRole("button")).toHaveLength(7);
  });
});

function touch(el: HTMLElement, type: string, x: number, y = 100, extra = {}) {
  const point = { identifier: 1, clientX: x, clientY: y };
  return fireEvent(el, new TouchEvent(type, { bubbles: true, cancelable: true,
    touches: type === 'touchend' || type === 'touchcancel' ? [] : [point as Touch], changedTouches: [point as Touch], ...extra }));
}
describe('native week-strip touch gestures', () => {
  it('tracks a touch drag, prevents only horizontal scrolling, snaps exactly once, and preserves taps', async () => {
    const { strip, onSelect } = setup();
    const day = screen.getByRole('button', { name: 'Saturday, October 17, 2026' });
    pointer(day, 'pointerdown', 300); // A separate mouse gesture must not affect native touch.
    touch(day, 'touchstart', 300);
    expect(touch(day, 'touchmove', 120)).toBe(false);
    await waitFor(() => expect(strip.firstElementChild).toHaveStyle({ transform: 'translateX(-180px)' }));
    expect(onSelect).not.toHaveBeenCalled();
    touch(day, 'touchend', 120);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenLastCalledWith(new Date('2026-10-18T12:00:00'));
    await screen.findByRole('button', { name: 'Sunday, October 18, 2026' });
    await waitFor(() => expect(strip.firstElementChild).toHaveStyle({ transform: 'none' }));
    const friday = screen.getByRole('button', { name: 'Friday, October 23, 2026' });
    touch(friday, 'touchstart', 200); touch(friday, 'touchend', 200); fireEvent.click(friday, { detail: 1 });
    expect(onSelect).toHaveBeenLastCalledWith(new Date('2026-10-23T00:00:00'));
  });
  it('leaves vertical scrolling and screen-edge navigation alone and cancels multi-touch', async () => {
    const { strip, onSelect } = setup();
    touch(strip, 'touchstart', 200);
    expect(touch(strip, 'touchmove', 195, 150)).toBe(true);
    touch(strip, 'touchend', 80, 150);
    touch(strip, 'touchstart', 5); touch(strip, 'touchmove', 180); touch(strip, 'touchend', 180);
    touch(strip, 'touchstart', 300); touch(strip, 'touchmove', 120); touch(strip, 'touchcancel', 120);
    touch(strip, 'touchstart', 300); touch(strip, 'touchmove', 150, 100, { touches: [{ identifier: 1, clientX: 150, clientY: 100 }, { identifier: 2, clientX: 200, clientY: 100 }] }); touch(strip, 'touchend', 150);
    expect(onSelect).not.toHaveBeenCalled();
    await waitFor(() => expect(strip.firstElementChild).toHaveStyle({ transform: 'none' }));
  });
});

it('moves by one day within the same week and resets its drag position', async () => {
  const { strip, onSelect } = setup('2026-10-20T12:00:00');
  touch(strip,'touchstart',300); touch(strip,'touchmove',100);
  await waitFor(() => expect(strip.firstElementChild).toHaveStyle({ transform: 'translateX(-200px)' }));
  touch(strip,'touchend',100);
  expect(onSelect).toHaveBeenLastCalledWith(new Date('2026-10-21T12:00:00'));
  await waitFor(() => expect(strip.firstElementChild).toHaveStyle({ transform: 'none' }));
  touch(strip,'touchstart',100); touch(strip,'touchmove',300); touch(strip,'touchend',300);
  expect(onSelect).toHaveBeenLastCalledWith(new Date('2026-10-20T12:00:00'));
});
it('crosses the month boundary by one day', async () => {
  const { strip, onSelect } = setup('2026-10-31T12:00:00');
  touch(strip,'touchstart',300); touch(strip,'touchmove',100); touch(strip,'touchend',100);
  expect(onSelect).toHaveBeenLastCalledWith(new Date('2026-11-01T12:00:00'));
  await screen.findByRole('button', { name: 'Sunday, November 1, 2026' });
});

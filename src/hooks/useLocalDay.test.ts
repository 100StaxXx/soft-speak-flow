import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useLocalDay } from "./useLocalDay";
describe("daily check-off rollover", () => {
  afterEach(() => vi.useRealTimers());
  it("refreshes mission check-offs at 2 AM in the account timezone", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-10-28T08:59:59Z"));
    const {result}=renderHook(()=>useLocalDay(true,"America/Los_Angeles"));
    expect(result.current).toBe("2026-10-27");
    act(()=>vi.advanceTimersByTime(60_000));
    expect(result.current).toBe("2026-10-28");
  });
  it("applies a loaded timezone on the first render before a query can use the old day",()=>{
    vi.useFakeTimers();vi.setSystemTime(new Date("2026-10-28T08:30:00Z"));
    const observed:string[]=[];
    const {rerender}=renderHook(({zone})=>{const day=useLocalDay(true,zone);observed.push(day);return day;},{initialProps:{zone:"UTC"}});
    observed.length=0;rerender({zone:"America/Los_Angeles"});
    expect(observed[0]).toBe("2026-10-27");
  });
  it("resets at local midnight without requiring another tap", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 9, 18, 23, 59, 59));
    const { result } = renderHook(() => useLocalDay()); expect(result.current).toBe("2026-10-18");
    act(() => vi.advanceTimersByTime(1100)); expect(result.current).toBe("2026-10-19");
  });
  it("refreshes when returning after the phone was asleep", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 9, 18, 12));
    const { result } = renderHook(() => useLocalDay());
    vi.setSystemTime(new Date(2026, 9, 19, 12)); act(() => window.dispatchEvent(new Event("focus")));
    expect(result.current).toBe("2026-10-19");
  });
});

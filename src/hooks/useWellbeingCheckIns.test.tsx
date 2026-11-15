import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { useWellbeingCheckIns } from "./useWellbeingCheckIns";
const mocks = vi.hoisted(() => ({ read: vi.fn(), save: vi.fn(), from: vi.fn(), day: "2026-10-18", user: { id: "user-1" } }));
vi.mock("./useProfile", () => ({ useProfile: () => ({ profile: { timezone: "America/Los_Angeles" }, loading: false }) }));
vi.mock("./useAuth", () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock("./useLocalDay", () => ({ useLocalDay: () => mocks.day }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => {
  mocks.from(table); const chain = { select: () => chain, eq: () => chain, abortSignal: mocks.read, upsert: mocks.save }; return chain;
} } }));
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { ...renderHook(() => useWellbeingCheckIns(), { wrapper }), client };
}
describe("daily care saves", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.day = "2026-10-18"; mocks.user = { id: "user-1" }; mocks.read.mockResolvedValue({ data: [], error: null }); mocks.save.mockResolvedValue({ error: null }); });
  it("loads saved checks, persists undo, and only writes the wellbeing table", async () => {
    mocks.read.mockResolvedValue({ data: [{ category: "mind", completed: true }], error: null });
    const { result } = mount(); await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.checked.mind).toBe(true);
    await act(() => result.current.toggle("mind"));
    expect(result.current.checked.mind).toBe(false);
    expect(mocks.save).toHaveBeenCalledWith({ user_id: "user-1", day: "2026-10-18", category: "mind", completed: false }, { onConflict: "user_id,day,category" });
    expect(mocks.from.mock.calls.every(([table]) => table === "cosmiq_wellbeing_check_ins")).toBe(true);
  });
  it("accepts independent categories but blocks rapid duplicate taps until save finishes", async () => {
    let finish!: (value: { error: null }) => void;
    mocks.save.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const { result } = mount(); await waitFor(() => expect(result.current.loading).toBe(false));
    let first!: Promise<void>;
    await act(async () => { first = result.current.toggle("mind"); void result.current.toggle("mind"); await result.current.toggle("body"); });
    expect(mocks.save).toHaveBeenCalledTimes(2);
    expect(result.current.checked).toMatchObject({ mind: true, body: true });
    await act(async () => { finish({ error: null }); await first; });
    expect(result.current.pending.mind).toBe(false);
  });
  it("rolls back a failed save without erasing another category, then retries", async () => {
    mocks.save.mockResolvedValueOnce({ error: new Error("offline") });
    const { result } = mount(); await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() => result.current.toggle("soul"));
    expect(result.current.checked.soul).toBe(false); expect(result.current.errors.soul).toMatch(/retry/);
    await act(() => result.current.toggle("soul"));
    expect(result.current.checked.soul).toBe(true); expect(result.current.errors.soul).toBeUndefined();
  });
  it("uses separate day and account caches", async () => {
    const { result, rerender } = mount(); await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() => result.current.toggle("body"));
    mocks.day = "2026-10-19"; rerender(); await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.checked.body).toBeUndefined();
    mocks.user = { id: "user-2" }; rerender(); await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.checked).toEqual({});
  });
  it("does not write when saved state cannot be loaded", async () => {
    mocks.read.mockResolvedValue({ error: new Error("offline") });
    const { result } = mount(); await waitFor(() => expect(result.current.loadError).toBe(true));
    await act(() => result.current.toggle("mind")); expect(mocks.save).not.toHaveBeenCalled();
  });
});

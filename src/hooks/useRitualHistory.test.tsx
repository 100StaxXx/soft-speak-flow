import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useRitualHistory } from "./useRitualHistory";
const m = vi.hoisted(() => ({ local: vi.fn(), pending: vi.fn(), remote: vi.fn(), remove: vi.fn(), upsert: vi.fn() }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u" } }) }));
vi.mock("@/utils/offlineStorage", () => ({ getPendingActionCount: m.pending }));
vi.mock("@/utils/plannerLocalStore", () => ({ getLocalHabitCompletions: m.local, removePlannerRecords: m.remove, upsertPlannerRecords: m.upsert }));
vi.mock("@/utils/plannerSync", () => ({ PLANNER_SYNC_EVENT: "test-sync", withPlannerRemoteSyncLock: (_: string, action: () => unknown) => action() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => { const q = { select: () => q, eq: () => q, gte: () => q, in: () => q, order: () => q, range: () => q, abortSignal: m.remote }; return q; } } }));
function mount(ready = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (ready) client.setQueryData(["ritual-history", "u"], { completions: [], ready: true }, { updatedAt: 1 });
  return renderHook(() => useRitualHistory(), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
}
describe("real ritual history", () => {
  beforeEach(() => { vi.clearAllMocks(); m.local.mockResolvedValue([]); m.pending.mockResolvedValue(0); m.remote.mockResolvedValue({ data: [], error: null }); });
  it("distinguishes confirmed empty history from unavailable history", async () => {
    const { result } = mount(); await waitFor(() => expect(result.current.historyReady).toBe(true));
    expect(result.current.completions).toEqual([]);
  });
  it("uses local queued completions without overwriting them from the network", async () => {
    m.pending.mockResolvedValue(1); m.local.mockResolvedValue([{ id: "pending", habit_id: "h", date: "2026-10-18", completed_at: "now" }]);
    const { result } = mount(true); await waitFor(() => expect(result.current.completions).toHaveLength(1));
    expect(result.current.historyReady).toBe(true); expect(m.remote).not.toHaveBeenCalled(); expect(m.remove).not.toHaveBeenCalled();
  });
  it("does not invent missing historical data on a first offline visit", async () => {
    m.pending.mockResolvedValue(1);
    const { result } = mount(); await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.historyReady).toBe(false);
  });
  it("removes remotely undone records only inside the loaded window", async () => {
    const today = new Date().toLocaleDateString("en-CA");
    m.local.mockResolvedValue([{ id: "undone", date: today }, { id: "old", date: "2020-01-01" }, { id: "kept", date: today }]);
    m.remote.mockResolvedValue({ data: [{ id: "kept", date: today }], error: null });
    const { result } = mount(); await waitFor(() => expect(result.current.historyReady).toBe(true));
    expect(m.remove).toHaveBeenCalledWith("habit_completions", ["undone"]);
  });
  it("preserves writes queued while the remote read was in flight", async () => {
    m.pending.mockResolvedValueOnce(0).mockResolvedValue(1); m.local.mockResolvedValue([{ id: "new-local" }]);
    const { result } = mount(true); await waitFor(() => expect(m.pending).toHaveBeenCalledTimes(2));
    expect(m.remove).not.toHaveBeenCalled(); expect(m.upsert).not.toHaveBeenCalled(); expect(result.current.completions).toHaveLength(1);
  });
});

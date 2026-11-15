import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { useAppResumeRefresh } from "./useAppResumeRefresh";

const mocks = vi.hoisted(() => ({ resume: null as null | ((state: { isActive: boolean }) => Promise<void>) }));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => true }, registerPlugin: () => ({}) }));
vi.mock("@capacitor/app", () => ({ App: { addListener: async (_: string, callback: typeof mocks.resume) => {
  mocks.resume = callback; return { remove: async () => {} };
} } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "resume-user" } }) }));
vi.mock("@/utils/plannerSync", () => ({
  warmDailyTasksQueryFromRemote: async () => [], warmEpicsQueryFromRemote: async () => [], dispatchPlannerSyncFinished: () => {},
}));

it("updates the active companion query while the resumed profile fetch is still pending", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  let finishProfile!: (value: { mentor: string }) => void;
  const profile = new Promise<{ mentor: string }>(resolve => { finishProfile = resolve; });
  const companionFetch = vi.fn().mockResolvedValue({ stage: 1 });
  const view = renderHook(() => {
    useQuery({ queryKey: ["profile", "resume-user"], queryFn: () => profile, initialData: { mentor: "sage" } });
    const companion = useQuery({ queryKey: ["companion", "resume-user"], queryFn: companionFetch, initialData: { stage: 0 } });
    useAppResumeRefresh();
    return companion.data;
  }, { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
  let resume: Promise<void> | undefined;
  try {
    expect(companionFetch).not.toHaveBeenCalled();
    await act(async () => { resume = mocks.resume?.({ isActive: true }); });
    await waitFor(() => expect(view.result.current.stage).toBe(1));
    expect(client.getQueryState(["profile", "resume-user"])?.fetchStatus).toBe("fetching");
    expect(companionFetch).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => { finishProfile({ mentor: "sage" }); await resume; });
    view.unmount(); client.clear();
  }
});

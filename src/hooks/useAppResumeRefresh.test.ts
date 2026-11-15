import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const refetchQueriesMock = vi.fn().mockResolvedValue(undefined);
  const invalidateQueriesMock = vi.fn().mockResolvedValue(undefined);
  const addListenerMock = vi.fn();
  const removeListenerMock = vi.fn().mockResolvedValue(undefined);
  const dispatchPlannerSyncFinishedMock = vi.fn();
  const warmDailyTasksQueryFromRemoteMock = vi.fn().mockResolvedValue([]);
  const warmEpicsQueryFromRemoteMock = vi.fn().mockResolvedValue([]);
  const loggerDebugMock = vi.fn();
  const loggerWarnMock = vi.fn();
  const state = {
    native: true,
    appStateHandler: null as null | ((payload: { isActive: boolean }) => Promise<void>),
  };

  return {
    refetchQueriesMock,
    invalidateQueriesMock,
    addListenerMock,
    removeListenerMock,
    dispatchPlannerSyncFinishedMock,
    warmDailyTasksQueryFromRemoteMock,
    warmEpicsQueryFromRemoteMock,
    loggerDebugMock,
    loggerWarnMock,
    state,
  };
});

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    refetchQueries: mocks.refetchQueriesMock,
    invalidateQueries: mocks.invalidateQueriesMock,
  }),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => mocks.state.native,
  },
  registerPlugin: () => ({}),
}));

vi.mock("@capacitor/app", () => ({
  App: {
    addListener: mocks.addListenerMock,
  },
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    debug: mocks.loggerDebugMock,
    warn: mocks.loggerWarnMock,
  },
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "user-1" },
  }),
}));

vi.mock("@/utils/plannerSync", () => ({
  dispatchPlannerSyncFinished: mocks.dispatchPlannerSyncFinishedMock,
  warmDailyTasksQueryFromRemote: (...args: unknown[]) => mocks.warmDailyTasksQueryFromRemoteMock(...args),
  warmEpicsQueryFromRemote: (...args: unknown[]) => mocks.warmEpicsQueryFromRemoteMock(...args),
}));

import { useAppResumeRefresh } from "./useAppResumeRefresh";

describe("useAppResumeRefresh", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.native = true;
    mocks.state.appStateHandler = null;
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });

    mocks.addListenerMock.mockImplementation(
      async (_event: string, callback: (payload: { isActive: boolean }) => Promise<void>) => {
        mocks.state.appStateHandler = callback;
        return { remove: mocks.removeListenerMock };
      },
    );
  });

  it("refreshes mentor and companion queries when the native app resumes", async () => {
    renderHook(() => useAppResumeRefresh());

    expect(mocks.addListenerMock).toHaveBeenCalledWith("appStateChange", expect.any(Function));

    await act(async () => {
      await mocks.state.appStateHandler?.({ isActive: true });
    });

    expect(mocks.refetchQueriesMock).toHaveBeenCalledWith({ queryKey: ["profile"] });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["mentor-page-data"] });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["selected-mentor"] });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["today-pep-talk"] });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["streak-freezes"] });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["companion"] });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["companion-health"] });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["companion-care-signals"] });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["current-evolution-card"] });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["evolution-cards"] });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["wallpapers"] });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["user-ai-context"] });
    expect(mocks.warmEpicsQueryFromRemoteMock).toHaveBeenCalledWith(expect.any(Object), "user-1");
    expect(mocks.warmDailyTasksQueryFromRemoteMock).toHaveBeenCalledWith(expect.any(Object), "user-1", expect.any(String));
    expect(mocks.dispatchPlannerSyncFinishedMock).toHaveBeenCalledTimes(1);
  });

  it("refreshes the companion even while the profile request is stalled", async () => {
    let finishProfile!: () => void;
    mocks.refetchQueriesMock.mockReturnValueOnce(new Promise<void>(resolve => { finishProfile = resolve; }));
    renderHook(() => useAppResumeRefresh());
    let resume: Promise<void> | undefined;
    await act(async () => {
      resume = mocks.state.appStateHandler?.({ isActive: true });
      await Promise.resolve();
    });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["companion"] });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["current-evolution-card"] });
    expect(mocks.invalidateQueriesMock).not.toHaveBeenCalledWith({ queryKey: ["mentor-page-data"] });
    await act(async () => { finishProfile(); await resume; });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["mentor-page-data"] });
  });

  it("still refreshes companion state when the profile request fails", async () => {
    mocks.refetchQueriesMock.mockRejectedValueOnce(new Error("offline profile"));
    renderHook(() => useAppResumeRefresh());
    await act(async () => { await mocks.state.appStateHandler?.({ isActive: true }); });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["companion"] });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["companion-health"] });
    expect(mocks.loggerWarnMock).toHaveBeenCalled();
  });

  it("invalidates daily pep talks when the web tab becomes visible again", async () => {
    mocks.state.native = false;

    renderHook(() => useAppResumeRefresh());

    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });

    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["today-pep-talk"] });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({ queryKey: ["user-ai-context"] });
    expect(mocks.dispatchPlannerSyncFinishedMock).toHaveBeenCalledTimes(1);
  });
});

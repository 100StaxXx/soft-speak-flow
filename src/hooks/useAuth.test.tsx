import { render, waitFor, act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const getSessionMock = vi.fn();
  const onAuthStateChangeMock = vi.fn();
  const signOutMock = vi.fn();
  const unsubscribeMock = vi.fn();
  const profileUpdateEqMock = vi.fn().mockResolvedValue({ error: null });
  const fromMock = vi.fn(() => ({
    update: vi.fn(() => ({
      eq: profileUpdateEqMock,
    })),
  }));
  const clearAuthScopedClientStateMock = vi.fn().mockResolvedValue(undefined);

  return {
    getSessionMock,
    onAuthStateChangeMock,
    signOutMock,
    unsubscribeMock,
    fromMock,
    clearAuthScopedClientStateMock,
    isNative: vi.fn(() => false),
    startAutoRefresh: vi.fn(),
    stopAutoRefresh: vi.fn(),
    appListener: vi.fn(),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: mocks.getSessionMock,
      onAuthStateChange: mocks.onAuthStateChangeMock,
      signOut: mocks.signOutMock,
      startAutoRefresh: mocks.startAutoRefresh,
      stopAutoRefresh: mocks.stopAutoRefresh,
    },
    from: mocks.fromMock,
  },
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: mocks.isNative,
  },
}));

vi.mock("@capacitor/app", () => ({
  App: {
    addListener: mocks.appListener,
  },
}));

vi.mock("@/utils/timezone", () => ({
  getUserTimezone: () => "UTC",
}));

vi.mock("@/services/authScopedClientState", () => ({
  clearAuthScopedClientState: mocks.clearAuthScopedClientStateMock,
}));

import { AuthProvider, useAuth } from "./useAuth";
import { AUTH_SESSION_CHECK_TIMEOUT_MS } from "@/utils/authRecovery";

let authStateChangeCallback: ((event: string, session: Session | null) => void) | null = null;

const createWrapper = (queryClient?: QueryClient) => {
  const client =
    queryClient ??
    new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
};

describe("useAuth provider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isNative.mockReturnValue(false);
    authStateChangeCallback = null;
    mocks.onAuthStateChangeMock.mockImplementation((callback: (event: string, session: Session | null) => void) => {
      authStateChangeCallback = callback;
      return {
      data: { subscription: { unsubscribe: mocks.unsubscribeMock } },
      };
    });
    mocks.signOutMock.mockResolvedValue({ error: null });
  });

  it("settles a stuck bootstrap without clearing the saved account or queuing repeated reads", async () => {
    vi.useFakeTimers();
    mocks.getSessionMock.mockImplementation(() => new Promise(() => {}));
    try {
      const { result, unmount } = renderHook(() => useAuth(), { wrapper: createWrapper() });
      await act(async () => { await vi.advanceTimersByTimeAsync(AUTH_SESSION_CHECK_TIMEOUT_MS); });
      expect(result.current.status).toBe("recovering");
      expect(result.current.recoveryIssue).toBe("connection");
      expect(mocks.getSessionMock).toHaveBeenCalledTimes(1);
      expect(mocks.signOutMock).not.toHaveBeenCalled();
      expect(mocks.clearAuthScopedClientStateMock).not.toHaveBeenCalled();
      unmount();
    } finally { vi.useRealTimers(); }
  });

  it("ignores a stale session read after a newer sign-in", async () => {
    let resolveRead!: (result: unknown) => void;
    mocks.getSessionMock.mockImplementationOnce(() => new Promise((resolve) => { resolveRead = resolve; }));
    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() });
    await act(async () => {
      authStateChangeCallback?.("SIGNED_IN", { user: { id: "fresh-user" } } as Session);
      resolveRead({ data: { session: null }, error: null });
    });
    expect(result.current.user?.id).toBe("fresh-user");
    expect(result.current.status).toBe("authenticated");
  });

  it("keeps a failed cold-start session read recoverable despite an empty SDK notification", async () => {
    vi.useFakeTimers();
    mocks.getSessionMock.mockRejectedValue(new Error("Secure session storage is temporarily unavailable"));
    try {
      const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() });
      await act(async () => {
        authStateChangeCallback?.("INITIAL_SESSION", null);
        await vi.advanceTimersByTimeAsync(3000);
      });
      expect(result.current.status).toBe("recovering");
      expect(result.current.recoveryIssue).toBe("secure_storage");
      expect(mocks.clearAuthScopedClientStateMock).not.toHaveBeenCalled();
    } finally { vi.useRealTimers(); }
  });

  it("does not resurrect a signed-out user from an older session read", async () => {
    let resolveRead!: (result: unknown) => void;
    mocks.getSessionMock.mockImplementationOnce(() => new Promise((resolve) => { resolveRead = resolve; }));
    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() });
    await act(async () => {
      authStateChangeCallback?.("SIGNED_OUT", null);
      resolveRead({ data: { session: { user: { id: "old-user" } } }, error: null });
    });
    expect(result.current.user).toBeNull();
    expect(result.current.status).toBe("unauthenticated");
  });

  it("pauses token refresh in the background and resumes without signing out", async () => {
    mocks.isNative.mockReturnValue(true);
    const session = { user: { id: "native-user" } } as Session;
    mocks.getSessionMock.mockResolvedValue({ data: { session }, error: null });
    const remove = vi.fn().mockResolvedValue(undefined);
    mocks.appListener.mockResolvedValue({ remove });
    const { result, unmount } = renderHook(() => useAuth(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.status).toBe("authenticated"));
    const listener = mocks.appListener.mock.calls[0][1];
    await act(async () => { listener({ isActive: false }); });
    expect(mocks.stopAutoRefresh).toHaveBeenCalledTimes(1);
    expect(result.current.user?.id).toBe("native-user");
    await act(async () => { listener({ isActive: true }); });
    expect(mocks.startAutoRefresh).toHaveBeenCalledTimes(2);
    expect(mocks.signOutMock).not.toHaveBeenCalled();
    unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("creates one auth subscription for multiple consumers", async () => {
    mocks.getSessionMock.mockResolvedValue({ data: { session: null }, error: null });

    const Probe = () => {
      const { status } = useAuth();
      return <div data-testid="status">{status}</div>;
    };

    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <Probe />
          <Probe />
        </AuthProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(mocks.onAuthStateChangeMock).toHaveBeenCalledTimes(1);
    });
  });

  it("keeps authenticated user in recovering state after transient refresh errors", async () => {
    const session = { user: { id: "user-1", email: "test@example.com" } } as Session;
    mocks.getSessionMock.mockResolvedValueOnce({ data: { session }, error: null });

    const { result } = renderHook(() => useAuth(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.status).toBe("authenticated"));

    mocks.getSessionMock.mockResolvedValue({
      data: { session: null },
      error: new Error("network timeout"),
    });

    await act(async () => {
      const refreshPromise = result.current.refreshSession();
      await refreshPromise;
    });

    expect(result.current.status).toBe("recovering");
    expect(result.current.user?.id).toBe("user-1");
    expect(result.current.loading).toBe(false);
  });

  it("retries immediately when connectivity returns during recovery", async () => {
    const session = { user: { id: "user-online", email: "online@example.com" } } as Session;
    mocks.getSessionMock.mockResolvedValueOnce({ data: { session }, error: null });
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });

    const { result } = renderHook(() => useAuth(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.status).toBe("authenticated"));

    mocks.getSessionMock.mockResolvedValue({
      data: { session: null },
      error: new Error("network timeout"),
    });

    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    await waitFor(() => expect(result.current.status).toBe("recovering"), { timeout: 10000 });

    mocks.getSessionMock.mockResolvedValue({
      data: { session },
      error: null,
    });

    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });

    await waitFor(() => expect(result.current.status).toBe("authenticated"));
    expect(result.current.user?.id).toBe("user-online");
  }, 10000);

  it("transitions to unauthenticated when session is confirmed missing", async () => {
    const session = { user: { id: "user-2", email: "test2@example.com" } } as Session;
    mocks.getSessionMock.mockResolvedValueOnce({ data: { session }, error: null });

    const { result } = renderHook(() => useAuth(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.status).toBe("authenticated"));

    mocks.getSessionMock.mockResolvedValue({
      data: { session: null },
      error: null,
    });

    await act(async () => {
      await result.current.refreshSession();
    });

    expect(result.current.status).toBe("unauthenticated");
    expect(result.current.user).toBeNull();
  });

  it("exits recovering state once session absence is confirmed", async () => {
    const session = { user: { id: "user-3", email: "test3@example.com" } } as Session;
    mocks.getSessionMock.mockResolvedValueOnce({ data: { session }, error: null });

    const { result } = renderHook(() => useAuth(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.status).toBe("authenticated"));

    mocks.getSessionMock.mockResolvedValue({
      data: { session: null },
      error: new Error("network timeout"),
    });

    await act(async () => {
      await result.current.refreshSession();
    });

    expect(result.current.status).toBe("recovering");
    expect(result.current.user?.id).toBe("user-3");

    mocks.getSessionMock.mockResolvedValue({
      data: { session: null },
      error: null,
    });

    await act(async () => {
      await result.current.refreshSession();
    });

    expect(result.current.status).toBe("unauthenticated");
    expect(result.current.user).toBeNull();
  }, 10000);

  it("signOut is idempotent and performs cleanup once", async () => {
    mocks.getSessionMock.mockResolvedValue({ data: { session: null }, error: null });

    let resolveSignOut: (() => void) | null = null;
    mocks.signOutMock.mockImplementation(
      () =>
        new Promise<{ error: null }>((resolve) => {
          resolveSignOut = () => resolve({ error: null });
        }),
    );

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    const { result } = renderHook(() => useAuth(), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => expect(result.current.status).toBe("unauthenticated"));

    let firstSignOut: Promise<void>;
    let secondSignOut: Promise<void>;
    await act(async () => {
      firstSignOut = result.current.signOut();
      secondSignOut = result.current.signOut();
    });

    expect(mocks.signOutMock).toHaveBeenCalledTimes(1);
    expect(firstSignOut).toBeDefined();
    expect(secondSignOut).toBeDefined();

    await act(async () => {
      resolveSignOut?.();
      await firstSignOut!;
    });

    expect(mocks.clearAuthScopedClientStateMock).toHaveBeenCalledTimes(1);
  });

  it.each(["returned", "thrown"])("keeps the session after a %s logout failure and allows retry", async (failure) => {
    const session = { user: { id: "user-1", email: "first@example.com" } } as Session;
    mocks.getSessionMock.mockResolvedValue({ data: { session }, error: null });
    const error = new Error("Network unavailable");
    if (failure === "returned") mocks.signOutMock.mockResolvedValueOnce({ error });
    else mocks.signOutMock.mockRejectedValueOnce(error);
    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.status).toBe("authenticated"));

    await act(async () => {
      await expect(result.current.signOut()).rejects.toThrow("Network unavailable");
    });
    expect(result.current.user?.id).toBe("user-1");
    expect(result.current.status).toBe("authenticated");
    expect(mocks.clearAuthScopedClientStateMock).not.toHaveBeenCalled();

    await act(async () => { await result.current.signOut(); });
    expect(result.current.status).toBe("unauthenticated");
    expect(mocks.clearAuthScopedClientStateMock).toHaveBeenCalledTimes(1);
  });

  it("clears auth-scoped state when the authenticated user switches", async () => {
    const initialSession = { user: { id: "user-1", email: "first@example.com" } } as Session;
    const switchedSession = { user: { id: "user-2", email: "second@example.com" } } as Session;

    mocks.getSessionMock.mockResolvedValueOnce({ data: { session: initialSession }, error: null });

    const { result } = renderHook(() => useAuth(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.user?.id).toBe("user-1"));

    await act(async () => {
      authStateChangeCallback?.("SIGNED_IN", switchedSession);
    });

    expect(mocks.clearAuthScopedClientStateMock).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({
        previousUserId: "user-1",
        clearLegacyLocalState: true,
      }),
    );
    expect(result.current.user?.id).toBe("user-2");
  });

  it("refetches profile and companion queries on sign-in events", async () => {
    mocks.getSessionMock.mockResolvedValueOnce({ data: { session: null }, error: null });

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    const refetchQueriesSpy = vi.spyOn(queryClient, "refetchQueries");
    const invalidateQueriesSpy = vi.spyOn(queryClient, "invalidateQueries");

    renderHook(() => useAuth(), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(authStateChangeCallback).toBeTypeOf("function");
    });

    const signedInSession = {
      user: { id: "user-4", email: "fresh@example.com" },
    } as Session;

    await act(async () => {
      authStateChangeCallback?.("SIGNED_IN", signedInSession);
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(refetchQueriesSpy).toHaveBeenCalledWith({ queryKey: ["profile"] });
      expect(refetchQueriesSpy).toHaveBeenCalledWith({ queryKey: ["companion"] });
    });

    expect(invalidateQueriesSpy).toHaveBeenCalledWith({ queryKey: ["mentor-page-data"] });
    expect(invalidateQueriesSpy).toHaveBeenCalledWith({ queryKey: ["mentor-personality"] });
    expect(invalidateQueriesSpy).toHaveBeenCalledWith({ queryKey: ["mentor"] });
    expect(invalidateQueriesSpy).toHaveBeenCalledWith({ queryKey: ["selected-mentor"] });
  });
});

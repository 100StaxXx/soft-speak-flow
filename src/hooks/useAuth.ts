import {
  createElement,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { useQueryClient } from "@tanstack/react-query";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { clearAuthScopedClientState } from "@/services/authScopedClientState";
import { getUserTimezone } from "@/utils/timezone";
import { isNetworkLikeError } from "@/utils/networkErrors";
import { checkSessionWithDeadline, getAuthRecoveryIssue, type AuthRecoveryIssue } from "@/utils/authRecovery";

const SESSION_RETRY_DELAYS_MS = [0, 250, 750, 1500] as const;
const RESUME_REFRESH_COOLDOWN_MS = 4000;

export type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "recovering";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  status: AuthStatus;
  loading: boolean;
  recoveryIssue: AuthRecoveryIssue | null;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const sleep = (durationMs: number) =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, durationMs);
  });

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [recoveryIssue, setRecoveryIssue] = useState<AuthRecoveryIssue | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const statusRef = useRef<AuthStatus>("loading");
  const refreshInFlightRef = useRef<Promise<void> | null>(null);
  const signOutInFlightRef = useRef<Promise<void> | null>(null);
  const lastResumeRefreshRef = useRef(0);
  const activeUserIdRef = useRef<string | null>(null);
  const authRevisionRef = useRef(0);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    activeUserIdRef.current = session?.user?.id ?? null;
  }, [session?.user?.id]);

  const applySessionState = useCallback((nextSession: Session | null, nextStatus?: AuthStatus) => {
    sessionRef.current = nextSession;
    activeUserIdRef.current = nextSession?.user?.id ?? null;
    statusRef.current = nextStatus ?? (nextSession?.user ? "authenticated" : "unauthenticated");
    setSession(nextSession);
    setUser(nextSession?.user ?? null);
    setStatus(nextStatus ?? (nextSession?.user ? "authenticated" : "unauthenticated"));
    if (nextStatus !== "recovering") setRecoveryIssue(null);
  }, []);

  const saveUserTimezone = useCallback(async (userId: string) => {
    try {
      const timezone = getUserTimezone();
      await supabase.from("profiles").update({ timezone }).eq("id", userId);
    } catch (error) {
      console.error("Failed to save timezone:", error);
    }
  }, []);

  const syncAuthenticatedQueries = useCallback(async () => {
    await Promise.all([
      queryClient.refetchQueries({ queryKey: ["profile"] }),
      queryClient.refetchQueries({ queryKey: ["companion"] }),
    ]);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["mentor-page-data"] }),
      queryClient.invalidateQueries({ queryKey: ["mentor-personality"] }),
      queryClient.invalidateQueries({ queryKey: ["mentor"] }),
      queryClient.invalidateQueries({ queryKey: ["selected-mentor"] }),
    ]);
  }, [queryClient]);

  const clearAuthScopedState = useCallback(
    async (previousUserId?: string | null) => {
      await clearAuthScopedClientState(queryClient, {
        previousUserId,
        clearLegacyLocalState: true,
      });
    },
    [queryClient],
  );

  const refreshSession = useCallback(async () => {
    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current;
    }

    const currentSession = sessionRef.current;
    const refreshRevision = authRevisionRef.current;
    setStatus((previousStatus) => {
      if (previousStatus === "loading") return "loading";
      return "recovering";
    });

    const refreshPromise = (async () => {
      let lastError: unknown = null;
      let resolvedSession: Session | null | undefined;
      let sawSuccessfulCheck = false;

      for (let attempt = 0; attempt < SESSION_RETRY_DELAYS_MS.length; attempt += 1) {
        const delay = SESSION_RETRY_DELAYS_MS[attempt];
        if (delay > 0) {
          await sleep(delay);
        }

        if (refreshRevision !== authRevisionRef.current) return;
        const { data: { session: fetchedSession }, error } = await checkSessionWithDeadline(() => supabase.auth.getSession())
          .catch((error: unknown) => ({ data: { session: null }, error }));
        // A newer sign-in, token refresh or explicit sign-out wins over this read.
        if (refreshRevision !== authRevisionRef.current) return;

        if (error) {
          lastError = error;
          // Don't enqueue four more reads behind a non-settling SDK operation.
          if (typeof error === "object" && error !== null && "code" in error && error.code === "AUTH_SESSION_CHECK_TIMEOUT") break;
          continue;
        }

        sawSuccessfulCheck = true;
        resolvedSession = fetchedSession ?? null;

        if (fetchedSession?.user) {
          break;
        }

        if (!currentSession?.user || attempt >= SESSION_RETRY_DELAYS_MS.length - 1) {
          break;
        }
      }

      if (resolvedSession?.user) {
        applySessionState(resolvedSession, "authenticated");
        void saveUserTimezone(resolvedSession.user.id);
        return;
      }

      if (sawSuccessfulCheck) {
        applySessionState(null, "unauthenticated");
        return;
      }

      console.error("Failed to refresh session:", lastError);
      setRecoveryIssue(getAuthRecoveryIssue(lastError));
      if (currentSession?.user) {
        if (isNetworkLikeError(lastError)) {
          applySessionState(currentSession, "recovering");
          return;
        }

        setStatus("recovering");
        return;
      }

      // Failed checks do not prove the saved session is absent.
      applySessionState(null, "recovering");
    })().finally(() => {
      refreshInFlightRef.current = null;
    });

    refreshInFlightRef.current = refreshPromise;
    return refreshPromise;
  }, [applySessionState, saveUserTimezone]);

  const signOut = useCallback(async () => {
    if (signOutInFlightRef.current) {
      return signOutInFlightRef.current;
    }

    const signOutPromise = (async () => {
      authRevisionRef.current += 1;
      // Supabase resolves with { error } for network/server failures and keeps
      // the saved session. Do not pretend logout succeeded or clear the UI
      // while that session can still be restored on the next app launch.
      const { error } = await supabase.auth.signOut();
      if (error) throw error;

      await clearAuthScopedState(sessionRef.current?.user?.id ?? null);
      applySessionState(null, "unauthenticated");
    })().finally(() => {
      signOutInFlightRef.current = null;
    });

    signOutInFlightRef.current = signOutPromise;
    return signOutPromise;
  }, [applySessionState, clearAuthScopedState]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      // The SDK can emit INITIAL_SESSION(null) after a storage/read failure.
      // Let our checked bootstrap distinguish that from confirmed absence.
      if (event === "INITIAL_SESSION" && !nextSession) return;
      authRevisionRef.current += 1;
      const previousUserId = activeUserIdRef.current;
      const nextUserId = nextSession?.user?.id ?? null;
      const userChanged = Boolean(previousUserId && nextUserId && previousUserId !== nextUserId);

      applySessionState(nextSession, nextSession?.user ? "authenticated" : "unauthenticated");
      activeUserIdRef.current = nextUserId;

      if (
        nextSession?.user &&
        (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION")
      ) {
        // Run outside the auth notification lock. Database requests may need a
        // fresh token and must not block the auth callback that is producing it.
        setTimeout(() => {
          if (activeUserIdRef.current === nextSession.user.id) {
            void saveUserTimezone(nextSession.user.id);
          }
        }, 0);
      }

      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        setTimeout(() => {
          void syncAuthenticatedQueries().catch((error) => {
            console.error("Auth sync refresh failed:", error);
          });
        }, 0);
      }

      if (event === "SIGNED_OUT") {
        void clearAuthScopedState(previousUserId);
      } else if (userChanged) {
        void clearAuthScopedState(previousUserId);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [applySessionState, clearAuthScopedState, saveUserTimezone, syncAuthenticatedQueries]);

  const refreshOnResume = useCallback(() => {
    if (statusRef.current === "loading" || statusRef.current === "unauthenticated") return;

    const now = Date.now();
    const elapsed = now - lastResumeRefreshRef.current;
    if (elapsed < RESUME_REFRESH_COOLDOWN_MS) return;

    lastResumeRefreshRef.current = now;
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let isDisposed = false;
    let listenerHandle: { remove: () => Promise<void> } | null = null;

    const setupListener = async () => {
      const handle = await App.addListener("appStateChange", ({ isActive }) => {
        if (!isActive) {
          supabase.auth.stopAutoRefresh();
          return;
        }
        supabase.auth.startAutoRefresh();
        refreshOnResume();
      });

      if (isDisposed) {
        await handle.remove();
        return;
      }

      listenerHandle = handle;
    };

    supabase.auth.startAutoRefresh();
    void setupListener().catch((error) => console.error("Auth resume listener failed:", error));

    return () => {
      isDisposed = true;
      supabase.auth.stopAutoRefresh();
      if (listenerHandle) {
        void listenerHandle.remove();
      }
    };
  }, [refreshOnResume]);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      refreshOnResume();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [refreshOnResume]);

  useEffect(() => {
    const handleOnline = () => {
      if (statusRef.current === "recovering") {
        void refreshSession();
        return;
      }
      refreshOnResume();
    };

    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [refreshOnResume, refreshSession]);

  const loading = status === "loading" || (status === "recovering" && !user);

  const value = useMemo(
    () => ({
      user,
      session,
      status,
      loading,
      recoveryIssue,
      signOut,
      refreshSession,
    }),
    [loading, recoveryIssue, refreshSession, session, signOut, status, user],
  );

  return createElement(AuthContext.Provider, { value }, children);
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

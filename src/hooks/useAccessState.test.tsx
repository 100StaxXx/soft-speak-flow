import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const recoverPurchases = vi.fn();

  return {
    user: { id: "11111111-1111-4111-8111-111111111111" } as { id: string } | null,
    authLoading: false,
    functionsInvoke: vi.fn(),
    recoverPurchases,
    storeKit: {
      isAvailable: true,
      isPro: true,
      activePlan: "yearly" as "monthly" | "yearly" | null,
      currentEntitlement: {
        productId: "cosmiq_premium_yearly",
        expirationDate: "2099-01-01T00:00:00.000Z",
        transactionId: "local-tx",
        appAccountToken: "11111111-1111-4111-8111-111111111111",
      },
      expirationDate: new Date("2099-01-01T00:00:00.000Z"),
      entitlementError: false,
      isLoading: false,
      recoverPurchases,
    },
  };
});

const localStorageState = vi.hoisted(() => ({
  store: new Map<string, string>(),
}));

Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => localStorageState.store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      localStorageState.store.set(key, value);
    },
    removeItem: (key: string) => {
      localStorageState.store.delete(key);
    },
    clear: () => {
      localStorageState.store.clear();
    },
    key: (index: number) => Array.from(localStorageState.store.keys())[index] ?? null,
    get length() {
      return localStorageState.store.size;
    },
  },
});

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: mocks.user,
    loading: mocks.authLoading,
  }),
}));

vi.mock("@/hooks/useStoreKit", () => ({
  useStoreKit: () => mocks.storeKit,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: {
      invoke: (...args: unknown[]) => mocks.functionsInvoke(...args),
    },
  },
}));

import { useAccessState } from "./useAccessState";
import { queryKeys } from "@/lib/queryKeys";

const neutralAccessState = {
  has_access: false,
  access_source: "none",
  trial_ends_at: null,
  subscribed: false,
};

const mockSubscriptionCheck = (data: unknown = neutralAccessState) => {
  mocks.functionsInvoke.mockImplementation((functionName: string) => {
    if (functionName === "check-apple-subscription") {
      return Promise.resolve({
        data,
        error: null,
      });
    }

    if (functionName === "verify-apple-receipt") {
      return Promise.resolve({
        data: { success: true, subscription: { has_access: true } },
        error: null,
      });
    }

    return Promise.resolve({ data: null, error: null });
  });
};

const mockSubscriptionCheckError = (error: unknown) => {
  mocks.functionsInvoke.mockImplementation((functionName: string) => {
    if (functionName === "check-apple-subscription") {
      return Promise.resolve({
        data: null,
        error,
      });
    }

    if (functionName === "verify-apple-receipt") {
      return Promise.resolve({
        data: { success: true, subscription: { has_access: true } },
        error: null,
      });
    }

    return Promise.resolve({ data: null, error: null });
  });
};

const createWrapper = (queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  })) => {

  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  return Wrapper;
};

describe("useAccessState", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorageState.store.clear();
    mocks.recoverPurchases.mockReset();
    mocks.recoverPurchases.mockResolvedValue(null);
    mocks.user = { id: "11111111-1111-4111-8111-111111111111" };
    mocks.authLoading = false;
    mocks.storeKit = {
      ...mocks.storeKit,
      isPro: true,
      activePlan: "yearly",
      currentEntitlement: {
        productId: "cosmiq_premium_yearly",
        expirationDate: "2099-01-01T00:00:00.000Z",
        transactionId: "local-tx",
        appAccountToken: "11111111-1111-4111-8111-111111111111",
      },
      expirationDate: new Date("2099-01-01T00:00:00.000Z"),
      entitlementError: false,
      isLoading: false,
    };
    mockSubscriptionCheck();
  });

  it("uses valid local StoreKit access over a neutral backend no-access response", async () => {
    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: true,
      access_source: "subscription",
      subscribed: true,
      plan: "yearly",
    });
    expect(mocks.functionsInvoke).toHaveBeenCalledWith("check-apple-subscription");
    await waitFor(() => {
      expect(mocks.functionsInvoke).toHaveBeenCalledWith("verify-apple-receipt", {
        body: { transactionId: "local-tx" },
      });
    });
  });

  it("uses valid monthly local StoreKit access over a neutral backend no-access response", async () => {
    mocks.storeKit = {
      ...mocks.storeKit,
      isPro: true,
      activePlan: "monthly",
      currentEntitlement: {
        productId: "cosmiq_premium_monthly",
        expirationDate: "2099-01-01T00:00:00.000Z",
        transactionId: "monthly-local-tx",
        appAccountToken: "11111111-1111-4111-8111-111111111111",
      },
      expirationDate: new Date("2099-01-01T00:00:00.000Z"),
      entitlementError: false,
      isLoading: false,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: true,
      access_source: "subscription",
      subscribed: true,
      plan: "monthly",
    });
    await waitFor(() => {
      expect(mocks.functionsInvoke).toHaveBeenCalledWith("verify-apple-receipt", {
        body: { transactionId: "monthly-local-tx" },
      });
    });
  });

  it("trusts a live RevenueCat TestFlight entitlement even when Apple returns no app-account token", async () => {
    mocks.storeKit = {
      ...mocks.storeKit,
      isPro: true,
      activePlan: "yearly",
      currentEntitlement: {
        productId: "cosmiq_premium_yearly",
        expirationDate: "2099-01-01T00:00:00.000Z",
        transactionId: "tokenless-testflight-tx",
        revenueCatOriginalAppUserId: "11111111-1111-4111-8111-111111111111",
      } as unknown as typeof mocks.storeKit.currentEntitlement,
      expirationDate: new Date("2099-01-01T00:00:00.000Z"),
      entitlementError: false,
      isLoading: false,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: true,
      access_source: "subscription",
      subscribed: true,
      plan: "yearly",
    });
    await waitFor(() => {
      expect(mocks.functionsInvoke).toHaveBeenCalledWith("verify-apple-receipt", {
        body: { transactionId: "tokenless-testflight-tx" },
      });
    });
  });

  it("does not attempt native purchase recovery while reading access state", async () => {
    mocks.recoverPurchases.mockReturnValue(new Promise<null>(() => {}));
    mocks.storeKit = {
      ...mocks.storeKit,
      isAvailable: true,
      isPro: false,
      activePlan: null,
      currentEntitlement: null,
      expirationDate: null,
      entitlementError: false,
      isLoading: false,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(mocks.recoverPurchases).not.toHaveBeenCalled();
    expect(result.current.accessState).toMatchObject({
      has_access: false,
      access_source: "none",
      subscribed: false,
    });
  });

  it("does not block on native purchase recovery for inactive manual no-access", async () => {
    mockSubscriptionCheck({
      has_access: false,
      access_source: "manual",
      trial_ends_at: null,
      subscribed: false,
      status: "inactive",
    });
    mocks.storeKit = {
      ...mocks.storeKit,
      isAvailable: true,
      isPro: false,
      activePlan: null,
      currentEntitlement: null,
      expirationDate: null,
      entitlementError: false,
      isLoading: false,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(mocks.recoverPurchases).not.toHaveBeenCalled();
    expect(result.current.accessState).toMatchObject({
      has_access: false,
      access_source: "manual",
      subscribed: false,
      status: "inactive",
    });
  });

  it("does not grant local StoreKit access when no active entitlement exists", async () => {
    mocks.storeKit = {
      ...mocks.storeKit,
      isPro: false,
      activePlan: null,
      currentEntitlement: null,
      expirationDate: null,
      entitlementError: false,
      isLoading: false,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: false,
      access_source: "none",
      subscribed: false,
    });
  });

  it("falls back to local StoreKit access when the backend check is unreachable", async () => {
    mockSubscriptionCheckError(new Error("Failed to send a request to the Edge Function"));

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: true,
      access_source: "subscription",
      subscribed: true,
      plan: "yearly",
    });
  });

  it("keeps sandbox restore access when the StoreKit entitlement has no app-account token", async () => {
    mockSubscriptionCheckError(new Error("Failed to send a request to the Edge Function"));
    mocks.storeKit = {
      ...mocks.storeKit,
      isPro: false,
      activePlan: null,
      currentEntitlement: {
        productId: "cosmiq_premium_monthly",
        expirationDate: "2099-01-01T00:00:00.000Z",
        transactionId: "tokenless-sandbox-tx",
        isSandbox: true,
      } as unknown as typeof mocks.storeKit.currentEntitlement,
      expirationDate: null,
      entitlementError: false,
      isLoading: false,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: true,
      access_source: "subscription",
      subscribed: true,
      plan: "monthly",
    });
  });

  it("does not grant local fallback for a transaction rejected by backend binding", async () => {
    globalThis.localStorage.setItem(
      "cosmiq.rejectedLocalSubscriptionTransactions.v1.11111111-1111-4111-8111-111111111111",
      JSON.stringify({
        transactionKeys: ["conflict-original-tx", "conflict-current-tx"],
        updatedAt: "2026-05-17T19:12:00.000Z",
      }),
    );
    mockSubscriptionCheckError(new Error("Failed to send a request to the Edge Function"));
    mocks.storeKit = {
      ...mocks.storeKit,
      isPro: true,
      activePlan: "yearly",
      currentEntitlement: {
        productId: "cosmiq_premium_yearly",
        expirationDate: "2099-01-01T00:00:00.000Z",
        transactionId: "conflict-current-tx",
        originalTransactionId: "conflict-original-tx",
        appAccountToken: "11111111-1111-4111-8111-111111111111",
      } as unknown as typeof mocks.storeKit.currentEntitlement,
      expirationDate: new Date("2099-01-01T00:00:00.000Z"),
      entitlementError: false,
      isLoading: false,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: false,
      access_source: "none",
      subscribed: false,
    });
  });

  it("does not grant local access for unknown StoreKit subscription products", async () => {
    mocks.storeKit = {
      ...mocks.storeKit,
      isPro: false,
      activePlan: null,
      currentEntitlement: {
        productId: "com.example.monthly.tip",
        expirationDate: "2099-01-01T00:00:00.000Z",
        transactionId: "unknown-product-tx",
      } as unknown as typeof mocks.storeKit.currentEntitlement,
      expirationDate: null,
      entitlementError: false,
      isLoading: false,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: false,
      access_source: "none",
      subscribed: false,
    });
  });

  it("uses remembered local subscription access when the backend is unreachable and StoreKit has not returned yet", async () => {
    mockSubscriptionCheckError(new Error("Failed to send a request to the Edge Function"));
    globalThis.localStorage.setItem(
      "cosmiq.localSubscriptionAccess.v1.11111111-1111-4111-8111-111111111111",
      JSON.stringify({
        has_access: true,
        access_source: "subscription",
        trial_ends_at: null,
        subscribed: true,
        status: "active",
        plan: "yearly",
        subscription_end: "2099-01-01T00:00:00.000Z",
      }),
    );
    mocks.storeKit = {
      ...mocks.storeKit,
      isPro: false,
      activePlan: null,
      currentEntitlement: null,
      expirationDate: null,
      entitlementError: false,
      isLoading: true,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: true,
      access_source: "subscription",
      subscribed: true,
      plan: "yearly",
    });
  });

  it("uses remembered local subscription access when the backend is unreachable and StoreKit entitlement refresh fails", async () => {
    mockSubscriptionCheckError(new Error("Failed to send a request to the Edge Function"));
    globalThis.localStorage.setItem(
      "cosmiq.localSubscriptionAccess.v1.11111111-1111-4111-8111-111111111111",
      JSON.stringify({
        has_access: true,
        access_source: "subscription",
        trial_ends_at: null,
        subscribed: true,
        status: "active",
        plan: "yearly",
        subscription_end: "2099-01-01T00:00:00.000Z",
      }),
    );
    mocks.storeKit = {
      ...mocks.storeKit,
      isPro: false,
      activePlan: null,
      currentEntitlement: null,
      expirationDate: null,
      entitlementError: true,
      isLoading: false,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: true,
      access_source: "subscription",
      subscribed: true,
      plan: "yearly",
    });
  });

  it("does not let remembered local access override a completed StoreKit check with no entitlement", async () => {
    globalThis.localStorage.setItem(
      "cosmiq.localSubscriptionAccess.v1.11111111-1111-4111-8111-111111111111",
      JSON.stringify({
        has_access: true,
        access_source: "subscription",
        trial_ends_at: null,
        subscribed: true,
        status: "active",
        plan: "yearly",
        subscription_end: "2099-01-01T00:00:00.000Z",
      }),
    );
    mocks.storeKit = {
      ...mocks.storeKit,
      isPro: false,
      activePlan: null,
      currentEntitlement: null,
      expirationDate: null,
      entitlementError: false,
      isLoading: false,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: false,
      access_source: "none",
      subscribed: false,
    });
  });

  it("uses fresh post-purchase local access over a neutral backend response after StoreKit finishes with no entitlement", async () => {
    globalThis.localStorage.setItem(
      "cosmiq.localSubscriptionAccess.v1.11111111-1111-4111-8111-111111111111",
      JSON.stringify({
        version: 2,
        storedAt: new Date().toISOString(),
        transactionKeys: ["fresh-original-tx", "fresh-current-tx"],
        accessState: {
          has_access: true,
          access_source: "subscription",
          trial_ends_at: null,
          subscribed: true,
          status: "active",
          plan: "yearly",
          subscription_end: "2099-01-01T00:00:00.000Z",
        },
      }),
    );
    mocks.storeKit = {
      ...mocks.storeKit,
      isPro: false,
      activePlan: null,
      currentEntitlement: null,
      expirationDate: null,
      entitlementError: false,
      isLoading: false,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: true,
      access_source: "subscription",
      subscribed: true,
      plan: "yearly",
    });
  });

  it("does not use stale post-purchase local access after StoreKit finishes with no entitlement", async () => {
    globalThis.localStorage.setItem(
      "cosmiq.localSubscriptionAccess.v1.11111111-1111-4111-8111-111111111111",
      JSON.stringify({
        version: 2,
        storedAt: "2000-01-01T00:00:00.000Z",
        transactionKeys: ["stale-original-tx", "stale-current-tx"],
        accessState: {
          has_access: true,
          access_source: "subscription",
          trial_ends_at: null,
          subscribed: true,
          status: "active",
          plan: "yearly",
          subscription_end: "2099-01-01T00:00:00.000Z",
        },
      }),
    );
    mocks.storeKit = {
      ...mocks.storeKit,
      isPro: false,
      activePlan: null,
      currentEntitlement: null,
      expirationDate: null,
      entitlementError: false,
      isLoading: false,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: false,
      access_source: "none",
      subscribed: false,
    });
  });

  it("does not let remembered local access override an explicit backend subscription revocation", async () => {
    globalThis.localStorage.setItem(
      "cosmiq.localSubscriptionAccess.v1.11111111-1111-4111-8111-111111111111",
      JSON.stringify({
        has_access: true,
        access_source: "subscription",
        trial_ends_at: null,
        subscribed: true,
        status: "active",
        plan: "yearly",
        subscription_end: "2099-01-01T00:00:00.000Z",
      }),
    );
    mockSubscriptionCheck({
      has_access: false,
      access_source: "subscription",
      trial_ends_at: null,
      subscribed: false,
      status: "cancelled",
      plan: "yearly",
      subscription_end: "2026-05-11T00:00:00.000Z",
    });
    mocks.storeKit = {
      ...mocks.storeKit,
      isPro: false,
      activePlan: null,
      currentEntitlement: null,
      expirationDate: null,
      entitlementError: true,
      isLoading: false,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: false,
      access_source: "subscription",
      subscribed: false,
      status: "cancelled",
    });
  });

  it("uses live StoreKit access over a stale expired backend subscription while recovery verifies", async () => {
    mockSubscriptionCheck({
      has_access: false,
      access_source: "subscription",
      trial_ends_at: null,
      subscribed: false,
      status: "expired",
      plan: "yearly",
      subscription_end: "2026-05-11T00:00:00.000Z",
    });

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: true,
      access_source: "subscription",
      subscribed: true,
      status: "active",
      plan: "yearly",
    });
    await waitFor(() => {
      expect(mocks.functionsInvoke).toHaveBeenCalledWith("verify-apple-receipt", {
        body: { transactionId: "local-tx" },
      });
    });
  });

  it("rejects live StoreKit grace over inactive backend access when recovery finds an account binding conflict", async () => {
    mocks.functionsInvoke.mockImplementation((functionName: string) => {
      if (functionName === "check-apple-subscription") {
        return Promise.resolve({
          data: {
            has_access: false,
            access_source: "subscription",
            trial_ends_at: null,
            subscribed: false,
            status: "cancelled",
            plan: "yearly",
            subscription_end: "2026-05-11T00:00:00.000Z",
          },
          error: null,
        });
      }

      if (functionName === "verify-apple-receipt") {
        return Promise.resolve({
          data: null,
          error: {
            message: "Edge Function returned a non-2xx status code",
            status: 403,
            context: new Response(JSON.stringify({
              error: "This purchase is already linked to another account.",
              code: "APPLE_BINDING_CONFLICT",
            }), { status: 403 }),
          },
        });
      }

      return Promise.resolve({ data: null, error: null });
    });

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(globalThis.localStorage.getItem(
        "cosmiq.rejectedLocalSubscriptionTransactions.v1.11111111-1111-4111-8111-111111111111",
      )).toContain("local-tx");
    });
    expect(result.current.accessState).toMatchObject({
      has_access: false,
      access_source: "subscription",
      subscribed: false,
      status: "cancelled",
    });
  });

  it("rejects TestFlight access when the backend reports another account owns the purchase", async () => {
    mocks.functionsInvoke.mockImplementation((functionName: string) => {
      if (functionName === "check-apple-subscription") {
        return Promise.resolve({
          data: {
            has_access: false,
            access_source: "subscription",
            trial_ends_at: null,
            subscribed: false,
            status: "cancelled",
            plan: "yearly",
            subscription_end: "2026-05-11T00:00:00.000Z",
          },
          error: null,
        });
      }

      if (functionName === "verify-apple-receipt") {
        return Promise.resolve({
          data: null,
          error: {
            message: "Edge Function returned a non-2xx status code",
            status: 403,
            context: new Response(JSON.stringify({
              error: "This purchase is already linked to another account.",
              code: "APPLE_BINDING_CONFLICT",
            }), { status: 403 }),
          },
        });
      }

      return Promise.resolve({ data: null, error: null });
    });
    mocks.storeKit = {
      ...mocks.storeKit,
      currentEntitlement: {
        productId: "cosmiq_premium_yearly",
        expirationDate: "2099-01-01T00:00:00.000Z",
        transactionId: "sandbox-local-tx",
        originalTransactionId: "sandbox-local-orig",
        isSandbox: true,
      } as unknown as typeof mocks.storeKit.currentEntitlement,
      expirationDate: new Date("2099-01-01T00:00:00.000Z"),
      entitlementError: false,
      isLoading: false,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(mocks.functionsInvoke).toHaveBeenCalledWith("verify-apple-receipt", {
        body: { transactionId: "sandbox-local-tx" },
      });
    });
    await waitFor(() => {
      expect(result.current.accessState.has_access).toBe(false);
      expect(globalThis.localStorage.getItem(
        "cosmiq.rejectedLocalSubscriptionTransactions.v1.11111111-1111-4111-8111-111111111111",
      )).toContain("sandbox-local-tx");
    });
  });

  it("does not let remembered local access override a StoreKit entitlement for a different user", async () => {
    globalThis.localStorage.setItem(
      "cosmiq.localSubscriptionAccess.v1.11111111-1111-4111-8111-111111111111",
      JSON.stringify({
        has_access: true,
        access_source: "subscription",
        trial_ends_at: null,
        subscribed: true,
        status: "active",
        plan: "yearly",
        subscription_end: "2099-01-01T00:00:00.000Z",
      }),
    );
    mockSubscriptionCheckError(new Error("Failed to send a request to the Edge Function"));
    mocks.storeKit = {
      ...mocks.storeKit,
      isPro: false,
      activePlan: null,
      currentEntitlement: {
        productId: "cosmiq_premium_yearly",
        expirationDate: "2099-01-01T00:00:00.000Z",
        transactionId: "other-user-tx",
        appAccountToken: "22222222-2222-4222-8222-222222222222",
      },
      expirationDate: null,
      entitlementError: false,
      isLoading: false,
    };

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.accessState).toMatchObject({
      has_access: false,
      access_source: "none",
      subscribed: false,
    });
  });

  it("restarts verification retries when StoreKit refreshes the same transaction object", async () => {
    vi.useFakeTimers();
    try {
      mocks.functionsInvoke.mockImplementation((name: string) => Promise.resolve(name === "check-apple-subscription"
        ? { data: neutralAccessState, error: null }
        : { data: null, error: { status: 503, message: "Verification unavailable" } }));
      const { rerender, unmount } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      const countVerifications = () => mocks.functionsInvoke.mock.calls.filter(([name]) => name === "verify-apple-receipt").length;
      expect(countVerifications()).toBe(1);
      mocks.storeKit = { ...mocks.storeKit, currentEntitlement: { ...mocks.storeKit.currentEntitlement } };
      rerender();
      await act(async () => { await vi.advanceTimersByTimeAsync(5_100); });
      expect(countVerifications()).toBeGreaterThan(1);
      unmount();
    } finally { vi.useRealTimers(); }
  });

  it("allows an explicit retry after the recovery schedule has been exhausted", async () => {
    vi.useFakeTimers();
    try {
      mocks.functionsInvoke.mockImplementation((name: string) => Promise.resolve(name === "check-apple-subscription"
        ? { data: neutralAccessState, error: null }
        : { data: null, error: { status: 503, message: "Verification unavailable" } }));
      const { result, unmount } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
      await act(async () => { await vi.advanceTimersByTimeAsync(121_000); });
      const countVerifications = () => mocks.functionsInvoke.mock.calls.filter(([name]) => name === "verify-apple-receipt").length;
      const attemptsBeforeRetry = countVerifications();
      expect(attemptsBeforeRetry).toBe(4);
      await act(async () => { await result.current.refetch(); });
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(countVerifications()).toBeGreaterThan(attemptsBeforeRetry);
      unmount();
    } finally { vi.useRealTimers(); }
  });

  it.each([
    { label: "a stale expired period", backendStatus: "expired", backendEnd: "2020-01-01T00:00:00Z", ageMs: 0, shouldGrant: true },
    { label: "a cancelled period that already ended", backendStatus: "cancelled", backendEnd: "2020-01-01T00:00:00Z", ageMs: 0, shouldGrant: false },
    { label: "an explicit revocation", backendStatus: "revoked", backendEnd: "2020-01-01T00:00:00Z", ageMs: 0, shouldGrant: false },
    { label: "an inactive period without a trustworthy end date", backendStatus: "expired", backendEnd: undefined, ageMs: 0, shouldGrant: false },
    { label: "an old activation cache", backendStatus: "expired", backendEnd: "2020-01-01T00:00:00Z", ageMs: 16 * 60_000, shouldGrant: false },
  ])("bounds fresh purchase access over $label", async ({ backendStatus, backendEnd, ageMs, shouldGrant }) => {
    const key = "cosmiq.localSubscriptionAccess.v1.11111111-1111-4111-8111-111111111111";
    globalThis.localStorage.setItem(key, JSON.stringify({
      version: 2,
      storedAt: new Date(Date.now() - ageMs).toISOString(),
      transactionKeys: ["newly-purchased-transaction"],
      accessState: {
        has_access: true, access_source: "subscription", trial_ends_at: null, subscribed: true,
        verification_pending: true, status: "active", plan: "yearly", subscription_end: "2099-01-01T00:00:00Z",
      },
    }));
    mockSubscriptionCheck({
      has_access: false, access_source: "subscription", trial_ends_at: null, subscribed: false,
      status: backendStatus, plan: "yearly", subscription_end: backendEnd,
    });
    mocks.storeKit = { ...mocks.storeKit, isPro: false, activePlan: null, currentEntitlement: null, expirationDate: null, isLoading: false };
    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.accessState.has_access).toBe(shouldGrant);
    expect(Boolean(globalThis.localStorage.getItem(key))).toBe(shouldGrant);
  });

  it("expires the fresh-purchase bridge at its original deadline without needing another render", async () => {
    vi.useFakeTimers();
    try {
      const key = "cosmiq.localSubscriptionAccess.v1.11111111-1111-4111-8111-111111111111";
      globalThis.localStorage.setItem(key, JSON.stringify({
        version: 2, storedAt: new Date().toISOString(), transactionKeys: ["newly-purchased-transaction"],
        accessState: {
          has_access: true, access_source: "subscription", trial_ends_at: null, subscribed: true,
          verification_pending: true, status: "active", plan: "yearly", subscription_end: "2099-01-01T00:00:00Z",
        },
      }));
      mockSubscriptionCheck({
        has_access: false, access_source: "subscription", trial_ends_at: null, subscribed: false,
        status: "expired", plan: "yearly", subscription_end: "2020-01-01T00:00:00Z",
      });
      mocks.storeKit = { ...mocks.storeKit, isPro: false, activePlan: null, currentEntitlement: null, expirationDate: null, isLoading: false };
      const { result, unmount } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(result.current.accessState.has_access).toBe(true);
      await act(async () => { await vi.advanceTimersByTimeAsync(15 * 60_000); });
      expect(result.current.accessState.has_access).toBe(false);
      expect(globalThis.localStorage.getItem(key)).toBeNull();
      unmount();
    } finally { vi.useRealTimers(); }
  });

  it("rechecks an unchanged local entitlement at expiration instead of retaining its memoized grant", async () => {
    vi.useFakeTimers();
    try {
      const expirationDate = new Date(Date.now() + 60_000).toISOString();
      mocks.storeKit = { ...mocks.storeKit, currentEntitlement: { ...mocks.storeKit.currentEntitlement, expirationDate } };
      mockSubscriptionCheck();
      const { result, unmount } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(result.current.accessState.has_access).toBe(true);
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
      expect(result.current.accessState.has_access).toBe(false);
      unmount();
    } finally { vi.useRealTimers(); }
  });

  it("does not keep an expired local snapshot in the backend query cache during an outage", async () => {
    vi.useFakeTimers();
    try {
      const expirationDate = new Date(Date.now() + 60_000).toISOString();
      mocks.storeKit = { ...mocks.storeKit, entitlementError: true, currentEntitlement: { ...mocks.storeKit.currentEntitlement, expirationDate } };
      mockSubscriptionCheckError(new Error("Network unavailable"));
      const { result, unmount } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(result.current.accessState.has_access).toBe(true);
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
      expect(result.current.accessState.has_access).toBe(false);
      expect(result.current.error).toBeTruthy();
      unmount();
    } finally { vi.useRealTimers(); }
  });

  it("uses a renewed StoreKit period while an active backend snapshot still points to the expired period", async () => {
    mockSubscriptionCheck({
      has_access: true, access_source: "subscription", subscribed: true, trial_ends_at: null,
      status: "active", plan: "yearly", subscription_end: "2020-01-01T00:00:00Z",
    });
    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.accessState.subscription_end).toBe("2099-01-01T00:00:00.000Z");
    await waitFor(() => expect(mocks.functionsInvoke).toHaveBeenCalledWith("verify-apple-receipt", {
      body: { transactionId: "local-tx" },
    }));
  });

  it("refreshes a backend-only entitlement at its period boundary rather than waiting five minutes", async () => {
    vi.useFakeTimers();
    try {
      const expirationDate = new Date(Date.now() + 60_000).toISOString();
      mockSubscriptionCheck({
        has_access: true, access_source: "subscription", subscribed: true, trial_ends_at: null,
        status: "active", plan: "yearly", subscription_end: expirationDate,
      });
      mocks.storeKit = { ...mocks.storeKit, isPro: false, activePlan: null, currentEntitlement: null, expirationDate: null };
      const { result, unmount } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(result.current.accessState.has_access).toBe(true);
      mockSubscriptionCheck({
        has_access: false, access_source: "subscription", subscribed: false, trial_ends_at: null,
        status: "expired", plan: "yearly", subscription_end: expirationDate,
      });
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
      expect(result.current.accessState.has_access).toBe(false);
      expect(mocks.functionsInvoke.mock.calls.filter(([name]) => name === "check-apple-subscription").length).toBe(2);
      unmount();
    } finally { vi.useRealTimers(); }
  });

  it("expires a signup trial at its exact deadline without a StoreKit transaction", async () => {
    vi.useFakeTimers();
    try {
      const expirationDate = new Date(Date.now() + 60_000).toISOString();
      mockSubscriptionCheck({
        has_access: true, access_source: "trial", subscribed: false, trial_ends_at: expirationDate,
        status: "active", plan: "yearly", subscription_end: expirationDate,
      });
      mocks.storeKit = { ...mocks.storeKit, isPro: false, activePlan: null, currentEntitlement: null, expirationDate: null };
      const { result, unmount } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(result.current.accessState.has_access).toBe(true);
      mockSubscriptionCheck({
        has_access: false, access_source: "trial", subscribed: false, trial_ends_at: expirationDate,
        status: "expired", plan: "yearly", subscription_end: expirationDate,
      });
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
      expect(result.current.accessState.has_access).toBe(false);
      expect(mocks.functionsInvoke.mock.calls.filter(([name]) => name === "check-apple-subscription").length).toBe(2);
      unmount();
    } finally { vi.useRealTimers(); }
  });

  it("does not carry an account binding rejection into the rightful owner's session", async () => {
    mocks.functionsInvoke.mockImplementation((name: string) => Promise.resolve(name === "check-apple-subscription"
      ? { data: neutralAccessState, error: null }
      : { data: null, error: { status: 403, code: "APPLE_BINDING_CONFLICT", message: "Different owner" } }));
    const { result, rerender } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
    await waitFor(() => expect(globalThis.localStorage.getItem(
      "cosmiq.rejectedLocalSubscriptionTransactions.v1.11111111-1111-4111-8111-111111111111",
    )).toContain("local-tx"));
    expect(result.current.accessState.has_access).toBe(false);
    const rightfulOwner = "22222222-2222-4222-8222-222222222222";
    mocks.user = { id: rightfulOwner };
    mocks.storeKit = { ...mocks.storeKit, currentEntitlement: { ...mocks.storeKit.currentEntitlement, appAccountToken: rightfulOwner } };
    mockSubscriptionCheck();
    rerender();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.accessState.has_access).toBe(true);
  });

  it("waits for the boundary refresh before denying a previously active backend period", async () => {
    vi.useFakeTimers();
    try {
      const expirationDate = new Date(Date.now() + 60_000).toISOString();
      const active = { ...neutralAccessState, has_access: true, subscribed: true,
        access_source: "subscription", status: "active", plan: "yearly", subscription_end: expirationDate };
      let finishRenewal!: (value: unknown) => void;
      mocks.functionsInvoke.mockImplementationOnce(() => Promise.resolve({ data: active, error: null }))
        .mockImplementationOnce(() => new Promise((resolve) => { finishRenewal = resolve; }));
      mocks.storeKit = { ...mocks.storeKit, isPro: false, activePlan: null, currentEntitlement: null, expirationDate: null };
      const { result, unmount } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(result.current.accessState.has_access).toBe(true);
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
      expect(result.current.accessState.has_access).toBe(false);
      expect(result.current.isLoading).toBe(true);
      await act(async () => {
        finishRenewal({ data: { ...active, subscription_end: "2099-01-01T00:00:00Z" }, error: null });
        await vi.advanceTimersByTimeAsync(100);
      });
      expect(result.current.isLoading).toBe(false);
      expect(result.current.accessState.has_access).toBe(true);
      unmount();
    } finally { vi.useRealTimers(); }
  });

  it("does not reuse fresh activation when the current StoreKit purchase belongs to another user", async () => {
    const key = "cosmiq.localSubscriptionAccess.v1.11111111-1111-4111-8111-111111111111";
    globalThis.localStorage.setItem(key, JSON.stringify({
      version: 2, storedAt: new Date().toISOString(), transactionKeys: ["newly-purchased-transaction"],
      accessState: {
        has_access: true, access_source: "subscription", trial_ends_at: null, subscribed: true,
        verification_pending: true, status: "active", plan: "yearly", subscription_end: "2099-01-01T00:00:00Z",
      },
    }));
    mockSubscriptionCheck({
      has_access: false, access_source: "subscription", trial_ends_at: null, subscribed: false,
      status: "expired", plan: "yearly", subscription_end: "2020-01-01T00:00:00Z",
    });
    mocks.storeKit = { ...mocks.storeKit, currentEntitlement: {
      ...mocks.storeKit.currentEntitlement, appAccountToken: "22222222-2222-4222-8222-222222222222",
    } };
    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.accessState.has_access).toBe(false);
  });

  it("rejects grace access when quiet backend recovery finds an account binding conflict", async () => {
    mocks.functionsInvoke.mockImplementation((functionName: string) => {
      if (functionName === "check-apple-subscription") {
        return Promise.resolve({
          data: neutralAccessState,
          error: null,
        });
      }

      if (functionName === "verify-apple-receipt") {
        return Promise.resolve({
          data: null,
          error: {
            message: "Edge Function returned a non-2xx status code",
            status: 403,
            context: new Response(JSON.stringify({
              error: "This purchase is already linked to another account.",
              code: "APPLE_BINDING_CONFLICT",
            }), { status: 403 }),
          },
        });
      }

      return Promise.resolve({ data: null, error: null });
    });

    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(globalThis.localStorage.getItem(
        "cosmiq.rejectedLocalSubscriptionTransactions.v1.11111111-1111-4111-8111-111111111111",
      )).toContain("local-tx");
    });
    expect(result.current.accessState).toMatchObject({
      has_access: false,
      access_source: "none",
      subscribed: false,
    });
  });

  it.each([false, true])("does not extend a pending cached activation past 15 minutes (StoreKit outage=%s)", async (entitlementError) => {
    vi.useFakeTimers();
    try {
      const key = `cosmiq.localSubscriptionAccess.v1.${mocks.user!.id}`;
      globalThis.localStorage.setItem(key, JSON.stringify({
        version: 2, storedAt: new Date().toISOString(), transactionKeys: ["pending-purchase"],
        accessState: {
          has_access: true, access_source: "subscription", trial_ends_at: null, subscribed: true,
          verification_pending: true, status: "active", plan: "yearly", subscription_end: "2099-01-01T00:00:00Z",
        },
      }));
      mocks.storeKit = { ...mocks.storeKit, isPro: false, activePlan: null, currentEntitlement: null,
        expirationDate: null, isLoading: false, entitlementError };
      mockSubscriptionCheckError(new Error("Network unavailable"));
      const { result, unmount } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(result.current.accessState.has_access).toBe(true);
      await act(async () => { await vi.advanceTimersByTimeAsync(15 * 60_000); });
      expect(result.current.accessState.has_access).toBe(false);
      expect(result.current.error).toBeTruthy();
      unmount();
    } finally { vi.useRealTimers(); }
  });

  it.each(["cancelled", "revoked", "refunded"])("does not override an explicit inactive %s response with a stale active StoreKit transaction", async (status) => {
    mockSubscriptionCheck({ ...neutralAccessState, access_source: "subscription", status,
      plan: "yearly", subscription_end: "2020-01-01T00:00:00Z" });
    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.accessState.has_access).toBe(false);
    await waitFor(() => expect(mocks.functionsInvoke).toHaveBeenCalledWith("verify-apple-receipt", {
      body: { transactionId: "local-tx" },
    }));
    mockSubscriptionCheckError(new Error("Network unavailable"));
    await act(async () => { await result.current.refetch(); });
    expect(result.current.accessState.has_access).toBe(false);
  });

  it("keeps a cancelled auto-renewal active through its paid period", async () => {
    mockSubscriptionCheck({ ...neutralAccessState, has_access: true, subscribed: true,
      access_source: "subscription", status: "cancelled", plan: "yearly", subscription_end: "2099-01-01T00:00:00Z" });
    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.accessState.has_access).toBe(true);
  });

  it("discards an old account check even after switching A to B and back to A", async () => {
    const originalUser = mocks.user!;
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let resolveOriginal!: (value: unknown) => void;
    mocks.functionsInvoke.mockImplementationOnce(() => new Promise((resolve) => { resolveOriginal = resolve; }))
      .mockImplementation(() => Promise.resolve({ data: neutralAccessState, error: null }));
    mocks.storeKit = { ...mocks.storeKit, isPro: false, activePlan: null, currentEntitlement: null, expirationDate: null };
    const { result, rerender } = renderHook(() => useAccessState(), { wrapper: createWrapper(queryClient) });
    await waitFor(() => expect(mocks.functionsInvoke).toHaveBeenCalledTimes(1));
    mocks.user = { id: "22222222-2222-4222-8222-222222222222" };
    rerender();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    mocks.user = originalUser;
    rerender();
    await act(async () => resolveOriginal({ data: { ...neutralAccessState, has_access: true, subscribed: true,
      access_source: "subscription", status: "active", plan: "yearly", subscription_end: "2099-01-01T00:00:00Z" }, error: null }));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.accessState.has_access).toBe(false);
    expect(queryClient.getQueryData(queryKeys.access.detail(originalUser.id))).toBeUndefined();
    expect(result.current.error).toBeTruthy();
  });

  it("does not invalidate the previous account's video jobs after switching during reconciliation", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let finishInvalidation!: () => void;
    const invalidate = vi.spyOn(queryClient, "invalidateQueries").mockImplementationOnce(
      () => new Promise<void>((resolve) => { finishInvalidation = resolve; }),
    );
    const { rerender } = renderHook(() => useAccessState(), { wrapper: createWrapper(queryClient) });
    await waitFor(() => expect(invalidate).toHaveBeenCalledTimes(1));
    mocks.user = { id: "22222222-2222-4222-8222-222222222222" };
    mocks.storeKit = { ...mocks.storeKit, isPro: false, activePlan: null, currentEntitlement: null, expirationDate: null };
    rerender();
    await act(async () => finishInvalidation());
    expect(invalidate).toHaveBeenCalledTimes(1);
  });
  it("keeps server lifetime access despite an Apple entitlement tied to a different login", async () => {
    mockSubscriptionCheck({ ...neutralAccessState, has_access: true, subscribed: true, access_source: "manual" });
    mocks.storeKit.currentEntitlement = { ...mocks.storeKit.currentEntitlement!,
      appAccountToken: "22222222-2222-4222-8222-222222222222" };
    const { result } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.accessState.has_access).toBe(true);
    expect(result.current.accessState.access_source).toBe("manual");
    expect(result.current.accessValidUntil).toBeNull();
    expect(mocks.functionsInvoke.mock.calls.some(([name]) => name === "verify-apple-receipt")).toBe(false);
  });

  it("does not carry the owner lifetime entitlement into another login", async () => {
    mockSubscriptionCheck({ ...neutralAccessState, has_access: true, subscribed: true, access_source: "manual" });
    mocks.storeKit.currentEntitlement = null;
    const { result, rerender } = renderHook(() => useAccessState(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.accessState.has_access).toBe(true));
    mockSubscriptionCheck(neutralAccessState);
    mocks.user = { id: "22222222-2222-4222-8222-222222222222" };
    rerender();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.accessState.has_access).toBe(false);
    expect(result.current.accessState.access_source).toBe("none");
  });

});

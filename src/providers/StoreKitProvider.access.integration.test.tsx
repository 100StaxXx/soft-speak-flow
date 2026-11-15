import { act, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userId: "11111111-1111-4111-8111-111111111111",
  getCustomerInfo: vi.fn(),
  invalidateCustomerInfoCache: vi.fn(),
  invoke: vi.fn(),
  configure: vi.fn(),
  syncPurchases: vi.fn(),
  paywallRenders: 0,
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({
  user: { id: mocks.userId }, status: "authenticated", loading: false,
}) }));
vi.mock("@/hooks/useProfile", () => ({ useProfile: () => ({
  profile: { id: mocks.userId, onboarding_completed: true,
    onboarding_data: { walkthrough_completed: true, guided_tutorial: { completed: true } } },
  loading: false, refetch: vi.fn(),
}) }));
vi.mock("@capacitor/core", () => ({ Capacitor: {
  isNativePlatform: () => true, getPlatform: () => "ios",
} }));
vi.mock("@capacitor/app", () => ({ App: { addListener: vi.fn(async () => ({ remove: vi.fn() })) } }));
vi.mock("@/utils/platformTargets", () => ({ isNativeIOS: () => true }));
vi.mock("@/utils/authRecovery", () => ({ restartAuthRecovery: vi.fn() }));
vi.mock("@/utils/authSignInRecovery", () => ({ returnToSignIn: vi.fn() }));
vi.mock("@/components/Paywall", () => ({ Paywall: () => {
  mocks.paywallRenders += 1;
  return <div>Purchase required</div>;
} }));
vi.mock("@/components/AccessCheckError", () => ({ AccessCheckError: () => <div>Access check unavailable</div> }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  functions: { invoke: (...args: unknown[]) => mocks.invoke(...args) },
} }));
vi.mock("@revenuecat/purchases-capacitor", () => ({
  LOG_LEVEL: { ERROR: "ERROR", DEBUG: "DEBUG" },
  STOREKIT_VERSION: { STOREKIT_2: "STOREKIT_2" },
  PRODUCT_CATEGORY: { SUBSCRIPTION: "SUBSCRIPTION" },
  Purchases: {
    configure: (...args: unknown[]) => mocks.configure(...args),
    getCustomerInfo: (...args: unknown[]) => mocks.getCustomerInfo(...args),
    invalidateCustomerInfoCache: (...args: unknown[]) => mocks.invalidateCustomerInfoCache(...args),
    syncPurchases: (...args: unknown[]) => mocks.syncPurchases(...args),
    setLogLevel: vi.fn(async () => {}),
    addCustomerInfoUpdateListener: vi.fn(async () => "listener"),
    removeCustomerInfoUpdateListener: vi.fn(async () => {}),
  },
}));

import { StoreKitProvider } from "./StoreKitProvider";
import { ProtectedRoute } from "@/components/ProtectedRoute";

const inactiveInfo = {
  entitlements: { active: {}, all: {} }, subscriptionsByProductIdentifier: {},
  originalAppUserId: mocks.userId, requestDate: "2026-10-03T12:00:00Z",
};
const activeInfo = (expirationDate = "2099-01-01T00:00:00Z") => ({
  ...inactiveInfo,
  entitlements: { active: { cosmiq_pro: {
    isActive: true, productIdentifier: "cosmiq_premium_yearly", isSandbox: true,
    latestPurchaseDate: "2026-10-03T12:00:00Z", expirationDate,
  } }, all: {} },
  subscriptionsByProductIdentifier: { cosmiq_premium_yearly: {
    storeTransactionId: `tx:${expirationDate}`, expiresDate: expirationDate, isActive: true,
  } },
});
const expiredAccess = {
  has_access: false, subscribed: false, access_source: "subscription", trial_ends_at: null,
  status: "expired", plan: "yearly", subscription_end: "2020-01-01T00:00:00Z",
};
const activeAccess = {
  ...expiredAccess, has_access: true, subscribed: true, status: "active",
  subscription_end: "2099-01-01T00:00:00Z",
};
const clients: QueryClient[] = [];
function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}><MemoryRouter><StoreKitProvider>
    <ProtectedRoute><div>Member content</div></ProtectedRoute>
  </StoreKitProvider></MemoryRouter></QueryClientProvider>);
}

describe("StoreKit-to-protected-route access integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mocks.paywallRenders = 0;
    mocks.configure.mockResolvedValue(undefined);
    mocks.invalidateCustomerInfoCache.mockResolvedValue(undefined);
    mocks.syncPurchases.mockResolvedValue(undefined);
    mocks.getCustomerInfo.mockResolvedValue({ customerInfo: inactiveInfo });
    mocks.invoke.mockResolvedValue({ data: expiredAccess, error: null });
  });
  afterEach(() => {
    clients.splice(0).forEach(client => client.clear());
    vi.restoreAllMocks();
  });

  it("holds the gate through an expired SDK cache, then reconciles a real renewal without flashing checkout", async () => {
    let resolveRenewal!: (value: { customerInfo: ReturnType<typeof activeInfo> }) => void;
    const renewed = new Promise<{ customerInfo: ReturnType<typeof activeInfo> }>(resolve => { resolveRenewal = resolve; });
    mocks.getCustomerInfo.mockResolvedValueOnce({ customerInfo: activeInfo("2020-01-01T00:00:00Z") })
      .mockImplementation(() => renewed);
    let verified = false;
    mocks.invoke.mockImplementation(async (name: string) => {
      if (name === "verify-apple-receipt") {
        verified = true;
        return { data: { success: true, subscription: activeAccess }, error: null };
      }
      return { data: verified ? activeAccess : expiredAccess, error: null };
    });
    renderApp();
    await waitFor(() => expect(mocks.invalidateCustomerInfoCache).toHaveBeenCalled());
    expect(screen.queryByText("Member content")).not.toBeInTheDocument();
    expect(mocks.paywallRenders).toBe(0);
    await act(async () => { resolveRenewal({ customerInfo: activeInfo() }); });
    await waitFor(() => expect(screen.getByText("Member content")).toBeInTheDocument());
    await waitFor(() => expect(verified).toBe(true));
    await waitFor(() => expect(mocks.invoke.mock.calls.filter(([name]) => name === "check-apple-subscription").length).toBeGreaterThan(1));
    expect(mocks.paywallRenders).toBe(0);
  });

  it("shows checkout only after fresh SDK and server checks both confirm expiry", async () => {
    renderApp();
    expect(mocks.paywallRenders).toBe(0);
    await waitFor(() => expect(screen.getByText("Purchase required")).toBeInTheDocument());
    expect(mocks.invalidateCustomerInfoCache).toHaveBeenCalled();
    expect(mocks.syncPurchases).toHaveBeenCalled();
    expect(screen.queryByText("Member content")).not.toBeInTheDocument();
  });

  it("shows a recovery state rather than checkout when the entitlement check is unavailable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.invoke.mockResolvedValue({ data: null, error: new Error("Network unavailable") });
    renderApp();
    await waitFor(() => expect(screen.getByText("Access check unavailable")).toBeInTheDocument());
    expect(mocks.paywallRenders).toBe(0);
    expect(screen.queryByText("Member content")).not.toBeInTheDocument();
  });

  it("restores an active returning account on a fresh app mount without a transient paywall", async () => {
    mocks.getCustomerInfo.mockResolvedValue({ customerInfo: activeInfo() });
    mocks.invoke.mockResolvedValue({ data: activeAccess, error: null });
    const first = renderApp();
    await waitFor(() => expect(screen.getByText("Member content")).toBeInTheDocument());
    first.unmount();
    renderApp();
    await waitFor(() => expect(screen.getByText("Member content")).toBeInTheDocument());
    expect(mocks.configure).toHaveBeenCalledTimes(2);
    expect(mocks.paywallRenders).toBe(0);
  });

  it("does not retain temporary purchase access on screen after its 15-minute deadline during a backend outage", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      localStorage.setItem(`cosmiq.localSubscriptionAccess.v1.${mocks.userId}`, JSON.stringify({
        version: 2, storedAt: new Date().toISOString(), transactionKeys: ["pending-purchase"],
        accessState: { ...activeAccess, verification_pending: true },
      }));
      mocks.invoke.mockResolvedValue({ data: null, error: new Error("Network unavailable") });
      const app = renderApp();
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(screen.getByText("Member content")).toBeInTheDocument();
      await act(async () => { await vi.advanceTimersByTimeAsync(15 * 60_000); });
      expect(screen.queryByText("Member content")).not.toBeInTheDocument();
      expect(screen.getByText("Access check unavailable")).toBeInTheDocument();
      expect(mocks.paywallRenders).toBe(0);
      app.unmount();
    } finally { vi.useRealTimers(); }
  });
});

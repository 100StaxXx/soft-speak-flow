import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authStatus: "authenticated",
  userId: "11111111-1111-4111-8111-111111111111",
  addAppListener: vi.fn(),
  addCustomerInfoUpdateListener: vi.fn(),
  configure: vi.fn(),
  getCustomerInfo: vi.fn(),
  invalidateCustomerInfoCache: vi.fn(),
  getOfferings: vi.fn(),
  getProducts: vi.fn(),
  logIn: vi.fn(),
  purchaseStoreProduct: vi.fn(),
  removeCustomerInfoUpdateListener: vi.fn(),
  restorePurchases: vi.fn(),
  setLogLevel: vi.fn(),
  syncPurchases: vi.fn(),
  checkTrialEligibility: vi.fn(),
}));

const inactiveCustomerInfo = {
  entitlements: { active: {}, all: {} },
  subscriptionsByProductIdentifier: {},
  originalAppUserId: "11111111-1111-4111-8111-111111111111",
  requestDate: "2026-01-01T00:00:00.000Z",
};

const activeCustomerInfo = (expirationDate = "2099-01-01T00:00:00Z", entitlementId = "cosmiq_pro") => ({
  ...inactiveCustomerInfo,
  entitlements: { active: { [entitlementId]: {
    isActive: true, willRenew: false, productIdentifier: "cosmiq_premium_yearly",
    latestPurchaseDate: "2026-09-19T00:00:00Z", expirationDate, isSandbox: true,
  } }, all: {} },
  subscriptionsByProductIdentifier: { cosmiq_premium_yearly: {
    storeTransactionId: `tx:${expirationDate}`, expiresDate: expirationDate, isActive: true,
  } },
});

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: mocks.userId },
    status: mocks.authStatus,
  }),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => true,
    getPlatform: () => "ios",
  },
}));

vi.mock("@capacitor/app", () => ({
  App: {
    addListener: (...args: unknown[]) => mocks.addAppListener(...args),
  },
}));

vi.mock("@/utils/platformTargets", () => ({
  isNativeIOS: () => true,
}));

vi.mock("@revenuecat/purchases-capacitor", () => ({
  LOG_LEVEL: {
    DEBUG: "DEBUG",
    ERROR: "ERROR",
    INFO: "INFO",
  },
  PAYWALL_RESULT: {
    NOT_PRESENTED: "NOT_PRESENTED",
    PURCHASED: "PURCHASED",
    RESTORED: "RESTORED",
  },
  PRODUCT_CATEGORY: {
    SUBSCRIPTION: "SUBSCRIPTION",
  },
  STOREKIT_VERSION: {
    STOREKIT_2: "STOREKIT_2",
  },
  Purchases: {
    checkTrialOrIntroductoryPriceEligibility: (...args: unknown[]) => mocks.checkTrialEligibility(...args),
    addCustomerInfoUpdateListener: (...args: unknown[]) => (
      mocks.addCustomerInfoUpdateListener(...args) ?? Promise.resolve("listener-1")
    ),
    configure: (...args: unknown[]) => mocks.configure(...args),
    getCustomerInfo: (...args: unknown[]) => mocks.getCustomerInfo(...args),
    invalidateCustomerInfoCache: (...args: unknown[]) => mocks.invalidateCustomerInfoCache(...args),
    getOfferings: (...args: unknown[]) => mocks.getOfferings(...args),
    getProducts: (...args: unknown[]) => mocks.getProducts(...args) ?? Promise.resolve({ products: [] }),
    logIn: (...args: unknown[]) => mocks.logIn(...args),
    purchaseStoreProduct: (...args: unknown[]) => mocks.purchaseStoreProduct(...args),
    removeCustomerInfoUpdateListener: (...args: unknown[]) => mocks.removeCustomerInfoUpdateListener(...args),
    restorePurchases: (...args: unknown[]) => mocks.restorePurchases(...args),
    setLogLevel: (...args: unknown[]) => mocks.setLogLevel(...args),
    syncPurchases: (...args: unknown[]) => mocks.syncPurchases(...args),
  },
}));

vi.mock("@revenuecat/purchases-capacitor-ui", () => ({
  PAYWALL_RESULT: { NOT_PRESENTED: "NOT_PRESENTED" },
  RevenueCatUI: {
    presentCustomerCenter: vi.fn(),
    presentPaywall: vi.fn(),
    presentPaywallIfNeeded: vi.fn(),
  },
}));

import { StoreKitProvider, useStoreKitContext } from "./StoreKitProvider";

const never = <T,>() => new Promise<T>(() => {});

const Probe = () => {
  const storeKit = useStoreKitContext();
  const [purchaseTransactionId, setPurchaseTransactionId] = useState("");

  return (
    <div>
      <span data-testid="storekit-loading">{String(storeKit.isLoading)}</span>
      <span data-testid="products-loading">{String(storeKit.productsLoading)}</span>
      <span data-testid="entitlement-error">{String(storeKit.entitlementError)}</span>
      <span data-testid="entitlement-product">{storeKit.currentEntitlement?.productId ?? ""}</span>
      <span data-testid="entitlement-expiration">{storeKit.currentEntitlement?.expirationDate ?? ""}</span>
      <span data-testid="entitlement-app-token">{storeKit.currentEntitlement?.appAccountToken ?? ""}</span>
      <span data-testid="entitlement-rc-original-user">
        {storeKit.currentEntitlement?.revenueCatOriginalAppUserId ?? ""}
      </span>
      <span data-testid="entitlement-sandbox">{String(storeKit.currentEntitlement?.isSandbox)}</span>
      <span data-testid="product-count">{String(storeKit.products.length)}</span>
      <span data-testid="trial-eligible">{String(storeKit.products[0]?.introductoryOfferEligible)}</span>
      <span data-testid="product-ids">{storeKit.products.map((product) => product.identifier).join(",")}</span>
      <span data-testid="purchase-transaction-id">{purchaseTransactionId}</span>
      <button
        type="button"
        onClick={() => {
          void storeKit.purchase("cosmiq_premium_yearly").then((transaction) => {
            setPurchaseTransactionId(transaction?.transactionId ?? "");
          });
        }}
      >
        Purchase
      </button>
      <button
        type="button"
        onClick={() => {
          void storeKit.refreshEntitlement();
        }}
      >
        Refresh Entitlement
      </button>
      <button
        type="button"
        onClick={() => {
          void storeKit.refreshProducts();
        }}
      >
        Refresh Products
      </button>
      <button
        type="button"
        onClick={() => {
          void storeKit.recoverPurchases();
        }}
      >
        Recover
      </button>
      <button
        type="button"
        onClick={() => {
          void storeKit.presentPaywallIfNeeded();
        }}
      >
        Paywall
      </button>
    </div>
  );
};

describe("StoreKitProvider", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    mocks.authStatus = "authenticated";
    mocks.userId = "11111111-1111-4111-8111-111111111111";
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    mocks.addAppListener.mockResolvedValue({ remove: vi.fn() });
    mocks.addCustomerInfoUpdateListener.mockResolvedValue("listener-1");
    mocks.configure.mockResolvedValue(undefined);
    mocks.getCustomerInfo.mockResolvedValue({ customerInfo: inactiveCustomerInfo });
    mocks.invalidateCustomerInfoCache.mockResolvedValue(undefined);
    mocks.getOfferings.mockResolvedValue({ current: null, all: {} });
    mocks.getProducts.mockResolvedValue({ products: [] });
    mocks.checkTrialEligibility.mockResolvedValue({});
    mocks.logIn.mockResolvedValue({ customerInfo: inactiveCustomerInfo });
    mocks.purchaseStoreProduct.mockResolvedValue({
      productIdentifier: "cosmiq_premium_yearly",
      customerInfo: inactiveCustomerInfo,
      transaction: {
        transactionIdentifier: "2000001171944416",
        productId: "cosmiq_premium_yearly",
        purchaseDate: "2026-05-18T00:23:39Z",
      },
    });
    mocks.removeCustomerInfoUpdateListener.mockResolvedValue({ wasRemoved: true });
    mocks.restorePurchases.mockResolvedValue({ customerInfo: inactiveCustomerInfo });
    mocks.setLogLevel.mockResolvedValue(undefined);
    mocks.syncPurchases.mockResolvedValue(undefined);
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("hydrates an existing RevenueCat entitlement on authenticated startup", async () => {
    vi.useRealTimers();
    render(
      <StoreKitProvider>
        <Probe />
      </StoreKitProvider>,
    );

    await waitFor(() => {
      expect(mocks.configure).toHaveBeenCalledTimes(1);
      expect(mocks.getCustomerInfo).toHaveBeenCalledTimes(3);
      expect(screen.getByTestId("storekit-loading")).toHaveTextContent("false");
    });
    expect(screen.getByTestId("products-loading")).toHaveTextContent("false");
    expect(mocks.getProducts).not.toHaveBeenCalled();
  });

  it("silently reconciles an existing TestFlight subscription on startup", async () => {
    vi.useRealTimers();
    const recoveredCustomerInfo = {
      ...inactiveCustomerInfo,
      activeSubscriptions: ["cosmiq_premium_yearly"],
      subscriptionsByProductIdentifier: {
        cosmiq_premium_yearly: {
          productIdentifier: "cosmiq_premium_yearly",
          storeTransactionId: "testflight-startup-tx-1",
          purchaseDate: "2026-05-18T12:00:00.000Z",
          expiresDate: "2099-01-01T00:00:00.000Z",
          isActive: true,
          isSandbox: true,
        },
      },
    };
    mocks.getCustomerInfo
      .mockResolvedValueOnce({ customerInfo: inactiveCustomerInfo })
      .mockResolvedValueOnce({ customerInfo: inactiveCustomerInfo })
      .mockResolvedValueOnce({ customerInfo: recoveredCustomerInfo });

    render(
      <StoreKitProvider>
        <Probe />
      </StoreKitProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("entitlement-product")).toHaveTextContent("cosmiq_premium_yearly");
    });
    expect(mocks.syncPurchases).toHaveBeenCalledTimes(1);
    expect(mocks.restorePurchases).not.toHaveBeenCalled();
  });

  it("times out a stalled explicit entitlement refresh", async () => {
    mocks.getCustomerInfo.mockReturnValue(never());

    render(
      <StoreKitProvider>
        <Probe />
      </StoreKitProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Refresh Entitlement" }));
    expect(screen.getByTestId("storekit-loading")).toHaveTextContent("true");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5100);
    });

    expect(screen.getByTestId("storekit-loading")).toHaveTextContent("false");
    expect(screen.getByTestId("entitlement-error")).toHaveTextContent("true");
  });

  it("configures RevenueCat with StoreKit 2", async () => {
    vi.useRealTimers();

    render(
      <StoreKitProvider>
        <Probe />
      </StoreKitProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Refresh Entitlement" }));

    await waitFor(() => {
      expect(mocks.configure).toHaveBeenCalledWith(expect.objectContaining({
        appUserID: "11111111-1111-4111-8111-111111111111",
        storeKitVersion: "STOREKIT_2",
      }));
    });
  });

  it("maps RevenueCat sandbox metadata without treating originalAppUserId as Apple's app-account token", async () => {
    vi.useRealTimers();
    mocks.getCustomerInfo.mockResolvedValue({
      customerInfo: {
        ...inactiveCustomerInfo,
        entitlements: {
          active: {
            cosmiq_pro: {
              isActive: true,
              productIdentifier: "cosmiq_premium_yearly",
              latestPurchaseDate: "2026-05-18T12:00:00.000Z",
              latestPurchaseDateMillis: 1779105600000,
              expirationDate: "2099-01-01T00:00:00.000Z",
              isSandbox: true,
            },
          },
          all: {},
        },
        subscriptionsByProductIdentifier: {
          cosmiq_premium_yearly: {
            storeTransactionId: "store-tx-1",
            purchaseDate: "2026-05-18T12:00:00.000Z",
            expiresDate: "2099-01-01T00:00:00.000Z",
            isSandbox: true,
          },
        },
      },
    });

    render(
      <StoreKitProvider>
        <Probe />
      </StoreKitProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Refresh Entitlement" }));

    await waitFor(() => {
      expect(screen.getByTestId("entitlement-product")).toHaveTextContent("cosmiq_premium_yearly");
    });
    expect(screen.getByTestId("entitlement-app-token")).toHaveTextContent("");
    expect(screen.getByTestId("entitlement-rc-original-user")).toHaveTextContent(
      "11111111-1111-4111-8111-111111111111",
    );
    expect(screen.getByTestId("entitlement-sandbox")).toHaveTextContent("true");
  });

  it("uses the live RevenueCat entitlement key for hosted paywall eligibility", async () => {
    vi.useRealTimers();
    const { RevenueCatUI, PAYWALL_RESULT } = await import("@revenuecat/purchases-capacitor-ui");
    vi.mocked(RevenueCatUI.presentPaywallIfNeeded).mockResolvedValue({ result: PAYWALL_RESULT.NOT_PRESENTED });

    render(
      <StoreKitProvider>
        <Probe />
      </StoreKitProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("storekit-loading")).toHaveTextContent("false");
    });

    fireEvent.click(screen.getByRole("button", { name: "Paywall" }));

    await waitFor(() => {
      expect(RevenueCatUI.presentPaywallIfNeeded).toHaveBeenCalledWith({
        requiredEntitlementIdentifier: "Cosmiq Pro",
      });
    });
  });

  it("maps an active RevenueCat subscription when entitlement aliases are not present", async () => {
    vi.useRealTimers();
    mocks.getCustomerInfo.mockResolvedValue({
      customerInfo: {
        ...inactiveCustomerInfo,
        activeSubscriptions: ["cosmiq_premium_yearly"],
        entitlements: {
          active: {},
          all: {},
        },
        subscriptionsByProductIdentifier: {
          cosmiq_premium_yearly: {
            productIdentifier: "cosmiq_premium_yearly",
            storeTransactionId: "subscription-tx-1",
            purchaseDate: "2026-05-18T12:00:00.000Z",
            expiresDate: "2099-01-01T00:00:00.000Z",
            isActive: true,
            isSandbox: true,
          },
        },
      },
    });

    render(
      <StoreKitProvider>
        <Probe />
      </StoreKitProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Refresh Entitlement" }));

    await waitFor(() => {
      expect(screen.getByTestId("entitlement-product")).toHaveTextContent("cosmiq_premium_yearly");
    });
    expect(screen.getByTestId("entitlement-sandbox")).toHaveTextContent("true");
    expect(screen.getByTestId("entitlement-rc-original-user")).toHaveTextContent(
      "11111111-1111-4111-8111-111111111111",
    );
  });

  it("maps a legacy active RevenueCat subscription when entitlement aliases are not present", async () => {
    vi.useRealTimers();
    mocks.getCustomerInfo.mockResolvedValue({
      customerInfo: {
        ...inactiveCustomerInfo,
        activeSubscriptions: ["com.darrylgraham.revolution.yearly"],
        entitlements: {
          active: {},
          all: {},
        },
        subscriptionsByProductIdentifier: {
          "com.darrylgraham.revolution.yearly": {
            productIdentifier: "com.darrylgraham.revolution.yearly",
            storeTransactionId: "legacy-subscription-tx-1",
            purchaseDate: "2026-05-18T12:00:00.000Z",
            expiresDate: "2099-01-01T00:00:00.000Z",
            isActive: true,
            isSandbox: true,
          },
        },
      },
    });

    render(
      <StoreKitProvider>
        <Probe />
      </StoreKitProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Refresh Entitlement" }));

    await waitFor(() => {
      expect(screen.getByTestId("entitlement-product")).toHaveTextContent("com.darrylgraham.revolution.yearly");
    });
    expect(screen.getByTestId("entitlement-sandbox")).toHaveTextContent("true");
  });

  it("recovers an existing TestFlight subscription before the hard paywall wins", async () => {
    vi.useRealTimers();
    const recoveredCustomerInfo = {
      ...inactiveCustomerInfo,
      activeSubscriptions: ["cosmiq_premium_yearly"],
      entitlements: {
        active: {},
        all: {},
      },
      subscriptionsByProductIdentifier: {
        cosmiq_premium_yearly: {
          productIdentifier: "cosmiq_premium_yearly",
          storeTransactionId: "testflight-subscription-tx-1",
          purchaseDate: "2026-05-18T12:00:00.000Z",
          expiresDate: "2099-01-01T00:00:00.000Z",
          isActive: true,
          isSandbox: true,
        },
      },
    };
    mocks.getCustomerInfo.mockResolvedValue({ customerInfo: inactiveCustomerInfo });
    mocks.restorePurchases.mockResolvedValue({ customerInfo: recoveredCustomerInfo });

    render(
      <StoreKitProvider>
        <Probe />
      </StoreKitProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("storekit-loading")).toHaveTextContent("false");
    });

    fireEvent.click(screen.getByRole("button", { name: "Recover" }));

    await waitFor(() => {
      expect(screen.getByTestId("entitlement-product")).toHaveTextContent("cosmiq_premium_yearly");
    });
    expect(mocks.syncPurchases).toHaveBeenCalled();
    expect(mocks.restorePurchases).toHaveBeenCalled();
    expect(screen.getByTestId("entitlement-sandbox")).toHaveTextContent("true");
  });

  it("returns the raw purchase transaction when customer info has not hydrated the entitlement yet", async () => {
    vi.useRealTimers();
    mocks.getProducts.mockResolvedValue({
      products: [
        {
          identifier: "cosmiq_premium_yearly",
          title: "Cosmiq Pro Yearly",
          description: "Yearly access",
          price: 99.99,
          priceString: "$99.99",
          productType: "AUTO_RENEWABLE_SUBSCRIPTION",
          subscriptionPeriod: "P1Y",
        },
      ],
    });

    render(
      <StoreKitProvider>
        <Probe />
      </StoreKitProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Refresh Products" }));

    await waitFor(() => {
      expect(screen.getByTestId("product-count")).toHaveTextContent("1");
    });

    fireEvent.click(screen.getByRole("button", { name: "Purchase" }));

    await waitFor(() => {
      expect(screen.getByTestId("purchase-transaction-id")).toHaveTextContent("2000001171944416");
    });
    expect(mocks.purchaseStoreProduct).toHaveBeenCalled();
  });

  it("does not keep entitlement loading true while products are still loading", async () => {
    mocks.getProducts.mockReturnValue(never());

    render(
      <StoreKitProvider>
        <Probe />
      </StoreKitProvider>,
    );

    await vi.waitFor(() => {
      expect(screen.getByTestId("storekit-loading")).toHaveTextContent("false");
      expect(mocks.getCustomerInfo).toHaveBeenCalledTimes(3);
    });

    fireEvent.click(screen.getByRole("button", { name: "Refresh Products" }));

    expect(screen.getByTestId("storekit-loading")).toHaveTextContent("false");
    expect(screen.getByTestId("products-loading")).toHaveTextContent("true");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8100);
    });

    expect(screen.getByTestId("products-loading")).toHaveTextContent("false");
  });

  it.each([0, 1, 2])("uses Apple's introductory eligibility status %s", async (status) => {
    vi.useRealTimers();
    mocks.checkTrialEligibility.mockResolvedValue({ cosmiq_premium_monthly: { status } });
    mocks.getProducts.mockResolvedValue({ products: [{
      identifier: "cosmiq_premium_monthly", title: "Monthly", description: "Monthly access",
      price: 9.99, priceString: "$9.99", productType: "AUTO_RENEWABLE_SUBSCRIPTION", subscriptionPeriod: "P1M",
    }] });
    render(<StoreKitProvider><Probe /></StoreKitProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Refresh Products" }));
    await waitFor(() => expect(screen.getByTestId("trial-eligible")).toHaveTextContent(String(status === 2)));
  });

  it("reports a failed silent purchase sync as unknown rather than confirmed unsubscribed", async () => {
    vi.useRealTimers();
    mocks.syncPurchases.mockRejectedValue(new Error("Offline"));
    render(<StoreKitProvider><Probe /></StoreKitProvider>);
    await waitFor(() => expect(screen.getByTestId("entitlement-error")).toHaveTextContent("true"));
  });

  it("preserves a current entitlement through same-user authentication recovery", async () => {
    vi.useRealTimers();
    mocks.getCustomerInfo.mockResolvedValue({ customerInfo: {
      ...inactiveCustomerInfo,
      entitlements: { active: { cosmiq_pro: {
        isActive: true, productIdentifier: "cosmiq_premium_yearly",
        latestPurchaseDate: "2026-09-19T00:00:00Z", expirationDate: "2099-01-01T00:00:00Z",
      } }, all: {} },
    } });
    const view = render(<StoreKitProvider><Probe /></StoreKitProvider>);
    await waitFor(() => expect(screen.getByTestId("entitlement-product")).toHaveTextContent("cosmiq_premium_yearly"));
    mocks.authStatus = "recovering";
    view.rerender(<StoreKitProvider><Probe /></StoreKitProvider>);
    expect(screen.getByTestId("entitlement-product")).toHaveTextContent("cosmiq_premium_yearly");
  });

  it("fetches the renewal before accepting an expired cached active entitlement", async () => {
    vi.useRealTimers();
    mocks.getCustomerInfo
      .mockResolvedValueOnce({ customerInfo: activeCustomerInfo("2000-01-01T00:00:00Z") })
      .mockResolvedValue({ customerInfo: activeCustomerInfo() });
    render(<StoreKitProvider><Probe /></StoreKitProvider>);
    await waitFor(() => expect(screen.getByTestId("entitlement-expiration")).toHaveTextContent("2099"));
    expect(mocks.invalidateCustomerInfoCache).toHaveBeenCalledTimes(1);
    expect(mocks.syncPurchases).not.toHaveBeenCalled();
  });

  it("does not expose the previous account's entitlement during an account switch", async () => {
    vi.useRealTimers();
    mocks.getCustomerInfo.mockResolvedValue({ customerInfo: activeCustomerInfo() });
    const view = render(<StoreKitProvider><Probe /></StoreKitProvider>);
    await waitFor(() => expect(screen.getByTestId("entitlement-expiration")).toHaveTextContent("2099"));
    const oldListener = mocks.addCustomerInfoUpdateListener.mock.calls[0]?.[0];
    mocks.getCustomerInfo.mockResolvedValue({ customerInfo: inactiveCustomerInfo });
    mocks.userId = "22222222-2222-4222-8222-222222222222";
    view.rerender(<StoreKitProvider><Probe /></StoreKitProvider>);
    expect(screen.getByTestId("entitlement-product")).toBeEmptyDOMElement();
    await waitFor(() => expect(mocks.logIn).toHaveBeenCalledWith({ appUserID: mocks.userId }));
    await waitFor(() => expect(screen.getByTestId("storekit-loading")).toHaveTextContent("false"));
    act(() => oldListener?.(activeCustomerInfo()));
    expect(screen.getByTestId("entitlement-product")).toBeEmptyDOMElement();
  });

  it("finishes bootstrapping the new account when the old account is still configuring", async () => {
    vi.useRealTimers();
    let finishConfigure!: () => void;
    mocks.configure.mockReturnValue(new Promise<void>((resolve) => { finishConfigure = resolve; }));
    const view = render(<StoreKitProvider><Probe /></StoreKitProvider>);
    await waitFor(() => expect(mocks.configure).toHaveBeenCalledTimes(1));
    mocks.userId = "22222222-2222-4222-8222-222222222222";
    view.rerender(<StoreKitProvider><Probe /></StoreKitProvider>);
    await act(async () => { finishConfigure(); });
    await waitFor(() => expect(mocks.logIn).toHaveBeenCalledWith({ appUserID: mocks.userId }));
    await waitFor(() => expect(screen.getByTestId("storekit-loading")).toHaveTextContent("false"));
    expect(screen.getByTestId("entitlement-product")).toBeEmptyDOMElement();
  });

  it("retries configuration for a new account after the departed account's configuration fails", async () => {
    vi.useRealTimers();
    let failConfigure!: (reason: Error) => void;
    mocks.configure.mockReturnValueOnce(new Promise<void>((_resolve, reject) => { failConfigure = reject; }))
      .mockResolvedValue(undefined);
    const view = render(<StoreKitProvider><Probe /></StoreKitProvider>);
    await waitFor(() => expect(mocks.configure).toHaveBeenCalledTimes(1));
    mocks.userId = "22222222-2222-4222-8222-222222222222";
    view.rerender(<StoreKitProvider><Probe /></StoreKitProvider>);
    await act(async () => { failConfigure(new Error("Old account setup failed")); });
    await waitFor(() => expect(mocks.configure).toHaveBeenLastCalledWith(expect.objectContaining({ appUserID: mocks.userId })));
    await waitFor(() => expect(screen.getByTestId("storekit-loading")).toHaveTextContent("false"));
    expect(screen.getByTestId("entitlement-error")).toHaveTextContent("false");
  });

  it("keeps loading during an overlapping refresh when purchase recovery finishes first", async () => {
    vi.useRealTimers();
    mocks.getCustomerInfo.mockResolvedValue({ customerInfo: activeCustomerInfo() });
    render(<StoreKitProvider><Probe /></StoreKitProvider>);
    await waitFor(() => expect(screen.getByTestId("entitlement-expiration")).toHaveTextContent("2099"));
    let finishRefresh!: (result: { customerInfo: ReturnType<typeof activeCustomerInfo> }) => void;
    mocks.getCustomerInfo.mockReturnValueOnce(new Promise((resolve) => { finishRefresh = resolve; }));
    fireEvent.click(screen.getByRole("button", { name: "Refresh Entitlement" }));
    await waitFor(() => expect(mocks.getCustomerInfo).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole("button", { name: "Recover" }));
    await waitFor(() => expect(mocks.getCustomerInfo).toHaveBeenCalledTimes(3));
    await act(async () => {});
    expect(screen.getByTestId("storekit-loading")).toHaveTextContent("true");
    await act(async () => { finishRefresh({ customerInfo: activeCustomerInfo() }); });
    expect(screen.getByTestId("storekit-loading")).toHaveTextContent("false");
  });

  it("uses the unexpired SDK cache without forcing a network request", async () => {
    vi.useRealTimers();
    mocks.getCustomerInfo.mockResolvedValue({ customerInfo: activeCustomerInfo() });
    render(<StoreKitProvider><Probe /></StoreKitProvider>);
    await waitFor(() => expect(screen.getByTestId("entitlement-expiration")).toHaveTextContent("2099"));
    expect(mocks.invalidateCustomerInfoCache).not.toHaveBeenCalled();
  });

  it.each(["cosmiq_pro", "Cosmiq Pro"])("does not present hosted checkout for an active %s subscriber", async (entitlementId) => {
    vi.useRealTimers();
    const { RevenueCatUI } = await import("@revenuecat/purchases-capacitor-ui");
    mocks.getCustomerInfo.mockResolvedValue({ customerInfo: activeCustomerInfo(undefined, entitlementId) });
    render(<StoreKitProvider><Probe /></StoreKitProvider>);
    await waitFor(() => expect(screen.getByTestId("entitlement-expiration")).toHaveTextContent("2099"));
    fireEvent.click(screen.getByRole("button", { name: "Paywall" }));
    await waitFor(() => expect(mocks.invalidateCustomerInfoCache).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(RevenueCatUI.presentPaywallIfNeeded).not.toHaveBeenCalled();
  });

  it("refreshes at expiration while open and retains a renewed subscription", async () => {
    const expiration = new Date(Date.now() + 60_000).toISOString();
    const initial = activeCustomerInfo(expiration);
    mocks.getCustomerInfo.mockResolvedValue({ customerInfo: initial });
    render(<StoreKitProvider><Probe /></StoreKitProvider>);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(screen.getByTestId("entitlement-expiration")).toHaveTextContent(expiration);
    // SDK initially returns the same stale snapshot at the renewal boundary.
    mocks.getCustomerInfo.mockResolvedValueOnce({ customerInfo: initial })
      .mockResolvedValue({ customerInfo: activeCustomerInfo() });
    await act(async () => { await vi.advanceTimersByTimeAsync(60_001); });
    expect(mocks.invalidateCustomerInfoCache).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("entitlement-expiration")).toHaveTextContent("2099");
    expect(screen.getByTestId("entitlement-error")).toHaveTextContent("false");
  });

  it("reports unknown if a stale expired snapshot cannot be refreshed", async () => {
    vi.useRealTimers();
    mocks.getCustomerInfo.mockResolvedValue({ customerInfo: activeCustomerInfo("2000-01-01T00:00:00Z") });
    mocks.invalidateCustomerInfoCache.mockRejectedValue(new Error("Offline"));
    render(<StoreKitProvider><Probe /></StoreKitProvider>);
    await waitFor(() => expect(screen.getByTestId("entitlement-error")).toHaveTextContent("true"));
    expect(screen.getByTestId("entitlement-product")).toHaveTextContent("");
  });

  it("keeps direct products when offerings fail", async () => {
    vi.useRealTimers();
    mocks.getOfferings.mockRejectedValue(new Error("No offerings configured"));
    mocks.getProducts.mockResolvedValue({
      products: [
        {
          identifier: "cosmiq_premium_monthly",
          title: "Cosmiq Pro Monthly",
          description: "Monthly access",
          price: 9.99,
          priceString: "$9.99",
          productType: "AUTO_RENEWABLE_SUBSCRIPTION",
          subscriptionPeriod: "P1M",
        },
      ],
    });

    render(
      <StoreKitProvider>
        <Probe />
      </StoreKitProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Refresh Products" }));

    await waitFor(() => {
      expect(screen.getByTestId("product-count")).toHaveTextContent("1");
    });
    expect(screen.getByTestId("product-ids")).toHaveTextContent("cosmiq_premium_monthly");
  });
});

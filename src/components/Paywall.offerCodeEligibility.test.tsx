import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  appStateListeners: [] as Array<(state: { isActive: boolean }) => void>,
  browserFinishedListeners: [] as Array<() => void>,
  browserOpen: vi.fn(),
  appleOfferCodeOpen: vi.fn(),
  appleSubscription: {
    handlePurchase: vi.fn(),
    handleRestore: vi.fn(),
    loading: false,
    isAvailable: true,
    products: [
      {
        identifier: "cosmiq_premium_monthly",
        displayName: "Monthly",
        description: "Monthly plan",
        price: 9.99,
        displayPrice: "$9.99",
        type: "autoRenewable",
        introductoryOfferEligible: true,
          introductoryPrice: { price: 0, displayPrice: "$0.00", cycles: 1, period: "P2W", periodUnit: "WEEK", periodNumberOfUnits: 2 },
      },
      {
        identifier: "cosmiq_premium_yearly",
        displayName: "Yearly",
        description: "Yearly plan",
        price: 99.99,
        displayPrice: "$99.99",
        type: "autoRenewable",
        pricePerMonthString: "$8.33",
        introductoryOfferEligible: true,
          introductoryPrice: { price: 0, displayPrice: "$0.00", cycles: 1, period: "P2W", periodUnit: "WEEK", periodNumberOfUnits: 2 },
      },
    ],
    productsLoading: false,
    productError: null as string | null,
    reloadProducts: vi.fn(),
    hasOfferCode: false,
    activeYearlyOffer: null as null | { tier: string; price: string; priceCents: number; unitPrice: string },
    hasAppliedReferralCode: false,
    appliedReferralCode: null as string | null,
    offerCodePurchaseReady: false,
    handlePresentRevenueCatPaywall: vi.fn(),
    handleRecoverExistingSubscription: vi.fn(),
    recoveringExistingSubscription: false,
    activationRecoveryPending: false,
  },
  accessStatus: {
    hasAccess: false,
    hasEntitlement: false,
    loading: false,
  },
  toast: vi.fn(),
  signOut: vi.fn(),
  applyReferralCodeMutateAsync: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    invalidateQueries: vi.fn(),
  }),
}));

vi.mock("@capacitor/app", () => ({
  App: {
    addListener: vi.fn((eventName: string, callback: (state: { isActive: boolean }) => void) => {
      if (eventName === "appStateChange") {
        mocks.appStateListeners.push(callback);
      }
      return Promise.resolve({ remove: vi.fn() });
    }),
  },
}));

vi.mock("@capacitor/browser", () => ({
  Browser: {
    addListener: vi.fn((eventName: string, callback: () => void) => {
      if (eventName === "browserFinished") {
        mocks.browserFinishedListeners.push(callback);
      }
      return Promise.resolve({ remove: vi.fn() });
    }),
    open: (...args: unknown[]) => mocks.browserOpen(...args),
  },
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => true,
    getPlatform: () => "ios",
  },
}));

vi.mock("@/hooks/useAppleSubscription", () => ({
  APP_STORE_SUBSCRIPTION_ALREADY_LINKED_MESSAGE:
    "This App Store subscription is already linked to another Cosmiq account. Sign in to that account, or contact support if this is your purchase.",
  useAppleSubscription: () => mocks.appleSubscription,
}));

vi.mock("@/hooks/useToast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "user-1" },
    signOut: mocks.signOut,
  }),
}));

vi.mock("@/hooks/useAccessStatus", () => ({
  useAccessStatus: () => mocks.accessStatus,
}));

vi.mock("@/hooks/useReferrals", () => ({
  isInvalidReferralCodeError: (error: unknown) =>
    error instanceof Error && error.message === "Invalid referral code",
  useReferrals: () => ({
    applyReferralCode: {
      mutateAsync: (...args: unknown[]) => mocks.applyReferralCodeMutateAsync(...args),
      isPending: false,
    },
  }),
}));

vi.mock("@/services/accountDeletion", () => ({
  deleteCurrentAccount: vi.fn(),
  isAccountDeletionAuthError: vi.fn(() => false),
  getAccountDeletionErrorMetadata: vi.fn(() => ({})),
  getAccountDeletionFailureMessage: vi.fn(() => "Failed to delete account. Please try again."),
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("@/utils/paywallTelemetry", () => ({
  trackPaywallEvent: vi.fn(),
}));

vi.mock("@/plugins/AppleOfferCodeRedemptionPlugin", () => ({
  AppleOfferCodeRedemption: {
    openRedemptionUrl: (...args: unknown[]) => mocks.appleOfferCodeOpen(...args),
  },
}));

import { Paywall } from "./Paywall";

describe("Paywall creator offer-code eligibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.appleSubscription = {
      handlePurchase: vi.fn(),
      handleRestore: vi.fn(),
      loading: false,
      isAvailable: true,
      products: [
        {
          identifier: "cosmiq_premium_monthly",
          displayName: "Monthly",
          description: "Monthly plan",
          price: 9.99,
          displayPrice: "$9.99",
          type: "autoRenewable",
          introductoryOfferEligible: true,
          introductoryPrice: { price: 0, displayPrice: "$0.00", cycles: 1, period: "P2W", periodUnit: "WEEK", periodNumberOfUnits: 2 },
        },
        {
          identifier: "cosmiq_premium_yearly",
          displayName: "Yearly",
          description: "Yearly plan",
          price: 99.99,
          displayPrice: "$99.99",
          type: "autoRenewable",
          pricePerMonthString: "$8.33",
          introductoryOfferEligible: true,
          introductoryPrice: { price: 0, displayPrice: "$0.00", cycles: 1, period: "P2W", periodUnit: "WEEK", periodNumberOfUnits: 2 },
        },
      ],
      productsLoading: false,
      productError: null,
      reloadProducts: vi.fn(),
      hasOfferCode: false,
      activeYearlyOffer: null,
      hasAppliedReferralCode: false,
      appliedReferralCode: null,
      offerCodePurchaseReady: false,
      handlePresentRevenueCatPaywall: vi.fn(),
      handleRecoverExistingSubscription: vi.fn().mockResolvedValue("not_found"),
      recoveringExistingSubscription: false,
      activationRecoveryPending: false,
    };
    mocks.accessStatus = {
      hasAccess: false,
      hasEntitlement: false,
      loading: false,
    };
    mocks.appStateListeners = [];
    mocks.browserFinishedListeners = [];
    mocks.browserOpen.mockResolvedValue(undefined);
    mocks.appleOfferCodeOpen.mockResolvedValue({ opened: true });
    mocks.applyReferralCodeMutateAsync.mockResolvedValue({
      success: true,
      message: "Creator code saved",
      code_type: "affiliate",
    });
  });

  it("shows discounted yearly pricing only for Apple-eligible creator codes", () => {
    mocks.appleSubscription.hasAppliedReferralCode = true;
    mocks.appleSubscription.hasOfferCode = true;
    mocks.appleSubscription.appliedReferralCode = "CREATOR123";

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    expect(screen.getByText("Creator code saved")).toBeInTheDocument();
    expect(screen.getByText("Code saved. Advertised U.S. offer: $69.99 for the first year. Apple confirms eligibility and final pricing.")).toBeInTheDocument();
    expect(
      screen.getByText((content) =>
        content.includes("Use") && content.includes("Apple") && content.includes("redemption screen"),
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("CREATOR123")).toBeInTheDocument();
    expect(screen.getByText("Redeem Discount with Apple")).toBeInTheDocument();
    expect(screen.queryByTestId("paywall-trial-callout")).not.toBeInTheDocument();
    expect(screen.queryByText("No charge today.")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "View All Plans" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Redeem Promo Code" })).not.toBeInTheDocument();
    expect(screen.getAllByText("Cosmiq Pro Yearly").length).toBeGreaterThan(0);
    expect(screen.getByText("$5.83/month for the first year")).toBeInTheDocument();
  });

  it("replaces checkout with recovery when an existing purchase still needs verification", () => {
    const { rerender } = render(<MemoryRouter><Paywall /></MemoryRouter>);
    mocks.appleSubscription.activationRecoveryPending = true;
    mocks.appleSubscription.productError = "Your Apple purchase still needs to be confirmed; you don't need to buy again.";
    rerender(<MemoryRouter><Paywall /></MemoryRouter>);
    expect(screen.getByText("Check your existing purchase")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /subscribe yearly|start 14-day|see plans/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("View Cosmiq plans")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Restore Purchases" }));
    expect(mocks.appleSubscription.handleRestore).toHaveBeenCalledWith("paywall_activation_recovery");
    expect(mocks.appleSubscription.handlePurchase).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Contact support" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Delete account" })).toBeEnabled();
  });

  it("explains an ownership conflict without offering the same restore loop or a new purchase", () => {
    mocks.appleSubscription.activationRecoveryPending = true;
    mocks.appleSubscription.productError = "This App Store subscription is already linked to another Cosmiq account. Sign in to that account, or contact support if this is your purchase.";
    render(<MemoryRouter><Paywall /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Use the account that owns this subscription" })).toBeInTheDocument();
    expect(screen.getByText(/Your companion and progress are saved/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in to another Cosmiq account" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Restore Purchases" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("View Cosmiq plans")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Check purchases after switching Apple account" }));
    expect(mocks.appleSubscription.handleRestore).toHaveBeenCalledWith("paywall_activation_recovery");
    expect(mocks.appleSubscription.handlePurchase).not.toHaveBeenCalled();
  });

  it("shows Genesis yearly pricing for the Genesis Apple offer tier", () => {
    mocks.appleSubscription.hasAppliedReferralCode = true;
    mocks.appleSubscription.hasOfferCode = true;
    mocks.appleSubscription.activeYearlyOffer = {
      tier: "genesis",
      price: "$49.99",
      priceCents: 4999,
      unitPrice: "$4.17/month for the first year",
    };
    mocks.appleSubscription.appliedReferralCode = "GENESIS";

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    expect(screen.getByText("Creator code saved")).toBeInTheDocument();
    expect(screen.getByText("Code saved. Advertised U.S. offer: $49.99 for the first year. Apple confirms eligibility and final pricing.")).toBeInTheDocument();
    expect(screen.getByText("$49.99")).toBeInTheDocument();
    expect(screen.getByText("$4.17/month for the first year")).toBeInTheDocument();
    expect(screen.getByText("GENESIS")).toBeInTheDocument();
    expect(screen.getByText("Redeem Discount with Apple")).toBeInTheDocument();
  });

  it("keeps standard pricing when a saved referral code is not Apple-offer eligible", () => {
    mocks.appleSubscription.hasAppliedReferralCode = true;
    mocks.appleSubscription.hasOfferCode = false;
    mocks.appleSubscription.appliedReferralCode = "FRIEND123";

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    expect(screen.getByText("Referral code applied")).toBeInTheDocument();
    expect(
      screen.getByText("This code is saved to your account, but it does not unlock the Apple creator discount."),
    ).toBeInTheDocument();
    expect(screen.getByText("$99.99")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "View All Plans" })).not.toBeInTheDocument();
    expect(screen.getAllByText("Cosmiq Pro Yearly").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Length: 1 year").length).toBeGreaterThan(0);
    expect(screen.getByText("$8.33/month when billed yearly")).toBeInTheDocument();
    expect(screen.queryByText("Redeem Discount with Apple")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Redeem Promo Code" })).not.toBeInTheDocument();
  });

  it("shows one compact checkout without the old marketing panels", () => {
    const {container}=render(<MemoryRouter><Paywall variant="trial_expired"/></MemoryRouter>);
    expect(container.querySelectorAll("main > section")).toHaveLength(1);
    expect(screen.getByText("Keep your adventure going.")).toBeInTheDocument();
    expect(screen.queryByText("A companion that turns your goals into daily quests.")).not.toBeInTheDocument();
    expect(screen.getByRole("link",{name:"Settings"})).toHaveAttribute("href","/profile");
    expect(screen.getByRole("link",{name:"Privacy Policy"})).toHaveAttribute("href","/privacy");
    expect(screen.getByRole("button",{name:"Restore Purchases"})).toBeInTheDocument();
  });

  it("keeps optional code entry below checkout and expands it without starting a purchase", () => {
    render(<MemoryRouter><Paywall /></MemoryRouter>);
    const input = screen.getByLabelText("Offer code");
    expect(input).not.toBeVisible();
    const checkout = screen.getByRole("button", { name: /^Start 14-day free trial/i });
    const toggle = screen.getByText("Have a code? (optional)");
    expect(checkout.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(toggle);
    expect(input).toBeVisible();
    expect(screen.getByRole("button", { name: "Apply Code" })).toBeDisabled();
    expect(mocks.appleSubscription.handlePurchase).not.toHaveBeenCalled();
  });

  it("starts the default 14-day trial only after explicit subscription checkout", async () => {
    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /^Start 14-day free trial/i })); });

    expect(mocks.appleSubscription.handlePurchase).toHaveBeenCalledWith("cosmiq_premium_yearly", "paywall");
  });

  it("does not promise another trial when Apple says the customer is ineligible", () => {
    mocks.appleSubscription.products.forEach((product) => { product.introductoryOfferEligible = false; });
    render(<MemoryRouter><Paywall /></MemoryRouter>);
    expect(screen.queryByRole("button", { name: /free trial/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Subscribe Yearly$/i })).toBeInTheDocument();
    expect(screen.queryByText("Start the trial. Keep the story moving.")).not.toBeInTheDocument();
  });

  it("does not launch duplicate purchases when checkout is tapped twice", async () => {
    let finish!: (value: boolean) => void;
    mocks.appleSubscription.handlePurchase.mockImplementation(() => new Promise<boolean>((resolve) => { finish = resolve; }));
    render(<MemoryRouter><Paywall /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /^Start 14-day free trial/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Start 14-day free trial/i }));
    expect(mocks.appleSubscription.handlePurchase).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /^Start 14-day free trial/i })).toBeDisabled();
    await act(async () => { finish(false); });
    expect(screen.getByRole("button", { name: /^Start 14-day free trial/i })).toBeEnabled();
  });

  it("does not advertise or enable a purchase when StoreKit returns no products", () => {
    mocks.appleSubscription.products = [];
    mocks.appleSubscription.productError = "No App Store products are available. Check your connection and try again.";

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    expect(screen.queryByText("14-day free trial")).not.toBeInTheDocument();
    screen.getAllByRole("button", { name: /subscribe yearly/i }).forEach((button) => {
      expect(button).toBeDisabled();
    });
    expect(screen.getByText(/no app store products are available/i)).toBeInTheDocument();
  });

  it("applies a valid creator code through the existing referral path", async () => {
    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText("Have a code? (optional)"));
    fireEvent.change(screen.getByPlaceholderText("ENTER CODE"), {
      target: { value: "creator123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply Code" }));

    await waitFor(() => {
      expect(mocks.applyReferralCodeMutateAsync).toHaveBeenCalledWith({
        code: "CREATOR123",
        suppressToast: true,
      });
    });
    expect(mocks.browserOpen).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith({
      title: "Creator code saved",
      description: "Your code is saved. Redeem it with Apple to confirm eligibility and your final price.",
    });
  });

  it("shows the normal invalid-code error for non-Apple code shapes", async () => {
    mocks.applyReferralCodeMutateAsync.mockRejectedValueOnce(new Error("Invalid referral code"));

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText("Have a code? (optional)"));
    fireEvent.change(screen.getByPlaceholderText("ENTER CODE"), {
      target: { value: "friend123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply Code" }));

    await waitFor(() => {
      expect(mocks.toast).toHaveBeenCalledWith({
        title: "Unable to apply code",
        description: "Invalid referral code",
        variant: "destructive",
      });
    });
    expect(mocks.appleOfferCodeOpen).not.toHaveBeenCalled();
    expect(mocks.browserOpen).not.toHaveBeenCalled();
  });

  it("opens Apple redemption when an invalid referral looks like a one-time offer code", async () => {
    mocks.applyReferralCodeMutateAsync.mockRejectedValueOnce(new Error("Invalid referral code"));

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText("Have a code? (optional)"));
    fireEvent.change(screen.getByPlaceholderText("ENTER CODE"), {
      target: { value: "73wjl3eplwx7wa36e6" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply Code" }));

    await waitFor(() => {
      expect(mocks.appleOfferCodeOpen).toHaveBeenCalledWith({
        url: "https://apps.apple.com/redeem?ctx=offercodes&id=6755738842&code=73WJL3EPLWX7WA36E6",
      });
    });
    expect(mocks.browserOpen).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith({
      title: "Redeeming with Apple...",
      description: "Opening Apple's offer-code redemption flow.",
    });
    expect(screen.getByRole("link", { name: "Open Apple redemption link" })).toHaveAttribute(
      "href",
      "https://apps.apple.com/redeem?ctx=offercodes&id=6755738842&code=73WJL3EPLWX7WA36E6",
    );
  });

  it("falls back to the browser opener if the native Apple handoff fails", async () => {
    mocks.applyReferralCodeMutateAsync.mockRejectedValueOnce(new Error("Invalid referral code"));
    mocks.appleOfferCodeOpen.mockRejectedValueOnce(new Error("Native opener unavailable"));

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText("Have a code? (optional)"));
    fireEvent.change(screen.getByPlaceholderText("ENTER CODE"), {
      target: { value: "73wjl3eplwx7wa36e6" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply Code" }));

    await waitFor(() => {
      expect(mocks.browserOpen).toHaveBeenCalledWith({
        url: "https://apps.apple.com/redeem?ctx=offercodes&id=6755738842&code=73WJL3EPLWX7WA36E6",
      });
    });
    expect(screen.getByRole("link", { name: "Open Apple redemption link" })).toHaveAttribute(
      "href",
      "https://apps.apple.com/redeem?ctx=offercodes&id=6755738842&code=73WJL3EPLWX7WA36E6",
    );
  });

  it("shows a visible fallback when the Apple redemption handoff hangs", async () => {
    vi.useFakeTimers();
    mocks.applyReferralCodeMutateAsync.mockRejectedValueOnce(new Error("Invalid referral code"));
    mocks.appleOfferCodeOpen.mockReturnValueOnce(new Promise(() => undefined));

    try {
      render(
        <MemoryRouter>
          <Paywall />
        </MemoryRouter>,
      );

      fireEvent.click(screen.getByText("Have a code? (optional)"));
    fireEvent.change(screen.getByPlaceholderText("ENTER CODE"), {
        target: { value: "73wjl3eplwx7wa36e6" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Apply Code" }));

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(mocks.appleOfferCodeOpen).toHaveBeenCalledWith({
        url: "https://apps.apple.com/redeem?ctx=offercodes&id=6755738842&code=73WJL3EPLWX7WA36E6",
      });

      await act(async () => {
        vi.advanceTimersByTime(6000);
        await Promise.resolve();
      });

      expect(mocks.toast).toHaveBeenCalledWith({
        title: "Apple redemption did not open",
        description: "Use the Apple redemption link below, then return and tap Restore Purchases if access does not unlock.",
        variant: "destructive",
      });
      expect(screen.getByRole("button", { name: "Apply Code" })).toBeEnabled();
      expect(screen.getByRole("link", { name: "Open Apple redemption link" })).toHaveAttribute(
        "href",
        "https://apps.apple.com/redeem?ctx=offercodes&id=6755738842&code=73WJL3EPLWX7WA36E6",
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens Apple redemption for all-letter Apple one-time offer codes", async () => {
    mocks.applyReferralCodeMutateAsync.mockRejectedValueOnce(new Error("Invalid referral code"));

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText("Have a code? (optional)"));
    fireEvent.change(screen.getByPlaceholderText("ENTER CODE"), {
      target: { value: "abcdefghijklmnopqr" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply Code" }));

    await waitFor(() => {
      expect(mocks.applyReferralCodeMutateAsync).toHaveBeenCalledWith({
        code: "ABCDEFGHIJKLMNOPQR",
        suppressToast: true,
      });
      expect(mocks.appleOfferCodeOpen).toHaveBeenCalledWith({
        url: "https://apps.apple.com/redeem?ctx=offercodes&id=6755738842&code=ABCDEFGHIJKLMNOPQR",
      });
    });
  });

  it("opens Apple redemption when users paste an Apple redemption URL", async () => {
    mocks.applyReferralCodeMutateAsync.mockRejectedValueOnce(new Error("Invalid referral code"));

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText("Have a code? (optional)"));
    fireEvent.change(screen.getByPlaceholderText("ENTER CODE"), {
      target: {
        value: "https://apps.apple.com/redeem?ctx=offercodes&id=6755738842&code=73wjl3eplwx7wa36e6",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply Code" }));

    await waitFor(() => {
      expect(mocks.applyReferralCodeMutateAsync).toHaveBeenCalledWith({
        code: "73WJL3EPLWX7WA36E6",
        suppressToast: true,
      });
      expect(mocks.appleOfferCodeOpen).toHaveBeenCalledWith({
        url: "https://apps.apple.com/redeem?ctx=offercodes&id=6755738842&code=73WJL3EPLWX7WA36E6",
      });
    });
  });

  it("opens Apple redemption for Apple-shaped codes when a referral code is already saved", async () => {
    mocks.applyReferralCodeMutateAsync.mockRejectedValueOnce(
      Object.assign(new Error("You have already used a referral code"), {
        parsed: { category: "http", status: 409 },
      }),
    );

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText("Have a code? (optional)"));
    fireEvent.change(screen.getByPlaceholderText("ENTER CODE"), {
      target: { value: "73wjl3eplwx7wa36e6" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply Code" }));

    await waitFor(() => {
      expect(mocks.appleOfferCodeOpen).toHaveBeenCalledWith({
        url: "https://apps.apple.com/redeem?ctx=offercodes&id=6755738842&code=73WJL3EPLWX7WA36E6",
      });
    });
    expect(mocks.toast).toHaveBeenCalledWith({
      title: "Redeeming with Apple...",
      description: "Opening Apple's offer-code redemption flow.",
    });
  });

  it("shows progress and opens Apple redemption if the local lookup stalls", async () => {
    vi.useFakeTimers();
    mocks.applyReferralCodeMutateAsync.mockReturnValueOnce(new Promise(() => undefined));

    try {
      render(
        <MemoryRouter>
          <Paywall />
        </MemoryRouter>,
      );

      fireEvent.click(screen.getByText("Have a code? (optional)"));
    fireEvent.change(screen.getByPlaceholderText("ENTER CODE"), {
        target: { value: "73wjl3eplwx7wa36e6" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Apply Code" }));

      expect(mocks.toast).toHaveBeenCalledWith({
        title: "Apple offer code detected",
        description: "Checking Cosmiq first. Apple redemption will open if this is not a local code.",
      });

      await act(async () => {
        vi.advanceTimersByTime(4500);
        await Promise.resolve();
      });
    } finally {
      vi.useRealTimers();
    }

    await waitFor(() => {
      expect(mocks.appleOfferCodeOpen).toHaveBeenCalledWith({
        url: "https://apps.apple.com/redeem?ctx=offercodes&id=6755738842&code=73WJL3EPLWX7WA36E6",
      });
    });
    expect(mocks.toast).toHaveBeenCalledWith({
      title: "Cosmiq code lookup timed out",
      description: "Opening Apple's redemption flow for this Apple offer code.",
    });
  });

  it("does not open Apple redemption for network or server failures", async () => {
    mocks.applyReferralCodeMutateAsync.mockRejectedValueOnce(
      new Error("Unable to apply referral code. Please try again."),
    );

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText("Have a code? (optional)"));
    fireEvent.change(screen.getByPlaceholderText("ENTER CODE"), {
      target: { value: "73wjl3eplwx7wa36e6" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply Code" }));

    await waitFor(() => {
      expect(mocks.toast).toHaveBeenCalledWith({
        title: "Unable to apply code",
        description: "Unable to apply referral code. Please try again.",
        variant: "destructive",
      });
    });
    expect(mocks.appleOfferCodeOpen).not.toHaveBeenCalled();
    expect(mocks.browserOpen).not.toHaveBeenCalled();
  });

  it("refreshes subscription state when returning from Apple redemption", async () => {
    mocks.applyReferralCodeMutateAsync.mockRejectedValueOnce(new Error("Invalid referral code"));
    mocks.appleSubscription.handleRecoverExistingSubscription.mockResolvedValueOnce("verified");

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText("Have a code? (optional)"));
    fireEvent.change(screen.getByPlaceholderText("ENTER CODE"), {
      target: { value: "73wjl3eplwx7wa36e6" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply Code" }));

    await waitFor(() => {
      expect(mocks.appleOfferCodeOpen).toHaveBeenCalled();
    });

    await act(async () => {
      mocks.appStateListeners.forEach((listener) => listener({ isActive: false }));
      mocks.appStateListeners.forEach((listener) => listener({ isActive: true }));
    });

    await waitFor(() => {
      expect(mocks.appleSubscription.handleRecoverExistingSubscription).toHaveBeenCalledWith(
        "paywall_apple_offer_code",
        { showSuccessToast: false },
      );
    });
    expect(mocks.toast).toHaveBeenCalledWith({
      title: "Cosmiq unlocked",
      description: "Your Apple offer code is active on this account.",
    });
  });

  it("refreshes subscription state when the Apple redemption browser closes", async () => {
    mocks.applyReferralCodeMutateAsync.mockRejectedValueOnce(new Error("Invalid referral code"));
    mocks.appleSubscription.handleRecoverExistingSubscription.mockResolvedValueOnce("verified");

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText("Have a code? (optional)"));
    fireEvent.change(screen.getByPlaceholderText("ENTER CODE"), {
      target: { value: "73wjl3eplwx7wa36e6" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply Code" }));

    await waitFor(() => {
      expect(mocks.appleOfferCodeOpen).toHaveBeenCalled();
    });

    await act(async () => {
      mocks.browserFinishedListeners.forEach((listener) => listener());
    });

    await waitFor(() => {
      expect(mocks.appleSubscription.handleRecoverExistingSubscription).toHaveBeenCalledWith(
        "paywall_apple_offer_code",
        { showSuccessToast: false },
      );
    });
  });

  it("does not contact StoreKit to recover existing access on mount", () => {
    mocks.appleSubscription.handleRecoverExistingSubscription.mockResolvedValueOnce("verified");

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    expect(mocks.appleSubscription.handleRecoverExistingSubscription).not.toHaveBeenCalled();
    expect(screen.getByTestId("paywall-overlay")).toBeInTheDocument();
  });

  it("disables purchase CTAs while checking existing TestFlight access", () => {
    mocks.appleSubscription.recoveringExistingSubscription = true;

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    expect(screen.getByRole("button", { name: /^Start 14-day free trial/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /start 14-day free trial/i })).toBeDisabled();
  });

  it("does not render when refreshed access is already active", () => {
    mocks.accessStatus = {
      hasAccess: true,
      hasEntitlement: true,
      loading: false,
    };

    render(
      <MemoryRouter>
        <Paywall />
      </MemoryRouter>,
    );

    expect(screen.queryByTestId("paywall-overlay")).not.toBeInTheDocument();
  });

  it("uses continuation copy after a trial has expired", () => {
    render(
      <MemoryRouter>
        <Paywall variant="trial_expired" />
      </MemoryRouter>,
    );

    expect(screen.getByText("Keep your adventure going.")).toBeInTheDocument();
    expect(
      screen.getByText("Your free trial has ended. Your companion, stories, and progress are saved."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /subscribe yearly/i })).toBeInTheDocument();
    expect(screen.queryByText("14-day free trial")).not.toBeInTheDocument();
    expect(screen.queryByTestId("paywall-trial-callout")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /start 14-day free trial/i })).not.toBeInTheDocument();
    expect(screen.queryByText("Start the trial. Keep the story moving.")).not.toBeInTheDocument();
  });
  it('keeps code redemption available in Settings during the automatic trial without showing plans',async()=>{
    mocks.accessStatus.hasEntitlement=true;
    render(<MemoryRouter><Paywall codesOnly/></MemoryRouter>);
    fireEvent.click(screen.getByText('Have a code?'));
    expect(screen.getByRole('textbox',{name:'Offer code'})).toBeInTheDocument();
    expect(screen.queryByTestId('paywall-overlay')).not.toBeInTheDocument();
    expect(screen.queryByText('Choose your plan')).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox',{name:'Offer code'}),{target:{value:'FRIEND'}});
    expect(screen.getByRole('button',{name:'Apply Code'})).toBeEnabled();
    fireEvent.click(screen.getByRole('button',{name:'Restore Purchases'}));
    expect(mocks.appleSubscription.handleRestore).toHaveBeenCalledWith('settings_code');
  });

});

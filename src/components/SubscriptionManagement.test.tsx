import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SubscriptionManagement } from "./SubscriptionManagement";

const subscriptionMocks = vi.hoisted(() => ({
  state: {
    subscription: null,
    isInTrial: false,
    trialEndsAt: null as string | null,
    isLoading: false,
    isActive: false,
    isVerifiedActive: false,
    hasLifetimeAccess: false,
    nextBillingDate: null,
    planPrice: null,
    plan: null,
    isCancelled: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
}));

vi.mock("@/hooks/useSubscription", () => ({
  useSubscription: () => subscriptionMocks.state,
}));

const appleSubscriptionMocks = vi.hoisted(() => ({
  handlePurchase: vi.fn(),
  handleRestore: vi.fn(),
  handleManageSubscriptions: vi.fn(),
  handlePresentRevenueCatPaywall: vi.fn(),
  reloadProducts: vi.fn(),
  hasOfferCode: false,
  activationRecoveryPending: false,
  activeYearlyOffer: null as null | { tier: string; price: string; priceCents: number; unitPrice: string },
}));

vi.mock("@/hooks/useAppleSubscription", () => ({
  useAppleSubscription: () => ({
    handlePurchase: appleSubscriptionMocks.handlePurchase,
    handleRestore: appleSubscriptionMocks.handleRestore,
    handleManageSubscriptions: appleSubscriptionMocks.handleManageSubscriptions,
    loading: false,
    manageLoading: false,
    isAvailable: true,
    products: [
      {
        identifier: "cosmiq_premium_monthly",
        displayName: "Monthly",
        description: "Monthly plan",
        price: 9.99,
        displayPrice: "$9.99",
        type: "autoRenewable",
      },
      {
        identifier: "cosmiq_premium_yearly",
        displayName: "Yearly",
        description: "Yearly plan",
        price: 99.99,
        displayPrice: "$99.99",
        pricePerMonthString: "$8.33",
        type: "autoRenewable",
      },
    ],
    productsLoading: false,
    productError: null,
    reloadProducts: appleSubscriptionMocks.reloadProducts,
    hasOfferCode: appleSubscriptionMocks.hasOfferCode,
    activeYearlyOffer: appleSubscriptionMocks.activeYearlyOffer,
    activationRecoveryPending: appleSubscriptionMocks.activationRecoveryPending,
    handlePresentRevenueCatPaywall: appleSubscriptionMocks.handlePresentRevenueCatPaywall,
  }),
}));

describe("SubscriptionManagement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    subscriptionMocks.state.hasLifetimeAccess = false;
    subscriptionMocks.state.isInTrial = false;
    appleSubscriptionMocks.hasOfferCode = false;
    appleSubscriptionMocks.activeYearlyOffer = null;
    appleSubscriptionMocks.activationRecoveryPending = false;
    subscriptionMocks.state.error = null;
    subscriptionMocks.state.refetch.mockResolvedValue(undefined);
  });

  it("shows concrete subscription benefits while keeping the unlock CTA enabled on native iOS", () => {
    render(<SubscriptionManagement />);

    expect(screen.getByText("Unlock unlimited planning support, quests, and offline access")).toBeInTheDocument();
    expect(screen.getByText("Unlimited planning support")).toBeInTheDocument();
    expect(screen.getByText("100 levels and 7 companion forms")).toBeInTheDocument();
    expect(screen.getByText("Unlimited Quests & Epics")).toBeInTheDocument();
    expect(screen.getByText("Offline access to downloaded content")).toBeInTheDocument();
    expect(
      screen.getByText("Both monthly and yearly plans include the same Cosmiq features and renew automatically until canceled."),
    ).toBeInTheDocument();
    expect(screen.getByText("Cosmiq Pro Monthly")).toBeInTheDocument();
    expect(screen.getAllByText("Cosmiq Pro Yearly").length).toBeGreaterThan(0);
    expect(screen.getByText("Length: 1 year")).toBeInTheDocument();
    expect(screen.getByText("$8.33/month when billed yearly")).toBeInTheDocument();
    expect(
      screen.getByText(/Subscriptions renew automatically unless canceled at least 24 hours before the end/i),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
    expect(screen.getByRole("link", { name: "Terms of Use" })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: "EULA" })).toHaveAttribute(
      "href",
      "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/",
    );
    expect(screen.getByRole("button", { name: /unlock with yearly/i })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "View All Plans" })).not.toBeInTheDocument();
  });

  it("hides the RevenueCat paywall bypass when a creator Apple offer code is active", () => {
    appleSubscriptionMocks.hasOfferCode = true;

    render(<SubscriptionManagement />);

    expect(screen.getByText("$69.99")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /unlock with yearly/i })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "View All Plans" })).not.toBeInTheDocument();
  });

  it("shows Genesis pricing when the active Apple offer tier is Genesis", () => {
    appleSubscriptionMocks.hasOfferCode = true;
    appleSubscriptionMocks.activeYearlyOffer = {
      tier: "genesis",
      price: "$49.99",
      priceCents: 4999,
      unitPrice: "$4.17/month for the first year",
    };

    render(<SubscriptionManagement />);

    expect(screen.getByText("$49.99")).toBeInTheDocument();
    expect(screen.getByText("$4.17/month for the first year")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "View All Plans" })).not.toBeInTheDocument();
  });

  it("offers retry and restore, not another purchase, when the subscription check fails", async () => {
    subscriptionMocks.state.error = new Error("Status check unavailable");
    render(<SubscriptionManagement />);
    expect(screen.getByText("Check your subscription")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /unlock with/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Check Again" }));
    await waitFor(() => expect(subscriptionMocks.state.refetch).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "Restore Purchases" }));
    expect(appleSubscriptionMocks.handleRestore).toHaveBeenCalledWith("subscription_management");
    expect(appleSubscriptionMocks.handlePurchase).not.toHaveBeenCalled();
  });

  it("keeps a completed but unresolved checkout on recovery even before a subscription row exists", () => {
    appleSubscriptionMocks.activationRecoveryPending = true;
    render(<SubscriptionManagement />);
    expect(screen.getByText(/you don't need to buy again/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Restore Purchases" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: /unlock with/i })).not.toBeInTheDocument();
  });
  it("shows lifetime access ahead of stale Apple recovery and checkout", () => {
    subscriptionMocks.state.hasLifetimeAccess = true;
    appleSubscriptionMocks.activationRecoveryPending = true;
    render(<SubscriptionManagement />);
    expect(screen.getByText("Lifetime access")).toBeInTheDocument();
    expect(screen.getByText(/No purchase or renewal is required/)).toBeInTheDocument();
    expect(screen.queryByText("Restore Purchases")).not.toBeInTheDocument();
    expect(screen.queryByText("Unlock with Yearly")).not.toBeInTheDocument();
    expect(appleSubscriptionMocks.handlePurchase).not.toHaveBeenCalled();
  });

});

it('shows trial access and restore without presenting a subscription choice',()=>{
 subscriptionMocks.state.isInTrial=true;subscriptionMocks.state.trialEndsAt='2026-11-12T21:00:00Z';
 render(<SubscriptionManagement/>);
 expect(screen.getByText('Your 14-day free trial')).toBeInTheDocument();
 expect(screen.getByText(/No automatic charge/)).toBeInTheDocument();
 expect(screen.queryByText("You're on the free plan")).not.toBeInTheDocument();
 expect(screen.queryByText('Cosmiq Pro Monthly')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Restore Purchases'}));
 expect(appleSubscriptionMocks.handleRestore).toHaveBeenCalledWith('settings');
});

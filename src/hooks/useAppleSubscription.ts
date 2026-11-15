import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { useQueryClient } from "@tanstack/react-query";
import { isNativeIOS } from "@/utils/platformTargets";
import { useToast } from "./use-toast";
import { useAuth } from "./useAuth";
import { useAppliedReferralCodeState } from "./useAppliedReferralCodeState";
import { useAccessState } from "./useAccessState";
import { useStoreKit } from "./useStoreKit";
import { trackPaywallEvent } from "@/utils/paywallTelemetry";
import { supabase } from "@/integrations/supabase/client";
import { queryKeys } from "@/lib/queryKeys";
import { parseFunctionInvokeError, type ParsedFunctionInvokeError } from "@/utils/supabaseFunctionErrors";
import { getYearlyOfferDisplay, getYearlyOfferTier } from "@/utils/appleOfferPricing";
import { resolvePlanFromProductId } from "@/utils/appleIAP";
import type { StoreKitTransaction } from "@/types/subscription";
import type { AccessState } from "@/types/access";
import {
  buildLocalSubscriptionAccessState,
  clearLocalSubscriptionAccess,
  rememberRejectedLocalSubscriptionTransaction,
  rememberLocalSubscriptionAccess,
} from "@/utils/localSubscriptionAccess";

const DEFERRED_VERIFICATION_RETRY_DELAYS_MS = [5_000, 30_000, 120_000] as const;
const APPLE_BINDING_CONFLICT_CODE = "APPLE_BINDING_CONFLICT";
const APPLE_BINDING_MISSING_CODE = "APPLE_BINDING_MISSING";
const APPLE_MISSING_EXPIRATION_ERROR =
  "This Apple transaction is missing its subscription expiration date.";
const ACTIVATION_RECOVERY_MESSAGE =
  "Apple completed checkout, but your subscription still needs to be confirmed. Use Restore Purchases to retry; you do not need to buy again.";
export const APP_STORE_SUBSCRIPTION_ALREADY_LINKED_TITLE = "Subscription already linked";
export const APP_STORE_SUBSCRIPTION_ALREADY_LINKED_MESSAGE =
  "This App Store subscription is already linked to another Cosmiq account. Sign in to that account, or contact support if this is your purchase.";
const INACTIVE_ACCESS_STATE = {
  has_access: false,
  access_source: "none" as const,
  trial_ends_at: null,
  subscribed: false,
};
type ExistingSubscriptionRecoveryResult = "verified" | "not_found" | "verification_failed";

function isIAPAvailable(): boolean {
  return Capacitor.isNativePlatform() && isNativeIOS();
}

function isCancellationError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const message = (error as { message?: string }).message ?? "";
  return message.includes("cancel") || message.includes("Cancel");
}

function isAlreadySubscribedError(error: unknown): boolean {
  const message = getErrorMessage(error).toLowerCase();
  return (
    (message.includes("currently") && message.includes("subscribed")) ||
    (
      message.includes("already") &&
      (
        message.includes("subscribed") ||
        message.includes("subscription") ||
        message.includes("purchased")
      )
    )
  );
}

function getErrorMessage(error: unknown): string {
  if (typeof error === "string" && error) return error;
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong with subscriptions. Please try again.";
}

class SubscriptionVerificationError extends Error {
  parsed?: ParsedFunctionInvokeError;

  constructor(message: string, parsed?: ParsedFunctionInvokeError) {
    super(message);
    this.name = "SubscriptionVerificationError";
    this.parsed = parsed;
  }
}

function isAppleBindingConflict(error: unknown): boolean {
  if (!(error instanceof SubscriptionVerificationError)) return false;
  return error.parsed?.code === APPLE_BINDING_CONFLICT_CODE;
}

function getActivationErrorToast(error: unknown): { title: string; description: string } {
  if (isAppleBindingConflict(error)) {
    return {
      title: APP_STORE_SUBSCRIPTION_ALREADY_LINKED_TITLE,
      description: APP_STORE_SUBSCRIPTION_ALREADY_LINKED_MESSAGE,
    };
  }

  return {
    title: "Subscription activation failed",
    description: getErrorMessage(error),
  };
}

function canDeferServerVerification(error: unknown): boolean {
  if (!(error instanceof SubscriptionVerificationError)) return false;

  const parsed = error.parsed;
  if (!parsed) return false;

  if (parsed.code === APPLE_BINDING_MISSING_CODE) return true;
  if (parsed.backendMessage === APPLE_MISSING_EXPIRATION_ERROR) return true;
  if (parsed.category === "network" || parsed.category === "relay") return true;
  if (typeof parsed.status === "number" && parsed.status >= 500) return true;

  return false;
}

function verificationPayloadToError(payload: { error?: string; code?: string } | null): SubscriptionVerificationError {
  const message = payload?.error ?? "Subscription verification failed";
  return new SubscriptionVerificationError(message, {
    message,
    backendMessage: message,
    code: payload?.code,
    isOffline: typeof navigator !== "undefined" ? navigator.onLine === false : false,
    category: "http",
  });
}

export function useAppleSubscription() {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { appliedReferralCodeState } = useAppliedReferralCodeState();
  const {
    isAvailable,
    products,
    productsLoading,
    productsError = null,
    activePlan: storeKitPlan,
    currentEntitlement,
    purchase,
    redeemOfferCode,
    restorePurchases,
    recoverPurchases,
    manageSubscriptions,
    presentPaywallIfNeeded,
    presentCustomerCenter,
    refreshProducts,
  } = useStoreKit();
  const [loading, setLoading] = useState(false);
  const [manageLoading, setManageLoading] = useState(false);
  const [productError, setProductError] = useState<string | null>(null);
  const [recoveringExistingSubscription, setRecoveringExistingSubscription] = useState(false);
  const [activationRecoveryPending, setActivationRecoveryPending] = useState(false);
  const deferredVerificationTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  // A generation, not just a user ID, also rejects a late A → B → A result.
  const accountScopeRef = useRef({ userId: user?.id ?? null, active: true });
  if (accountScopeRef.current.userId !== (user?.id ?? null)) {
    accountScopeRef.current = { userId: user?.id ?? null, active: true };
  }
  const accountScope = accountScopeRef.current;
  const isCurrentAccount = useCallback(
    () => Boolean(accountScope.userId) && accountScope.active && accountScopeRef.current === accountScope,
    [accountScope],
  );
  const assertCurrentAccount = useCallback(() => {
    if (!isCurrentAccount()) throw new Error("Subscription account changed during activation.");
  }, [isCurrentAccount]);
  const { accessState, isLoading: accessLoading, error: accessError } = useAccessState();
  const hasLifetimeAccess = !accessLoading && !accessError && accessState.has_access &&
    accessState.access_source === "manual" && !accessState.subscription_end && !accessState.verification_pending;
  const lifetimeAccessRef = useRef({ accountScope, active: hasLifetimeAccess });
  lifetimeAccessRef.current = { accountScope, active: hasLifetimeAccess };
  const hasCurrentLifetimeAccess = useCallback(() => isCurrentAccount() &&
    lifetimeAccessRef.current.accountScope === accountScope && lifetimeAccessRef.current.active,
  [accountScope, isCurrentAccount]);
  useEffect(() => {
    if (!hasLifetimeAccess) return;
    deferredVerificationTimersRef.current.forEach(clearTimeout);
    deferredVerificationTimersRef.current = [];
    setActivationRecoveryPending(false);
    setProductError(null);
  }, [hasLifetimeAccess]);
  const hasOfferCode = appliedReferralCodeState.is_apple_offer_eligible;
  const hasAppliedReferralCode = Boolean(appliedReferralCodeState.code);
  const appliedReferralCode = appliedReferralCodeState.code;
  const activeYearlyOffer = hasOfferCode
    ? getYearlyOfferDisplay(
      getYearlyOfferTier(appliedReferralCodeState.apple_offer_campaign_identifier, appliedReferralCode),
    )
    : null;

  const hasLoadedProducts = products.length > 0;
  const effectiveProductError = productError ?? productsError;

  const invalidateSubscriptionState = useCallback(async () => {
    if (!user?.id || !isCurrentAccount()) return;

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.access.detail(user.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.subscription.detail(user.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.profile.detail(user.id) }),
      queryClient.invalidateQueries({ queryKey: ["subscription"] }),
      queryClient.invalidateQueries({ queryKey: ["referral-stats", user.id] }),
      queryClient.invalidateQueries({ queryKey: ["applied-referral-code-state", user.id] }),
      queryClient.invalidateQueries({ queryKey: ["companion-video-preparation", user.id] }),
    ]);
  }, [isCurrentAccount, queryClient, user?.id]);

  const verifyStoreKitTransaction = useCallback(async (
    transaction: StoreKitTransaction,
    surface: string,
    plan: "monthly" | "yearly",
  ) => {
    assertCurrentAccount();
    const transactionId = transaction.transactionId?.trim();
    if (!transactionId) {
      throw new Error("Apple returned a purchase without a transaction identifier. Restore purchases and try again.");
    }

    trackPaywallEvent("purchase_verification_started", {
      surface,
      plan,
      productId: transaction.productId,
      transactionId,
      hasOfferCode,
    });

    const { data, error } = await supabase.functions.invoke("verify-apple-receipt", {
      body: { transactionId },
    });
    assertCurrentAccount();
    if (hasCurrentLifetimeAccess()) return;

    if (error) {
      const parsed = await parseFunctionInvokeError(error);
      assertCurrentAccount();
      const message = parsed.backendMessage ?? parsed.message ?? getErrorMessage(error);
      trackPaywallEvent("purchase_verification_failed", {
        surface,
        plan,
        productId: transaction.productId,
        transactionId,
        hasOfferCode,
        code: parsed.code,
        status: parsed.status,
        message,
      });
      throw new SubscriptionVerificationError(message, parsed);
    }

    const verification = data as { success?: boolean; error?: string; code?: string; subscription?: AccessState } | null;
    if (verification?.error) {
      const verificationError = verificationPayloadToError(verification);
      trackPaywallEvent("purchase_verification_failed", {
        surface,
        plan,
        productId: transaction.productId,
        transactionId,
        hasOfferCode,
        code: verification.code,
        message: verification.error,
      });
      throw verificationError;
    }

    if (verification?.success !== true || verification.subscription?.has_access !== true) {
      throw new SubscriptionVerificationError(
        "An active subscription could not be confirmed. Use Restore Purchases to check your Apple purchase again.",
      );
    }

    await invalidateSubscriptionState();
    assertCurrentAccount();
    if (hasCurrentLifetimeAccess()) return;
    if (user?.id) {
      queryClient.setQueryData(queryKeys.access.detail(user.id), verification.subscription);
      rememberLocalSubscriptionAccess(user.id, verification.subscription, transaction);
    }
    trackPaywallEvent("purchase_verification_completed", {
      surface,
      plan,
      productId: transaction.productId,
      transactionId,
      hasOfferCode,
    });
  }, [assertCurrentAccount, hasCurrentLifetimeAccess, hasOfferCode, invalidateSubscriptionState, queryClient, user?.id]);

  const grantLocalSubscriptionAccess = useCallback((
    transaction: StoreKitTransaction,
    plan: "monthly" | "yearly",
  ) => {
    if (!user?.id || !isCurrentAccount()) return false;
    if (hasCurrentLifetimeAccess()) return false;

    const accessState = buildLocalSubscriptionAccessState(transaction, user.id, plan, {
      trustCurrentSession: true,
      allowActivationGraceWithoutExpiration: true,
    });
    if (!accessState) return false;

    queryClient.setQueryData(queryKeys.access.detail(user.id), accessState);
    rememberLocalSubscriptionAccess(user.id, accessState, transaction);
    return true;
  }, [hasCurrentLifetimeAccess, isCurrentAccount, queryClient, user?.id]);

  const rejectLocalSubscriptionAccess = useCallback(async (
    transaction: StoreKitTransaction,
  ) => {
    if (!user?.id || !isCurrentAccount() || hasCurrentLifetimeAccess()) return;

    clearLocalSubscriptionAccess(user.id);
    rememberRejectedLocalSubscriptionTransaction(user.id, transaction);
    queryClient.setQueryData(queryKeys.access.detail(user.id), INACTIVE_ACCESS_STATE);
    await invalidateSubscriptionState();
  }, [hasCurrentLifetimeAccess, invalidateSubscriptionState, isCurrentAccount, queryClient, user?.id]);

  const clearDeferredVerificationTimers = useCallback(() => {
    deferredVerificationTimersRef.current.forEach((timer) => clearTimeout(timer));
    deferredVerificationTimersRef.current = [];
  }, []);

  useEffect(() => {
    accountScope.active = true;
    clearDeferredVerificationTimers();
    setLoading(false);
    setManageLoading(false);
    setRecoveringExistingSubscription(false);
    setActivationRecoveryPending(false);
    setProductError(null);
    return () => {
      accountScope.active = false;
      clearDeferredVerificationTimers();
    };
  }, [accountScope, clearDeferredVerificationTimers]);

  const scheduleDeferredVerificationRetry = useCallback((
    transaction: StoreKitTransaction,
    surface: string,
    plan: "monthly" | "yearly",
  ) => {
    if (!isCurrentAccount()) return;
    clearDeferredVerificationTimers();

    DEFERRED_VERIFICATION_RETRY_DELAYS_MS.forEach((delayMs) => {
      const timer = setTimeout(() => {
        void (async () => {
          try {
            if (!isCurrentAccount()) return;
            await verifyStoreKitTransaction(transaction, `${surface}_deferred_retry`, plan);
            if (!isCurrentAccount()) return;
            setProductError(null);
            setActivationRecoveryPending(false);
            clearDeferredVerificationTimers();
          } catch (error) {
            if (!isCurrentAccount()) return;
            if (isAppleBindingConflict(error)) {
              await rejectLocalSubscriptionAccess(transaction);
            }
            if (!canDeferServerVerification(error)) {
              clearDeferredVerificationTimers();
            }
          }
        })();
      }, delayMs);

      deferredVerificationTimersRef.current.push(timer);
    });
  }, [
    clearDeferredVerificationTimers,
    isCurrentAccount,
    rejectLocalSubscriptionAccess,
    verifyStoreKitTransaction,
  ]);

  const verifyCompletedTransaction = useCallback(async (
    transaction: StoreKitTransaction,
    surface: string,
    plan: "monthly" | "yearly",
  ) => {
    if (!isCurrentAccount()) return false;
    if (hasCurrentLifetimeAccess()) return true;
    setActivationRecoveryPending(true);
    try {
      await verifyStoreKitTransaction(transaction, surface, plan);
      if (!isCurrentAccount()) return false;
      setProductError(null);
      setActivationRecoveryPending(false);
      console.info("[Subscriptions] Purchase verified and local subscription access granted", {
        surface,
        plan,
        productId: transaction.productId,
        transactionId: transaction.transactionId,
      });
      return true;
    } catch (error) {
      if (!isCurrentAccount()) return false;
      if (isAppleBindingConflict(error)) {
        clearDeferredVerificationTimers();
        await rejectLocalSubscriptionAccess(transaction);
        if (!isCurrentAccount()) return false;
      }

      if (canDeferServerVerification(error) && grantLocalSubscriptionAccess(transaction, plan)) {
        const parsed = error instanceof SubscriptionVerificationError ? error.parsed : undefined;
        console.info("[Subscriptions] Purchase verification deferred; temporary local access granted", {
          surface,
          plan,
          productId: transaction.productId,
          transactionId: transaction.transactionId,
          code: parsed?.code,
          status: parsed?.status,
          message: getErrorMessage(error),
        });
        trackPaywallEvent("purchase_verification_deferred", {
          surface,
          plan,
          productId: transaction.productId,
          hasOfferCode,
          code: parsed?.code,
          status: parsed?.status,
          message: getErrorMessage(error),
        });
        const message = "Apple confirmed your purchase. Your subscription is still syncing with Cosmiq. Please use Restore Purchases to retry; you do not need to buy again.";
        setProductError(message);
        toast({ title: "Finishing subscription activation", description: message });
        scheduleDeferredVerificationRetry(transaction, surface, plan);
        return false;
      }

      const activationToast = getActivationErrorToast(error);
      const parsed = error instanceof SubscriptionVerificationError ? error.parsed : undefined;
      console.warn("[Subscriptions] Purchase verification failed without local activation", {
        surface,
        plan,
        productId: transaction.productId,
        transactionId: transaction.transactionId,
        code: parsed?.code,
        status: parsed?.status,
        message: activationToast.description,
      });
      setProductError(activationToast.description);
      toast({
        title: activationToast.title,
        description: activationToast.description,
        variant: "destructive",
      });
      return false;
    }
  }, [
    grantLocalSubscriptionAccess,
    hasCurrentLifetimeAccess,
    isCurrentAccount,
    hasOfferCode,
    clearDeferredVerificationTimers,
    rejectLocalSubscriptionAccess,
    scheduleDeferredVerificationRetry,
    toast,
    verifyStoreKitTransaction,
  ]);

  const recoverExistingSubscription = useCallback(async (
    surface: string,
    options: { showSuccessToast?: boolean; refreshEntitlement?: boolean } = {},
  ): Promise<ExistingSubscriptionRecoveryResult> => {
    if (hasCurrentLifetimeAccess()) return "verified";
    if (!user?.id || !isCurrentAccount()) return "not_found";

    setRecoveringExistingSubscription(true);
    try {
      const recoveredTransaction = options.refreshEntitlement
        ? await recoverPurchases()
        : currentEntitlement ?? await recoverPurchases();
      if (!isCurrentAccount()) return "verification_failed";
      if (!recoveredTransaction) return "not_found";

      const plan = resolvePlanFromProductId(recoveredTransaction.productId);
      if (!plan) return "not_found";

      const verified = await verifyCompletedTransaction(
        recoveredTransaction,
        `${surface}_existing_subscription_recovery`,
        plan,
      );
      if (!verified || !isCurrentAccount()) return "verification_failed";

      if (options.showSuccessToast !== false) {
        toast({
          title: "Cosmiq unlocked",
          description: "Your existing App Store subscription is active on this account.",
        });
      }
      return "verified";
    } finally {
      if (isCurrentAccount()) setRecoveringExistingSubscription(false);
    }
  }, [
    hasCurrentLifetimeAccess,
    currentEntitlement,
    isCurrentAccount,
    recoverPurchases,
    toast,
    user?.id,
    verifyCompletedTransaction,
  ]);

  const reloadProducts = useCallback(async () => {
    setProductError(null);
    const loadedProducts = await refreshProducts();
    if (!isCurrentAccount()) return loadedProducts;
    if (!loadedProducts.length && isAvailable) {
      setProductError("No products are available. Please try again later.");
    }
    return loadedProducts;
  }, [isAvailable, isCurrentAccount, refreshProducts]);

  const handlePurchase = useCallback(async (productId: string, surface: string = "paywall") => {
    if (!user?.id) {
      toast({
        title: "Sign in required",
        description: "Please sign in before purchasing Cosmiq.",
        variant: "destructive",
      });
      return false;
    }
    if (!isCurrentAccount()) return false;
    if (hasCurrentLifetimeAccess()) return true;
    if (activationRecoveryPending) {
      toast({ title: "Check your existing purchase", description: productError ?? ACTIVATION_RECOVERY_MESSAGE });
      return false;
    }

    // An active/unknown Apple purchase needs recovery. A settled expired period
    // on both sides must still be allowed to resubscribe, even if the SDK keeps
    // its old transaction marked active during a Sandbox renewal gap.
    const nativeExpiration = Date.parse(currentEntitlement?.expirationDate ?? "");
    const backendExpiration = Date.parse(accessState.subscription_end ?? "");
    const hasConfirmedExpiredPurchase = !accessLoading && !accessError &&
      accessState.status === "expired" && !accessState.has_access && !accessState.subscribed &&
      !accessState.verification_pending && !currentEntitlement?.pending &&
      !currentEntitlement?.cancelled && !currentEntitlement?.revocationDate &&
      Number.isFinite(nativeExpiration) && nativeExpiration <= Date.now() &&
      Number.isFinite(backendExpiration) && backendExpiration <= Date.now();
    if (currentEntitlement && !hasConfirmedExpiredPurchase) {
      return (await recoverExistingSubscription(surface)) === "verified";
    }
    if (accessLoading || accessError) {
      toast({
        title: accessLoading ? "Checking your subscription" : "Subscription check unavailable",
        description: accessLoading
          ? "Please wait for your existing access to be checked before starting another purchase."
          : "We couldn't confirm your subscription status. Try again or use Restore Purchases before starting another purchase.",
      });
      return false;
    }

    if (
      accessState.has_access &&
      accessState.subscribed &&
      accessState.access_source === "subscription"
    ) {
      if (accessState.verification_pending) {
        toast({ title: "Finishing subscription activation", description: "Your Apple purchase is still syncing. Use Restore Purchases to retry; you do not need to buy again." });
        return false;
      }
      toast({
        title: "Subscription already active",
        description: "Cosmiq is already unlocked for this account.",
      });
      return true;
    }

    if (!isIAPAvailable()) {
      toast({
        title: "Not Available",
        description: "In-App Purchases are only available on iOS devices",
        variant: "destructive",
      });
      return false;
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      toast({
        title: "Connection required",
        description: "This action requires a live connection. Try again when online.",
        variant: "destructive",
      });
      return false;
    }

    const plan = productId.includes("yearly") ? "yearly" : "monthly";
    const purchaseProductId = productId;
    const usesOfferCodeDiscount = hasOfferCode && plan === "yearly";

    setLoading(true);
    setProductError(null);
    try {
      // Presenting or dismissing Apple’s redemption sheet is not proof of a discount.
      // Keep every discounted attempt in redemption until Apple returns a purchase.
      if (usesOfferCodeDiscount) {
        trackPaywallEvent("offer_code_redemption_started", {
          surface,
          plan,
          productId,
          hasOfferCode,
        });

        const redemption = await redeemOfferCode();
        if (!isCurrentAccount()) return false;

        trackPaywallEvent("offer_code_redemption_completed", {
          surface,
          plan,
          productId,
          hasOfferCode,
          status: redemption.status,
          entitlementActivated: Boolean(redemption.entitlement),
        });

        if (redemption.entitlement) {
          const verified = await verifyCompletedTransaction(redemption.entitlement, surface, plan);
          if (!verified || !isCurrentAccount()) return false;

          toast({
            title: "Cosmiq unlocked",
            description: "Your App Store subscription is verified and active.",
          });
          return true;
        }

        toast({
          title: "Finish redeeming with Apple",
          description: "No purchase was confirmed. Redeem your code with Apple, or use Restore Purchases if you already completed it. Your next attempt will reopen redemption.",
        });
        return false;
      }

      trackPaywallEvent("purchase_started", {
        surface,
        plan,
        productId: purchaseProductId,
        hasOfferCode,
      });

      const result = await purchase(purchaseProductId);
      if (!isCurrentAccount()) return false;

      if (!result) {
        trackPaywallEvent("purchase_cancelled", { surface, plan, productId: purchaseProductId, hasOfferCode });
        return (await recoverExistingSubscription(surface)) === "verified";
      }

      const verified = await verifyCompletedTransaction(result, surface, plan);
      if (!verified || !isCurrentAccount()) return false;

      trackPaywallEvent("purchase_completed", { surface, plan, productId: purchaseProductId, hasOfferCode });
      toast({
        title: "Cosmiq unlocked",
        description: "Cosmiq is now active on your account.",
      });
      return true;
    } catch (error) {
      if (!isCurrentAccount()) return false;
      if (usesOfferCodeDiscount) {
        trackPaywallEvent("offer_code_redemption_failed", {
          surface,
          plan,
          productId: purchaseProductId,
          hasOfferCode,
          message: getErrorMessage(error),
        });
      }
      if (isCancellationError(error)) {
        trackPaywallEvent("purchase_cancelled", { surface, plan, productId: purchaseProductId, hasOfferCode });
        return (await recoverExistingSubscription(surface)) === "verified";
      }

      if (isAlreadySubscribedError(error)) {
        trackPaywallEvent("purchase_recovery_started", {
          surface,
          plan,
          productId: purchaseProductId,
          hasOfferCode,
          message: getErrorMessage(error),
        });
        const recovered = await recoverExistingSubscription(surface);
        if (!isCurrentAccount()) return false;
        if (recovered === "verified") return true;
        if (recovered === "verification_failed") return false;
      }

      const message = getErrorMessage(error);
      trackPaywallEvent("purchase_failed", { surface, plan, productId: purchaseProductId, hasOfferCode, message });
      setProductError(message);
      toast({
        title: "Purchase failed",
        description: message,
        variant: "destructive",
      });
      return false;
    } finally {
      if (isCurrentAccount()) setLoading(false);
    }
  }, [
    hasCurrentLifetimeAccess,
    accessState.has_access,
    accessState.access_source,
    accessState.subscribed,
    accessState.verification_pending,
    accessState.status,
    accessState.subscription_end,
    accessLoading,
    accessError,
    activationRecoveryPending,
    currentEntitlement,
    hasOfferCode,
    isCurrentAccount,
    purchase,
    productError,
    recoverExistingSubscription,
    redeemOfferCode,
    toast,
    user?.id,
    verifyCompletedTransaction,
  ]);

  const handleRestore = useCallback(async (surface: string = "paywall") => {
    if (hasCurrentLifetimeAccess()) {
      toast({ title: "Lifetime access active", description: "Cosmiq is already unlocked for this account." });
      return true;
    }
    if (!isCurrentAccount()) return false;
    if (!isIAPAvailable()) {
      toast({
        title: "Not Available",
        description: "Restore is only available on iOS devices",
        variant: "destructive",
      });
      return false;
    }

    setLoading(true);
    try {
      trackPaywallEvent("restore_started", { surface });
      const entitlement = await restorePurchases();
      if (!isCurrentAccount()) return false;

      if (entitlement) {
        const plan = entitlement.productId.includes("yearly") ? "yearly" : "monthly";
        const verified = await verifyCompletedTransaction(entitlement, surface, plan);
        if (!verified || !isCurrentAccount()) return false;
      }
      setActivationRecoveryPending(false);
      setProductError(null);

      trackPaywallEvent("restore_completed", { surface });
      toast({
        title: "Purchases restored",
        description: entitlement
          ? "Your App Store purchases have been restored successfully."
          : "No active subscriptions found.",
      });
      return Boolean(entitlement);
    } catch (error) {
      if (!isCurrentAccount()) return false;
      const message = getErrorMessage(error);
      trackPaywallEvent("restore_failed", { surface, message });
      toast({
        title: "Restore failed",
        description: message,
        variant: "destructive",
      });
      return false;
    } finally {
      if (isCurrentAccount()) setLoading(false);
    }
  }, [hasCurrentLifetimeAccess, isCurrentAccount, restorePurchases, toast, verifyCompletedTransaction]);

  const handleManageSubscriptions = useCallback(async () => {
    if (!isCurrentAccount()) return;
    if (!isIAPAvailable()) {
      toast({
        title: "Not Available",
        description: "Subscription management is only available in the iOS app",
        variant: "destructive",
      });
      return;
    }

    setManageLoading(true);
    try {
      await manageSubscriptions();
    } catch (error) {
      if (!isCurrentAccount()) return;
      toast({
        title: "Unable to open subscription management",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      if (isCurrentAccount()) setManageLoading(false);
    }
  }, [isCurrentAccount, manageSubscriptions, toast]);

  const handlePresentRevenueCatPaywall = useCallback(async (surface: string = "revenuecat_paywall") => {
    if (hasCurrentLifetimeAccess()) return true;
    if (!isIAPAvailable()) {
      toast({
        title: "Not Available",
        description: "RevenueCat Paywalls are only available in the native iOS app",
        variant: "destructive",
      });
      return false;
    }

    if (!user?.id) {
      toast({
        title: "Sign in required",
        description: "Please sign in before purchasing Cosmiq.",
        variant: "destructive",
      });
      return false;
    }
    if (!isCurrentAccount()) return false;
    if (activationRecoveryPending) {
      toast({ title: "Check your existing purchase", description: productError ?? ACTIVATION_RECOVERY_MESSAGE });
      return false;
    }
    if (accessLoading || accessError) {
      toast({ title: "Check your existing access", description: "Your subscription status is still unresolved. Try again or use Restore Purchases before opening checkout." });
      return false;
    }

    setLoading(true);
    setProductError(null);
    try {
      trackPaywallEvent("paywall_viewed", { surface, hasOfferCode });
      const purchasedOrRestored = await presentPaywallIfNeeded();
      if (!isCurrentAccount()) return false;
      let paywallRecoveryResult: ExistingSubscriptionRecoveryResult = "not_found";
      if (purchasedOrRestored) {
        setActivationRecoveryPending(true);
        try {
          // The callback may still hold the pre-checkout transaction until React renders.
          paywallRecoveryResult = await recoverExistingSubscription(surface, {
            showSuccessToast: false,
            refreshEntitlement: true,
          });
        } catch (recoveryError) {
          if (!isCurrentAccount()) return false;
          paywallRecoveryResult = "verification_failed";
          setProductError(ACTIVATION_RECOVERY_MESSAGE);
          toast({ title: "Finishing subscription activation", description: ACTIVATION_RECOVERY_MESSAGE });
          const message = getErrorMessage(recoveryError);
          console.warn("[Subscriptions] Hosted RevenueCat paywall purchase sync failed", {
            surface,
            message,
          });
          trackPaywallEvent("purchase_recovery_failed", {
            surface,
            hasOfferCode,
            message,
          });
        }
      }
      if (!isCurrentAccount()) return false;
      if (purchasedOrRestored && paywallRecoveryResult === "not_found") {
        setProductError(ACTIVATION_RECOVERY_MESSAGE);
        toast({ title: "Finishing subscription activation", description: ACTIVATION_RECOVERY_MESSAGE });
      }
      await invalidateSubscriptionState();
      if (!isCurrentAccount()) return false;

      if (purchasedOrRestored && paywallRecoveryResult === "verified") {
        toast({
          title: "Cosmiq unlocked",
          description: "Cosmiq is now active on your account.",
        });
      }

      return purchasedOrRestored && paywallRecoveryResult === "verified";
    } catch (error) {
      if (!isCurrentAccount()) return false;
      const message = getErrorMessage(error);
      trackPaywallEvent("purchase_failed", { surface, hasOfferCode, message });
      setProductError(message);
      toast({
        title: "Unable to show paywall",
        description: message,
        variant: "destructive",
      });
      return false;
    } finally {
      if (isCurrentAccount()) setLoading(false);
    }
  }, [
    hasCurrentLifetimeAccess,
    accessError,
    accessLoading,
    activationRecoveryPending,
    hasOfferCode,
    invalidateSubscriptionState,
    isCurrentAccount,
    presentPaywallIfNeeded,
    productError,
    recoverExistingSubscription,
    toast,
    user?.id,
  ]);

  const handlePresentCustomerCenter = useCallback(async () => {
    if (!isCurrentAccount()) return;
    if (!isIAPAvailable()) {
      toast({
        title: "Not Available",
        description: "Customer Center is only available in the native iOS app",
        variant: "destructive",
      });
      return;
    }

    setManageLoading(true);
    try {
      await presentCustomerCenter();
      if (!isCurrentAccount()) return;
      await invalidateSubscriptionState();
    } catch (error) {
      if (!isCurrentAccount()) return;
      toast({
        title: "Unable to open Customer Center",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      if (isCurrentAccount()) setManageLoading(false);
    }
  }, [invalidateSubscriptionState, isCurrentAccount, presentCustomerCenter, toast]);

  return {
    handlePurchase,
    handleRestore,
    handleManageSubscriptions,
    handlePresentRevenueCatPaywall,
    handlePresentCustomerCenter,
    handleRecoverExistingSubscription: recoverExistingSubscription,
    loading,
    manageLoading,
    recoveringExistingSubscription,
    activationRecoveryPending: hasLifetimeAccess ? false : activationRecoveryPending,
    isAvailable,
    products,
    productsLoading,
    productError: hasLifetimeAccess ? null : effectiveProductError,
    hasLoadedProducts,
    reloadProducts,
    hasOfferCode,
    activeYearlyOffer,
    hasAppliedReferralCode,
    appliedReferralCode,
  };
}

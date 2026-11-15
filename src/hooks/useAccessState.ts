import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { queryKeys } from "@/lib/queryKeys";
import { useAuth } from "./useAuth";
import { useStoreKit } from "./useStoreKit";
import {
  buildLocalSubscriptionAccessState,
  clearLocalSubscriptionAccess,
  getLocalSubscriptionActivationGraceEnd,
  readFreshLocalSubscriptionAccess,
  readLocalSubscriptionAccess,
  rememberRejectedLocalSubscriptionTransaction,
  storeKitTransactionMatchesUser,
} from "@/utils/localSubscriptionAccess";
import { parseFunctionInvokeError, type ParsedFunctionInvokeError } from "@/utils/supabaseFunctionErrors";
import type { AccessState } from "@/types/access";

export type { AccessSource, AccessState } from "@/types/access";

const DEFAULT_ACCESS_STATE: AccessState = {
  has_access: false,
  access_source: "none",
  trial_ends_at: null,
  subscribed: false,
};
const APPLE_BINDING_CONFLICT_CODE = "APPLE_BINDING_CONFLICT";
const APPLE_BINDING_MISSING_CODE = "APPLE_BINDING_MISSING";
const ACCESS_RECOVERY_RETRY_DELAYS_MS = [0, 5_000, 30_000, 120_000] as const;

function isInactiveSubscriptionAccessState(accessState: AccessState | null | undefined): boolean {
  return accessState?.access_source === "subscription" && !accessState.subscribed;
}

function isHardSubscriptionDenial(accessState: AccessState | null | undefined): boolean {
  return Boolean(isInactiveSubscriptionAccessState(accessState) && !accessState?.has_access &&
    ["cancelled", "revoked", "refunded"].includes(accessState?.status ?? ""));
}

function isNeutralNoAccessState(accessState: AccessState | null | undefined): boolean {
  return Boolean(
    accessState &&
      accessState.access_source === "none" &&
      !accessState.has_access &&
      !accessState.subscribed,
  );
}

function isNewerActivationThanExpiredSubscription(
  activation: AccessState | null,
  backend: AccessState | null | undefined,
): boolean {
  // A just-completed repurchase can race the previous period's backend row.
  // Only bridge an already-expired period, never a revocation or unknown denial.
  if (!activation || !backend || backend.status !== "expired") return false;
  const backendEnd = Date.parse(backend.subscription_end ?? "");
  const activationEnd = Date.parse(activation.subscription_end ?? "");
  return Number.isFinite(backendEnd) && backendEnd <= Date.now() &&
    Number.isFinite(activationEnd) && activationEnd > Date.now() && activationEnd > backendEnd;
}

function canRetryAccessRecovery(parsed: ParsedFunctionInvokeError): boolean {
  if (parsed.code === APPLE_BINDING_MISSING_CODE) return true;
  if (parsed.category === "network" || parsed.category === "relay") return true;
  if (typeof parsed.status === "number" && parsed.status >= 500) return true;

  return false;
}

export function useAccessState() {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const ownerRef = useRef({ userId: user?.id, generation: 0 });
  if (ownerRef.current.userId !== user?.id) {
    ownerRef.current = { userId: user?.id, generation: ownerRef.current.generation + 1 };
  }
  const ownerGeneration = ownerRef.current.generation;
  const [sessionRejectedTransactionKey, setSessionRejectedTransactionKey] = useState<string | null>(null);
  const [recoveryAttempt, setRecoveryAttempt] = useState(0);
  const [accessClock, recheckAccessClock] = useState(0);
  const recoveryTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const {
    activePlan: storeKitPlan,
    currentEntitlement,
    entitlementError,
    isLoading: storeKitLoading,
    refreshEntitlement,
  } = useStoreKit();

  const currentStoreKitAccessState = useMemo<AccessState | null>(() => {
    if (
      currentEntitlement?.transactionId &&
      `${user?.id}:${currentEntitlement.transactionId}` === sessionRejectedTransactionKey
    ) {
      return null;
    }

    return buildLocalSubscriptionAccessState(currentEntitlement, user?.id, storeKitPlan, {
      trustCurrentSession: true,
    });
  }, [currentEntitlement, sessionRejectedTransactionKey, storeKitPlan, user?.id, accessClock]);

  const rememberedLocalAccessState = readLocalSubscriptionAccess(user?.id);
  const freshLocalActivationAccessState = readFreshLocalSubscriptionAccess(user?.id);
  const activationGraceEndsAt = getLocalSubscriptionActivationGraceEnd(user?.id);

  const hasDifferentUserStoreKitEntitlement = Boolean(
    currentEntitlement && !storeKitTransactionMatchesUser(currentEntitlement, user?.id),
  );
  const canUseFreshLocalActivationAccess = Boolean(
    freshLocalActivationAccessState &&
    !hasDifferentUserStoreKitEntitlement &&
    !currentEntitlement?.revocationDate &&
    !currentEntitlement?.cancelled &&
    !currentEntitlement?.pending,
  );
  const hasContradictoryStoreKitEntitlement = Boolean(
    currentEntitlement &&
    (
      hasDifferentUserStoreKitEntitlement ||
      (!storeKitLoading && !currentStoreKitAccessState && !canUseFreshLocalActivationAccess)
    ),
  );
  const canUseRememberedLocalAccess = Boolean(
    rememberedLocalAccessState &&
    !hasContradictoryStoreKitEntitlement &&
    (storeKitLoading || entitlementError),
  );

  const query = useQuery({
    queryKey: user ? queryKeys.access.detail(user.id) : queryKeys.access.all,
    queryFn: async (): Promise<AccessState> => {
      if (!user) return DEFAULT_ACCESS_STATE;
      const assertCurrentOwner = () => {
        if (ownerRef.current.userId !== user.id || ownerRef.current.generation !== ownerGeneration) {
          throw new Error("Subscription check belongs to an earlier account session.");
        }
      };
      assertCurrentOwner();

      try {
        const { data, error } = await supabase.functions.invoke("check-apple-subscription");
        assertCurrentOwner();
        if (error) throw error;

        if (!data || typeof data.has_access !== "boolean" || typeof data.subscribed !== "boolean") {
          throw new Error("Subscription status could not be confirmed.");
        }
        const response = {
          ...DEFAULT_ACCESS_STATE,
          ...((data ?? {}) as Partial<AccessState>),
        };

        return response;
      } catch (error) {
        assertCurrentOwner();
        // An unavailable recheck cannot erase an already-confirmed refund.
        if (isHardSubscriptionDenial(queryClient.getQueryData(queryKeys.access.detail(user.id)))) throw error;
        const localAccessState = currentStoreKitAccessState ??
          (canUseFreshLocalActivationAccess ? readFreshLocalSubscriptionAccess(user.id) : null) ??
          (canUseRememberedLocalAccess ? readLocalSubscriptionAccess(user.id) : null);
        if (localAccessState && Date.parse(localAccessState.subscription_end ?? "") > Date.now()) {
          return localAccessState;
        }
        throw error;
      }
    },
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
    refetchInterval: false,
  });

  const backendSubscriptionEnd = query.data?.access_source === "trial"
    ? query.data.trial_ends_at ?? query.data.subscription_end
    : query.data?.subscription_end;
  const expiredBackendSnapshot = Boolean(query.data?.has_access && backendSubscriptionEnd &&
    Date.parse(backendSubscriptionEnd) <= Date.now());
  const unsupportedPendingSnapshot = query.data?.verification_pending === true &&
    !currentStoreKitAccessState && !canUseFreshLocalActivationAccess && !canUseRememberedLocalAccess;
  // A cached active response is only evidence for the period it described.
  // A fresh StoreKit renewal can bridge/reconcile a stale previous period.
  const backendAccessState = expiredBackendSnapshot
    ? { ...query.data!, has_access: false, subscribed: false, status: "expired" }
    : unsupportedPendingSnapshot ? DEFAULT_ACCESS_STATE : query.data;
  useEffect(() => {
    const deadlines = [
      activationGraceEndsAt,
      Date.parse(currentEntitlement?.expirationDate ?? ""),
      Date.parse(backendSubscriptionEnd ?? ""),
    ].filter((value): value is number => value !== null && Number.isFinite(value) && value > Date.now());
    if (deadlines.length === 0) return;
    const timer = setTimeout(() => {
      recheckAccessClock((version) => version + 1);
      void query.refetch();
    }, Math.min(Math.min(...deadlines) - Date.now() + 1, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [activationGraceEndsAt, currentEntitlement?.expirationDate, backendSubscriptionEnd, query.refetch, user?.id, accessClock]);

  const backendHasInactiveSubscriptionAccess = isInactiveSubscriptionAccessState(backendAccessState);
  const backendHasHardDenial = isHardSubscriptionDenial(backendAccessState);
  const renderableStoreKitAccess = backendHasHardDenial ? null : currentStoreKitAccessState;
  const backendHasNeutralNoAccess = isNeutralNoAccessState(backendAccessState);
  const backendHasRecoverableNoAccess = backendHasNeutralNoAccess || backendHasInactiveSubscriptionAccess ||
    query.data?.verification_pending === true || query.isError;
  const hasNewerLocalActivation = canUseFreshLocalActivationAccess &&
    isNewerActivationThanExpiredSubscription(freshLocalActivationAccessState, backendAccessState);
  const canUseFreshLocalActivationAccessForRender =
    canUseFreshLocalActivationAccess && (!backendHasInactiveSubscriptionAccess || hasNewerLocalActivation);
  const canUseRememberedLocalAccessForRender =
    canUseRememberedLocalAccess && !backendHasInactiveSubscriptionAccess;
  const graceAccessState =
    backendHasRecoverableNoAccess
      ? renderableStoreKitAccess ??
        ((backendHasNeutralNoAccess || hasNewerLocalActivation) && canUseFreshLocalActivationAccessForRender ? freshLocalActivationAccessState : null) ??
        (backendHasNeutralNoAccess && canUseRememberedLocalAccessForRender ? rememberedLocalAccessState : null)
      : null;
  const accessState =
    graceAccessState ??
    backendAccessState ??
    renderableStoreKitAccess ??
    (canUseFreshLocalActivationAccessForRender ? freshLocalActivationAccessState : null) ??
    (canUseRememberedLocalAccessForRender ? rememberedLocalAccessState : null) ??
    DEFAULT_ACCESS_STATE;
  const waitingForStoreKitFallback =
    !!user &&
    !backendAccessState?.subscribed &&
    !currentStoreKitAccessState &&
    !canUseFreshLocalActivationAccessForRender &&
    !canUseRememberedLocalAccessForRender &&
    storeKitLoading;
  useEffect(() => {
    return () => {
      recoveryTimersRef.current.forEach((timer) => clearTimeout(timer));
      recoveryTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!user?.id || !backendHasInactiveSubscriptionAccess || hasNewerLocalActivation) return;
    clearLocalSubscriptionAccess(user.id);
  }, [backendHasInactiveSubscriptionAccess, hasNewerLocalActivation, user?.id]);

  useEffect(() => {
    if (!user?.id || !backendHasRecoverableNoAccess || !currentStoreKitAccessState) return;

    const transactionId = currentEntitlement?.transactionId?.trim();
    if (!transactionId) return;

    // StoreKit refreshes can return a new object for the same transaction.
    // Effect cleanup cancels the old cycle; the replacement must be allowed
    // to schedule again rather than being permanently blocked by its ID.
    recoveryTimersRef.current.forEach((timer) => clearTimeout(timer));
    recoveryTimersRef.current = [];
    let cancelled = false;
    const isCurrentOwner = () => !cancelled && ownerRef.current.userId === user.id &&
      ownerRef.current.generation === ownerGeneration;

    const rejectLocalAccess = async () => {
      if (!isCurrentOwner()) return;
      const latest = queryClient.getQueryData<AccessState>(queryKeys.access.detail(user.id));
      if (latest?.has_access && latest.access_source === "manual" && !latest.verification_pending) return;
      clearLocalSubscriptionAccess(user.id);
      rememberRejectedLocalSubscriptionTransaction(user.id, currentEntitlement);
      setSessionRejectedTransactionKey(`${user.id}:${transactionId}`);
      queryClient.setQueryData(queryKeys.access.detail(user.id), DEFAULT_ACCESS_STATE);
      await queryClient.invalidateQueries({ queryKey: queryKeys.access.detail(user.id) });
    };

    ACCESS_RECOVERY_RETRY_DELAYS_MS.forEach((delayMs) => {
      const timer = setTimeout(() => {
        void (async () => {
          if (!isCurrentOwner()) return;

          const { data, error } = await supabase.functions.invoke("verify-apple-receipt", {
            body: { transactionId },
          }).catch((error: unknown) => ({ data: null, error }));

          if (!isCurrentOwner()) return;

          const verification = data as { success?: boolean; subscription?: { has_access?: boolean }; error?: unknown } | null;
          if (!error && verification?.success === true && verification.subscription?.has_access === true) {
            recoveryTimersRef.current.forEach((pendingTimer) => clearTimeout(pendingTimer));
            recoveryTimersRef.current = [];
            await queryClient.invalidateQueries({ queryKey: queryKeys.access.detail(user.id) });
            if (!isCurrentOwner()) return;
            // A video request may have arrived before the verified Apple access
            // reached the server. Recheck those durable jobs after reconciliation.
            await queryClient.invalidateQueries({ queryKey: ["companion-video-preparation", user.id] });
            return;
          }

          const parsed = await parseFunctionInvokeError(
            error ?? new Error(String((data as { error?: unknown })?.error ?? "Subscription verification failed")),
          );

          if (!isCurrentOwner()) return;

          if (parsed.code === APPLE_BINDING_CONFLICT_CODE) {
            recoveryTimersRef.current.forEach((pendingTimer) => clearTimeout(pendingTimer));
            recoveryTimersRef.current = [];
            await rejectLocalAccess();
            return;
          }

          if (!canRetryAccessRecovery(parsed)) {
            recoveryTimersRef.current.forEach((pendingTimer) => clearTimeout(pendingTimer));
            recoveryTimersRef.current = [];
          }
        })();
      }, delayMs);

      recoveryTimersRef.current.push(timer);
    });

    return () => {
      cancelled = true;
      recoveryTimersRef.current.forEach((timer) => clearTimeout(timer));
      recoveryTimersRef.current = [];
    };
  }, [
    backendHasRecoverableNoAccess,
    currentEntitlement,
    currentStoreKitAccessState,
    queryClient,
    recoveryAttempt,
    ownerGeneration,
    user?.id,
  ]);

  const refetch = useCallback(async () => {
    setRecoveryAttempt((attempt) => attempt + 1);
    await Promise.all([query.refetch(), refreshEntitlement?.()]);
  }, [query.refetch, refreshEntitlement]);

  const entitlementEnd = Date.parse(accessState.subscription_end ?? accessState.trial_ends_at ?? "");
  const accessValidUntil = Number.isFinite(entitlementEnd)
    ? Math.min(entitlementEnd, accessState.verification_pending && !renderableStoreKitAccess
      ? activationGraceEndsAt ?? Date.now() : Infinity)
    : null;

  return {
    accessState,
    accessValidUntil,
    isLoading: authLoading ||
      (!!user && (
        query.isLoading ||
        (query.isFetching && !accessState.has_access && (expiredBackendSnapshot || unsupportedPendingSnapshot)) ||
        waitingForStoreKitFallback
      )),
    // A failed check is unknown, not proof that the customer needs to buy again.
    error: accessState.has_access || backendHasHardDenial ? null : query.error ?? (
      entitlementError ? new Error("App Store access could not be confirmed.") : null
    ),
    refetch,
  };
}

import { useCallback, useSyncExternalStore } from "react";
import { useProfile } from "./useProfile";
import { useAccessState } from "./useAccessState";
import { getGuidedTutorialLocalProgressKey, GUIDED_TUTORIAL_PROGRESS_CHANGED_EVENT, GUIDED_TUTORIAL_VERSION } from "@/utils/guidedTutorial";

export type AccessSource = 'subscription' | 'promo_code' | 'trial' | 'manual' | 'none';
export type AccessGateReason = 'none' | 'pre_trial_signup' | 'trial_expired';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const readLocalTutorial = (profileId: unknown): string | null => {
  if (typeof window === "undefined" || typeof profileId !== "string" || !profileId) return null;
  try {
    return window.localStorage?.getItem?.(getGuidedTutorialLocalProgressKey(profileId)) ?? null;
  } catch {
    return null;
  }
};

interface AccessStatus {
  /** Includes the limited onboarding/tutorial preview; never use for checkout. */
  hasAccess: boolean;
  /** Subscription, trial, promo or recovered Apple access; excludes tutorial preview. */
  hasEntitlement: boolean;
  /** True if user has an active paid subscription */
  isSubscribed: boolean;
  /** True if user is currently in their trial period */
  isInTrial: boolean;
  /** True if trial has expired (and not subscribed) */
  trialExpired: boolean;
  /** Days remaining in trial (0 if expired or subscribed) */
  trialDaysRemaining: number;
  /** Source of current access */
  accessSource: AccessSource;
  /** Why access is currently blocked */
  gateReason: AccessGateReason;
  /** Trial end date */
  trialEndsAt: Date | null;
  /** Loading state */
  loading: boolean;
  /** The deadline for retaining this decision during a background check. */
  accessValidUntil?: number | null;
  error?: boolean;
  retry?: () => Promise<void>;
}

export function useAccessStatus(): AccessStatus {
  const { profile, loading: profileLoading, refetch: refetchProfile } = useProfile();
  const { accessState, accessValidUntil, isLoading: accessLoading, error: accessError, refetch: refetchAccess } = useAccessState();
  const isSubscribed = accessState.subscribed;
  const subscribeToTutorial = useCallback((onChange: () => void) => {
    window.addEventListener(GUIDED_TUTORIAL_PROGRESS_CHANGED_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(GUIDED_TUTORIAL_PROGRESS_CHANGED_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);
  const readTutorialSnapshot = useCallback(() => readLocalTutorial(profile?.id), [profile?.id]);
  const localTutorialRaw = useSyncExternalStore(subscribeToTutorial, readTutorialSnapshot, () => null);

  const loading = profileLoading || accessLoading;

  // Entitlement checks fail closed while they are unresolved. ProtectedRoute can
  // keep a previously resolved decision for the same user during background
  // refreshes, but a new session must never inherit optimistic access.
  if (loading) {
    return {
      hasAccess: false,
      hasEntitlement: false,
      isSubscribed: false,
      isInTrial: false,
      trialExpired: false,
      trialDaysRemaining: 0,
      accessSource: 'none' as AccessSource,
      gateReason: 'none' as AccessGateReason,
      trialEndsAt: null,
      loading: true,
      accessValidUntil,
    };
  }

  // Profile data is part of the access decision. A missing profile must not
  // become an implicit entitlement.
  if ((!profile || accessError) && !accessState.has_access) {
    return {
      hasAccess: false,
      hasEntitlement: false,
      isSubscribed,
      isInTrial: false,
      trialExpired: false,
      trialDaysRemaining: 0,
      accessSource: isSubscribed ? 'subscription' : 'none',
      gateReason: 'none' as AccessGateReason,
      trialEndsAt: null,
      loading: false,
      error: true,
      accessValidUntil,
      retry: async () => { await Promise.all([refetchProfile(), refetchAccess()]); },
    };
  }

  const onboarding = isRecord(profile?.onboarding_data) ? profile.onboarding_data : {};
  const remoteTutorial = isRecord(onboarding.guided_tutorial) ? onboarding.guided_tutorial : {};
  let localTutorial: Record<string, unknown> = {};
  try {
    const parsed: unknown = localTutorialRaw ? JSON.parse(localTutorialRaw) : null;
    if (isRecord(parsed)) localTutorial = parsed;
  } catch { /* An unreadable tutorial record cannot grant preview access. */ }
  const tutorialEnded = [remoteTutorial, localTutorial].some(
    (progress) => progress.completed === true || progress.dismissed === true,
  );
  const tutorialInProgress = !tutorialEnded && onboarding.walkthrough_completed === true &&
    [remoteTutorial, localTutorial].some(
      (progress) => progress.version === GUIDED_TUTORIAL_VERSION && progress.eligible === true,
    );
  // Only the actual tutorial can bypass checkout. Missing/legacy progress and
  // Skip/Finish must not silently become an unlimited trial.
  const canPreview = !tutorialEnded && (profile?.onboarding_completed === false || tutorialInProgress);

  const trialEndsAt = accessState.trial_ends_at ? new Date(accessState.trial_ends_at) : null;

  const now = new Date();
  const isInTrial = accessState.access_source === "trial" && accessState.has_access;
  const trialExpired = !isSubscribed && !accessState.has_access && Boolean(trialEndsAt && now > trialEndsAt);

  let trialDaysRemaining = 0;
  if (isInTrial && trialEndsAt) {
    const msRemaining = trialEndsAt.getTime() - now.getTime();
    trialDaysRemaining = Math.max(0, Math.ceil(msRemaining / (1000 * 60 * 60 * 24)));
  }

  // Completing the tutorial should only expose the trial CTA when there is no
  // verified entitlement. An active App Store trial is access, even though it
  // is not yet a paid subscription.
  const needsPreTrialSignup = !accessState.has_access && !canPreview;

  let hasAccess = true;
  let accessSource: AccessSource = 'none';
  let gateReason: AccessGateReason = 'none';

  if (isSubscribed && accessState.has_access) {
    accessSource = accessState.access_source;
    hasAccess = true;
  } else if (trialExpired || (!accessState.has_access && accessState.access_source === 'subscription')) {
    hasAccess = false;
    gateReason = 'trial_expired';
  } else if (needsPreTrialSignup) {
    hasAccess = false;
    gateReason = 'pre_trial_signup';
  } else if (accessState.has_access) {
    accessSource = accessState.access_source;
    hasAccess = true;
  }

  return {
    hasAccess,
    hasEntitlement: accessState.has_access,
    isSubscribed,
    isInTrial: isInTrial && !isSubscribed,
    trialExpired: trialExpired && !isSubscribed,
    trialDaysRemaining: isSubscribed ? 0 : trialDaysRemaining,
    accessSource,
    gateReason,
    trialEndsAt,
    loading: false,
    accessValidUntil,
  };
}

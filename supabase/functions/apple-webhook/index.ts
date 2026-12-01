import { firstPaid } from "../_shared/creatorPilotFirstPaid.mjs";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { AppStoreServerAPIClient, Environment, GetTransactionHistoryVersion, SignedDataVerifier } from "npm:@apple/app-store-server-library@3.1.0";
import { Buffer } from "node:buffer";
import { upsertAccountEntitlement } from "../_shared/accountEntitlements.ts";
import { getCorsHeaders, handleCors } from "../_shared/cors.ts";
import {
  fetchAppleTransactionBinding,
  getPriceCents,
  getDiscountedYearlyOfferId,
  isDiscountedYearlyOffer,
  resolvePlanFromProduct,
  upsertSubscription,
} from "../_shared/appleSubscriptions.ts";
import { normalizeAppAccountToken } from "../_shared/appleServerAPI.ts";
import {
  markAffiliateConversionAudit,
} from "../_shared/referralState.ts";
import { createOrUpdateWinWinKitUser } from "../_shared/winwinkit.ts";

const defaultAppleBundleId = "com.darrylgraham.revolution";
function notificationVerifier() {
  const configured = Deno.env.get("APPLE_NOTIFICATION_ENVIRONMENT");
  if (configured !== Environment.PRODUCTION && configured !== Environment.SANDBOX) {
    throw new Error("Configure a dedicated Apple notification environment");
  }
  const root = Deno.env.get("APPLE_ROOT_CA_DER_BASE64");
  if (!root) throw new Error("Apple root certificate is missing");
  const appId = configured === Environment.PRODUCTION ? Number(Deno.env.get("APPLE_APP_ID")) : undefined;
  if (configured === Environment.PRODUCTION && (!Number.isSafeInteger(appId) || !appId)) {
    throw new Error("Production Apple app ID is missing");
  }
  return new SignedDataVerifier([Buffer.from(root, "base64")], true, configured,
    Deno.env.get("APPLE_IOS_BUNDLE_ID") || defaultAppleBundleId, appId);
}

/**
 * Apple Server-to-Server Notification Webhook
 * 
 * This endpoint handles automatic notifications from Apple about subscription events:
 * - Renewals
 * - Cancellations
 * - Billing issues
 * - Refunds
 * - Plan changes
 * 
 * Setup in App Store Connect:
 * 1. Go to App Information > App Store Server Notifications
 * 2. Add this URL as webhook endpoint
 * 3. Apple will send POST requests for subscription events
 * 
 * SECURITY NOTE: Apple webhooks don't send Origin headers, so CORS is permissive.
 * The handler verifies the App Store notification and its nested transaction.
 */

// Notification types from Apple
enum NotificationType {
  INITIAL_BUY = "INITIAL_BUY",
  SUBSCRIBED = "SUBSCRIBED",
  DID_RENEW = "DID_RENEW",
  DID_CHANGE_RENEWAL_STATUS = "DID_CHANGE_RENEWAL_STATUS",
  DID_CHANGE_RENEWAL_PREF = "DID_CHANGE_RENEWAL_PREF",
  DID_FAIL_TO_RENEW = "DID_FAIL_TO_RENEW",
  DID_RECOVER = "DID_RECOVER",
  CANCEL = "CANCEL",
  REFUND = "REFUND",
  RENEWAL_EXTENDED = "RENEWAL_EXTENDED",
  REVOKE = "REVOKE",
  PRICE_INCREASE_CONSENT = "PRICE_INCREASE_CONSENT",
}

enum NotificationSubtype {
  INITIAL_BUY = "INITIAL_BUY",
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return handleCors(req);
  }

  try {
    // Create Supabase client with service role for server operations
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const payload = await req.json();
    
    console.log("Received Apple notification:", {
      type: payload.notification_type ?? payload?.notificationType,
      timestamp: new Date().toISOString(),
    });

    let notificationContext;
    try {
      notificationContext = await buildNotificationContext(payload);
    } catch (verificationError) {
      console.error("Apple webhook signature verification failed:", verificationError);
      return new Response("Invalid signature", {
        status: 401,
        headers: getCorsHeaders(req),
      });
    }

    const { notificationType, notificationSubtype, latestReceiptInfo, autoRenewStatus, transactionInfo, environment } = notificationContext;
    
    if (!latestReceiptInfo) {
      console.error("No receipt info in notification");
      return new Response("No receipt info", { status: 400 });
    }

    // Extract subscription details
    const originalTransactionId = latestReceiptInfo.original_transaction_id;
    const latestTransactionId = latestReceiptInfo.transaction_id ?? originalTransactionId;
    const productId = latestReceiptInfo.product_id;
    const expiresDateMs = latestReceiptInfo.expires_date_ms;
    const purchaseDateMs = latestReceiptInfo.purchase_date_ms;
    const cancellationDateMs = latestReceiptInfo.cancellation_date_ms;
    const appAccountToken = normalizeAppAccountToken(
      typeof transactionInfo?.appAccountToken === "string" ? transactionInfo.appAccountToken : null,
    );

    const binding = await fetchAppleTransactionBinding(supabaseClient, originalTransactionId)
      .catch((bindingError) => {
        console.error("Error fetching Apple transaction binding:", bindingError);
        return null;
      });

    const userId = binding?.bound_user_id ?? appAccountToken;

    if (!userId) {
      console.log(
        "No user binding found for transaction:",
        originalTransactionId,
        "- waiting for verified app-account restore",
      );
      return new Response("Account binding pending", {
        status: 503, 
        headers: getCorsHeaders(req),
      });
    }

    // Determine plan from product ID
    const plan = resolvePlanFromProduct(productId);

    if (binding?.bound_user_id && appAccountToken && binding.bound_user_id !== appAccountToken) {
      return new Response("Account binding mismatch", { status: 409 });
    }
    const pilotEvents = ["INITIAL_BUY", "SUBSCRIBED", "DID_RENEW", "DID_RECOVER", "REFUND", "REFUND_REVERSED"];
    const pilot = pilotEvents.includes(notificationType ?? "") &&
      await reconcileCreatorPilot(supabaseClient, userId, originalTransactionId, environment);

    // Process notification based on type
    switch (notificationType) {
      case NotificationType.INITIAL_BUY:
      case NotificationType.SUBSCRIBED:
        // First-time subscription - handle activation AND referral payout
        await handleActivation(
          supabaseClient,
          userId,
          latestTransactionId,
          originalTransactionId,
          appAccountToken,
          productId,
          typeof transactionInfo?.offerIdentifier === "string" ? transactionInfo.offerIdentifier : null,
          typeof transactionInfo?.offerType === "number" ? transactionInfo.offerType : null,
          expiresDateMs,
          purchaseDateMs,
          environment,
        );
        if (!pilot && (notificationType === NotificationType.INITIAL_BUY || notificationSubtype === NotificationSubtype.INITIAL_BUY)) {
          await createReferralPayout(
            supabaseClient,
            userId,
            originalTransactionId,
            plan,
            productId,
            typeof transactionInfo?.offerIdentifier === "string" ? transactionInfo.offerIdentifier : null,
            typeof transactionInfo?.offerType === "number" ? transactionInfo.offerType : null,
          );
        }
        break;
        
      case NotificationType.DID_RENEW:
      case NotificationType.DID_RECOVER:
        // Subscription renewed or recovered
        await handleActivation(
          supabaseClient,
          userId,
          latestTransactionId,
          originalTransactionId,
          appAccountToken,
          productId,
          typeof transactionInfo?.offerIdentifier === "string" ? transactionInfo.offerIdentifier : null,
          typeof transactionInfo?.offerType === "number" ? transactionInfo.offerType : null,
          expiresDateMs,
          purchaseDateMs,
          environment,
        );
        break;

      case NotificationType.DID_CHANGE_RENEWAL_STATUS: {
        // User enabled/disabled auto-renewal
        const willRenew = normalizeAutoRenewStatus(autoRenewStatus);
        await handleRenewalStatusChange(
          supabaseClient,
          userId,
          willRenew,
          expiresDateMs
        );
        break;
      }

      case NotificationType.DID_CHANGE_RENEWAL_PREF:
        // User changed plan (e.g., monthly to yearly)
        await handlePlanChange(
          supabaseClient,
          userId,
          plan,
          expiresDateMs
        );
        break;

      case NotificationType.DID_FAIL_TO_RENEW:
        // Billing issue - mark as past_due
        await handleBillingIssue(
          supabaseClient,
          userId,
          expiresDateMs
        );
        break;

      case NotificationType.CANCEL:
      case NotificationType.REVOKE:
        // User cancelled or subscription revoked
        await handleCancellation(
          supabaseClient,
          userId,
          cancellationDateMs || Date.now().toString(),
          expiresDateMs
        );
        break;

      case NotificationType.REFUND:
        // Payment refunded - revoke access
        await handleRefund(
          supabaseClient,
          userId,
          latestTransactionId
        );
        break;

      default:
        console.log("Unhandled notification type:", notificationType);
    }

    // Return 200 to acknowledge receipt
    return new Response("OK", {
      status: 200,
      headers: getCorsHeaders(req),
    });

  } catch (error) {
    console.error("Error processing Apple notification:", error);
    
    return new Response("Retry notification", {
      status: 503,
      headers: getCorsHeaders(req),
    });
  }
});

async function handleActivation(
  supabase: any,
  userId: string,
  transactionId: string,
  originalTransactionId: string,
  appAccountToken: string | null,
  productId: string,
  offerIdentifier: string | null,
  offerType: number | null,
  expiresDateMs: string,
  purchaseDateMs: string,
  environment?: string,
) {
  const expiresDate = new Date(parseInt(expiresDateMs));
  const purchaseDate = new Date(parseInt(purchaseDateMs));
  const normalizedPlan = resolvePlanFromProduct(productId);

  await upsertSubscription(supabase, {
    userId,
    transactionId,
    originalTransactionId,
    productId,
    offerIdentifier,
    offerType,
    appAccountToken,
    plan: normalizedPlan,
    expiresAt: expiresDate,
    purchaseDate,
    cancellationDate: null,
    environment,
    source: "webhook",
  });

  console.log(`Activated subscription for user ${userId}`);
  await syncWinWinKitPremiumStatus(supabase, userId, true);
}

async function syncWinWinKitPremiumStatus(
  supabase: any,
  userId: string,
  isPremium: boolean,
) {
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("created_at, email")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  await createOrUpdateWinWinKitUser({
    appUserId: userId,
    firstSeenAt: profile?.created_at ?? new Date().toISOString(),
    isPremium,
    metadata: profile?.email ? { email: profile.email } : undefined,
  });
}

type AppleJWSPayload = Record<string, unknown>;

async function buildNotificationContext(body: { signedPayload?: unknown }) {
  if (typeof body?.signedPayload !== "string") throw new Error("Missing signed Apple notification");
  const verifier = notificationVerifier();
  const envelope = await verifier.verifyAndDecodeNotification(body.signedPayload);
  const data = envelope.data;
  const transaction = data?.signedTransactionInfo
    ? await verifier.verifyAndDecodeTransaction(data.signedTransactionInfo) : null;
  const renewal = data?.signedRenewalInfo
    ? await verifier.verifyAndDecodeRenewalInfo(data.signedRenewalInfo) : null;
  const transactionInfo = transaction ? { ...transaction } : null;
  return {
    notificationType: envelope.notificationType as NotificationType | undefined,
    notificationSubtype: envelope.subtype as NotificationSubtype | undefined,
    latestReceiptInfo: transactionInfo ? convertTransactionToLegacyShape(transactionInfo) : null,
    autoRenewStatus: renewal?.autoRenewStatus,
    transactionInfo,
    environment: data?.environment,
  };
}

function convertTransactionToLegacyShape(transactionInfo: AppleJWSPayload) {
  return {
    original_transaction_id: transactionInfo.originalTransactionId ?? transactionInfo.transactionId,
    transaction_id: transactionInfo.transactionId,
    product_id: transactionInfo.productId,
    expires_date_ms: normalizeMillis(transactionInfo.expiresDate ?? transactionInfo.expiresDateMs),
    purchase_date_ms: normalizeMillis(transactionInfo.purchaseDate ?? transactionInfo.purchaseDateMs),
    cancellation_date_ms: normalizeMillis(transactionInfo.revocationDate ?? transactionInfo.revocationDateMs),
  };
}

function normalizeMillis(value: unknown) {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === "number") {
    return value.toString();
  }
  if (typeof value === "string") {
    return value;
  }
  return undefined;
}

function normalizeAutoRenewStatus(value: unknown) {
  if (value === undefined || value === null) {
    return false;
  }
  if (typeof value === "boolean") {
    return value;
  }
  const normalized = String(value).toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "on";
}

async function handleRenewalStatusChange(
  supabase: any,
  userId: string,
  willRenew: boolean,
  expiresDateMs: string
) {
  const expiresDate = new Date(parseInt(expiresDateMs));

  await supabase.from("subscriptions").update({
    status: willRenew ? "active" : "cancelled",
    cancel_at: willRenew ? null : expiresDate.toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("user_id", userId);

  await upsertAccountEntitlement(supabase, {
    user_id: userId,
    source: "subscription",
    status: willRenew ? "active" : "cancelled",
    is_active: expiresDate > new Date(),
    ends_at: expiresDate.toISOString(),
    metadata: {
      billing_provider: "storekit2",
      billing_source_of_truth: "storekit2_transaction",
      webhook_event: "renewal_status_change",
    },
  });

  console.log(`Renewal status changed for user ${userId}: ${willRenew ? "enabled" : "disabled"}`);
}

async function handlePlanChange(
  supabase: any,
  userId: string,
  newPlan: string,
  expiresDateMs: string
) {
  const expiresDate = new Date(parseInt(expiresDateMs));

  await supabase.from("subscriptions").update({
    plan: newPlan,
    current_period_end: expiresDate.toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("user_id", userId);

  await upsertAccountEntitlement(supabase, {
    user_id: userId,
    source: "subscription",
    plan: newPlan,
    ends_at: expiresDate.toISOString(),
    metadata: {
      billing_provider: "storekit2",
      billing_source_of_truth: "storekit2_transaction",
      webhook_event: "plan_change",
    },
  });

  console.log(`Plan changed for user ${userId} to ${newPlan}`);
  await syncWinWinKitPremiumStatus(supabase, userId, true);
}

async function handleBillingIssue(
  supabase: any,
  userId: string,
  expiresDateMs: string
) {
  const expiresDate = new Date(parseInt(expiresDateMs));

  await supabase.from("subscriptions").update({
    status: "past_due",
    current_period_end: expiresDate.toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("user_id", userId);

  await upsertAccountEntitlement(supabase, {
    user_id: userId,
    source: "subscription",
    status: "past_due",
    is_active: expiresDate > new Date(),
    ends_at: expiresDate.toISOString(),
    metadata: {
      billing_provider: "storekit2",
      billing_source_of_truth: "storekit2_transaction",
      webhook_event: "billing_issue",
    },
  });

  console.log(`Billing issue for user ${userId}`);
  await syncWinWinKitPremiumStatus(supabase, userId, expiresDate > new Date());
}

async function handleCancellation(
  supabase: any,
  userId: string,
  cancellationDateMs: string,
  expiresDateMs: string
) {
  const cancellationDate = new Date(parseInt(cancellationDateMs));
  const expiresDate = new Date(parseInt(expiresDateMs));

  await supabase.from("subscriptions").update({
    status: "cancelled",
    cancelled_at: cancellationDate.toISOString(),
    cancel_at: expiresDate.toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("user_id", userId);

  const isStillActive = expiresDate > new Date();

  await upsertAccountEntitlement(supabase, {
    user_id: userId,
    source: "subscription",
    status: "cancelled",
    is_active: isStillActive,
    ends_at: expiresDate.toISOString(),
    metadata: {
      billing_provider: "storekit2",
      billing_source_of_truth: "storekit2_transaction",
      webhook_event: "cancellation",
      cancelled_at: cancellationDate.toISOString(),
    },
  });

  console.log(`Subscription cancelled for user ${userId}, expires ${expiresDate.toISOString()}`);
  await syncWinWinKitPremiumStatus(supabase, userId, isStillActive);
}

async function handleRefund(
  supabase: any,
  userId: string,
  transactionId: string
) {
  // Immediately revoke access
  await supabase.from("subscriptions").update({
    status: "cancelled",
    cancelled_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("user_id", userId);

  await upsertAccountEntitlement(supabase, {
    user_id: userId,
    source: "subscription",
    status: "cancelled",
    is_active: false,
    ends_at: new Date().toISOString(),
    metadata: {
      billing_provider: "storekit2",
      billing_source_of_truth: "storekit2_transaction",
      webhook_event: "refund",
      refunded_transaction_id: transactionId,
    },
  });

  // Mark payment as refunded
  await supabase.from("payment_history").update({
    status: "refunded",
  }).eq("stripe_payment_intent_id", transactionId);

  console.log(`Refund processed for user ${userId}`);
  await syncWinWinKitPremiumStatus(supabase, userId, false);
}

async function reconcileCreatorPilot(db: any, userId: string, originalTransactionId: string, env?: string) {
  const { data: previous, error: priorError } = await db.from("creator_pilot_commissions")
    .select("code_id").eq("referee_id", userId).maybeSingle();
  if (priorError) throw priorError;
  let codeId = previous?.code_id;
  if (!codeId) {
    const { data: profile, error } = await db.from("profiles").select("referred_by_code").eq("id", userId).maybeSingle();
    if (error) throw error;
    if (!profile?.referred_by_code) return false;
    const { data: code, error: queryError } = await db.from("referral_codes")
      .select("id, creator_pilot_codes!inner(code_id)").eq("code", profile.referred_by_code).maybeSingle();
    if (queryError) throw queryError;
    if (!code) return false;
    codeId = code.id;
  }
  // Sandbox earnings are only written to a specifically configured staging project.
  const projectUrl = Deno.env.get("SUPABASE_URL");
  if (env === Environment.SANDBOX && (!projectUrl || projectUrl !== Deno.env.get("CREATOR_PILOT_SANDBOX_PROJECT_URL"))) return true;
  if (env !== Environment.SANDBOX && env !== Environment.PRODUCTION) throw new Error("Unknown Apple environment");
  const required = (name: string) => {
    const value = Deno.env.get(name);
    if (!value) throw new Error("Missing " + name);
    return value;
  };
  const bundleId = required("APPLE_IOS_BUNDLE_ID");
  const api = new AppStoreServerAPIClient(required("APPLE_PRIVATE_KEY"), required("APPLE_KEY_ID"), required("APPLE_ISSUER_ID"), bundleId, env);
  const verifier = notificationVerifier();
  const transactions = [];
  const seen = new Set<string>();
  let revision: string | null = null;
  do {
    const page = await api.getTransactionHistory(originalTransactionId, revision, {}, GetTransactionHistoryVersion.V2);
    for (const token of page.signedTransactions ?? []) {
      const tx = await verifier.verifyAndDecodeTransaction(token);
      if (tx.originalTransactionId === originalTransactionId) transactions.push(tx);
    }
    if (!page.hasMore) break;
    if (!page.revision || seen.has(page.revision)) throw new Error("Incomplete Apple history");
    revision = page.revision;
    seen.add(revision);
  } while (true);
  const products = new Map([
    ["cosmiq_premium_monthly","monthly"], ["com.darrylgraham.revolution.monthly","monthly"],
    ["cosmiq_premium_yearly","yearly"], ["com.darrylgraham.revolution.yearly","yearly"],
  ]);
  const award = firstPaid(transactions, { accountToken: userId, originalTransactionId, environment: env, bundleId, products });
  if (!award) return true;
  const start = transactions.find(tx => tx.transactionId === originalTransactionId)?.purchaseDate;
  if (start == null) throw new Error("Missing original purchase date");
  const { error } = await db.rpc("apply_creator_pilot_commission", {
    p_user: userId, p_code: codeId, p_tx: award.transactionId, p_plan: award.plan,
    p_amount_cents: award.grossCommissionCents, p_refunded: award.refunded,
    p_signed_at: award.signedDate, p_subscription_started_at: new Date(start).toISOString(),
  });
  if (error) throw error;
  return true;
}

async function createReferralPayout(
  supabase: any,
  userId: string,
  transactionId: string,
  plan: string,
  productId?: string | null,
  offerIdentifier?: string | null,
  offerType?: number | null,
) {
  // Check if user was referred by someone using referral code
  const { data: profile } = await supabase
    .from("profiles")
    .select("referred_by_code, email")
    .eq("id", userId)
    .single();

  if (!profile?.referred_by_code) {
    console.log(`User ${userId} was not referred, no payout created`);
    return;
  }

  const referralCode = profile.referred_by_code;

  // Find the referral_code record with owner info
  const { data: codeData } = await supabase
    .from("referral_codes")
    .select("id, owner_type, owner_user_id, affiliate_provider, is_active, apple_offer_code_status, apple_offer_code_expires_at")
    .eq("code", referralCode)
    .single();

  if (!codeData) {
    console.error(`Referral code ${referralCode} not found`);
    return;
  }

  const isProviderLinkedAffiliate = codeData.affiliate_provider === "winwinkit";
  const isAppleOfferCodeEligible = Boolean(
    codeData.is_active &&
    codeData.apple_offer_code_status === "active" &&
    (!codeData.apple_offer_code_expires_at || codeData.apple_offer_code_expires_at >= new Date().toISOString().slice(0, 10)),
  );
  const hasDiscountedYearlyOffer = plan === "yearly" && isDiscountedYearlyOffer({
    offerIdentifier,
    offerType,
  });

  if (isProviderLinkedAffiliate && !isAppleOfferCodeEligible) {
    console.log(`Skipping WinWinKit conversion audit for code ${referralCode} because the Apple custom offer code is not active`);
    return;
  }

  if (!hasDiscountedYearlyOffer) {
    console.log(`Skipping affiliate commission for code ${referralCode} because the yearly offer-code discount was not redeemed`);
    return;
  }

  if (isProviderLinkedAffiliate) {
    const normalizedOfferIdentifier = offerIdentifier?.trim() || getDiscountedYearlyOfferId();
    const revenueCents = getPriceCents("yearly", {
      offerIdentifier: normalizedOfferIdentifier,
      offerType,
    });
    const commissionCents = Math.round(revenueCents * 0.2);

    await markAffiliateConversionAudit({
      supabase,
      referralCodeId: codeData.id,
      userId,
      sourceTransactionId: transactionId,
      sourceProductId: productId ?? "cosmiq_premium_yearly",
      appliedOfferId: normalizedOfferIdentifier,
      amountCents: revenueCents,
      commissionCents,
      metadata: {
        billing_source: "apple_webhook",
        user_email: profile.email ?? null,
      },
    });
    await syncWinWinKitPremiumStatus(supabase, userId, true);
    return;
  }

  const yearlyPriceCents = getPriceCents("yearly", { offerIdentifier, offerType });
  const payoutAmount = Number(((yearlyPriceCents / 100) * 0.2).toFixed(2));
  const payoutType = "first_year";

  // Check if payout already exists to avoid duplicates
  const { data: existingPayout } = await supabase
    .from("referral_payouts")
    .select("id")
    .eq("referral_code_id", codeData.id)
    .eq("referee_id", userId)
    .eq("payout_type", payoutType)
    .maybeSingle();

  if (existingPayout) {
    console.log(`Payout already exists for code ${referralCode}, referee ${userId}`);
    return;
  }

  // Create pending payout (include referrer_id if owner has a user account)
  const { error } = await supabase
    .from("referral_payouts")
    .insert({
      referral_code_id: codeData.id,
      referrer_id: codeData.owner_user_id || null,
      referee_id: userId,
      amount: payoutAmount,
      status: "pending",
      payout_type: payoutType,
      apple_transaction_id: transactionId,
      created_at: new Date().toISOString(),
    });

  if (error) {
    console.error(`Failed to create payout for code ${referralCode}:`, error);
    return;
  }
  
  console.log(`Created ${payoutType} payout of $${payoutAmount} for code ${referralCode} (${codeData.owner_type})`);

  // Auto-approve payouts when threshold is reached ($50 minimum)
  await autoApprovePayoutsIfThresholdReached(supabase, codeData.id, referralCode);
}

const MINIMUM_PAYOUT_THRESHOLD = 50.00;

async function autoApprovePayoutsIfThresholdReached(
  supabase: any,
  referralCodeId: string,
  referralCode: string
) {
  // Get total pending payouts for this referral code
  const { data: pendingPayouts, error } = await supabase
    .from("referral_payouts")
    .select("id, amount")
    .eq("referral_code_id", referralCodeId)
    .eq("status", "pending");

  if (error || !pendingPayouts) {
    console.error("Failed to fetch pending payouts:", error);
    return;
  }

  const totalPending = pendingPayouts.reduce((sum: number, p: { amount: number }) => sum + p.amount, 0);

  if (totalPending >= MINIMUM_PAYOUT_THRESHOLD) {
    // Auto-approve all pending payouts for this referral code
    const payoutIds = pendingPayouts.map((p: { id: string }) => p.id);
    
    const { error: updateError } = await supabase
      .from("referral_payouts")
      .update({ 
        status: "approved",
        admin_notes: "Auto-approved: threshold reached",
        updated_at: new Date().toISOString()
      })
      .in("id", payoutIds);

    if (updateError) {
      console.error("Failed to auto-approve payouts:", updateError);
    } else {
      console.log(`Auto-approved ${payoutIds.length} payouts ($${totalPending.toFixed(2)}) for code ${referralCode}`);
    }
  } else {
    console.log(`Total pending $${totalPending.toFixed(2)} for code ${referralCode} - below threshold ($${MINIMUM_PAYOUT_THRESHOLD})`);
  }
}


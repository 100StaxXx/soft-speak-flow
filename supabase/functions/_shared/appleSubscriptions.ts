import { normalizeAppAccountToken } from "./appleServerAPI.ts";
import { getCorsHeaders } from "./cors.ts";

type SupabaseClient = any;

type AppleReceiptInfo = {
  product_id?: string;
  original_transaction_id?: string;
  transaction_id?: string;
  expires_date_ms?: string;
  purchase_date_ms?: string;
  original_purchase_date_ms?: string;
  cancellation_date_ms?: string | null;
  cancellation_reason?: string | null;
  promotional_offer_id?: string | null;
  offer_code_ref_name?: string | null;
  offer_type?: string | number | null;
};

type AppleVerifyResponse = {
  status: number;
  environment?: string;
  latest_receipt_info?: AppleReceiptInfo[];
  receipt?: { [key: string]: unknown };
};

type SubscriptionStatus =
  | "active"
  | "trialing"
  | "cancelled"
  | "past_due"
  | "expired";

type SubscriptionUpsert = {
  userId: string;
  transactionId: string;
  originalTransactionId?: string;
  productId: string;
  offerIdentifier?: string | null;
  offerType?: number | null;
  appAccountToken?: string | null;
  allowCreateWithoutAppAccountToken?: boolean;
  plan: "monthly" | "yearly";
  expiresAt: Date;
  purchaseDate: Date;
  cancellationDate?: Date | null;
  environment?: string;
  source: "receipt" | "webhook";
  appleStatus?: number;
  appleSignedAt?: Date;
  appleVerifiedAt?: Date;
  willRenew?: boolean;
};

const PROD_VERIFY_URL = "https://buy.itunes.apple.com/verifyReceipt";
const SANDBOX_VERIFY_URL = "https://sandbox.itunes.apple.com/verifyReceipt";

// Preserve deployed accounting fallbacks; this repair does not change pricing.
const DEFAULT_MONTHLY_PRICE_CENTS = 899;
const DEFAULT_YEARLY_PRICE_CENTS = 4999;
const DEFAULT_DISCOUNTED_YEARLY_PRICE_CENTS = 2999;
const DEFAULT_GENESIS_YEARLY_PRICE_CENTS = 2999;
const DEFAULT_DISCOUNTED_YEARLY_OFFER_ID = "referrals";
const DEFAULT_GENESIS_YEARLY_OFFER_ID = "GENESIS";

export const APPLE_BINDING_CONFLICT_ERROR =
  "This purchase is already linked to another account.";
export const APPLE_BINDING_MISSING_ERROR =
  "This purchase is missing its app-account binding. Update the app and restore the purchase again.";
export const APPLE_UNSUPPORTED_PRODUCT_ERROR =
  "This Apple product is not configured as a premium subscription.";

export function getDiscountedYearlyOfferId() {
  return (
    Deno.env.get("APPLE_OFFER_CODE_IDENTIFIER")?.trim() ||
    Deno.env.get("APPLE_YEARLY_OFFER_CODE_ID")?.trim() ||
    Deno.env.get("APPLE_PROMO_OFFER_ID")?.trim() ||
    DEFAULT_DISCOUNTED_YEARLY_OFFER_ID
  );
}

export function getGenesisYearlyOfferId() {
  return (
    Deno.env.get("APPLE_GENESIS_OFFER_CODE_IDENTIFIER")?.trim() ||
    DEFAULT_GENESIS_YEARLY_OFFER_ID
  );
}

const sameOfferIdentifier = (left?: string | null, right?: string | null) =>
  Boolean(left?.trim() && right?.trim()) &&
  (left ?? "").trim().toLowerCase() === (right ?? "").trim().toLowerCase();

export function isReferralYearlyOffer(
  options?: { offerIdentifier?: string | null; offerType?: number | null },
) {
  return sameOfferIdentifier(options?.offerIdentifier, getDiscountedYearlyOfferId());
}

export function isGenesisYearlyOffer(
  options?: { offerIdentifier?: string | null; offerType?: number | null },
) {
  return sameOfferIdentifier(options?.offerIdentifier, getGenesisYearlyOfferId());
}

export function isDiscountedYearlyOffer(
  options?: { offerIdentifier?: string | null; offerType?: number | null },
) {
  return isReferralYearlyOffer(options) || isGenesisYearlyOffer(options);
}

export function getPriceCents(
  plan: "monthly" | "yearly",
  options?: { offerIdentifier?: string | null; offerType?: number | null },
) {
  const isDiscountedYearly = plan === "yearly" &&
    isDiscountedYearlyOffer(options);
  const isGenesisYearly = plan === "yearly" &&
    isGenesisYearlyOffer(options);

  const envValue = Deno.env.get(
    plan === "monthly"
      ? "APPLE_MONTHLY_PRICE_CENTS"
      : isGenesisYearly
      ? "APPLE_GENESIS_OFFER_CODE_YEARLY_PRICE_CENTS"
      : isDiscountedYearly
      ? "APPLE_OFFER_CODE_YEARLY_PRICE_CENTS"
      : "APPLE_YEARLY_PRICE_CENTS",
  );
  const parsed = envValue ? Number(envValue) : NaN;
  if (!Number.isFinite(parsed)) {
    if (plan === "monthly") return DEFAULT_MONTHLY_PRICE_CENTS;
    if (isGenesisYearly) return DEFAULT_GENESIS_YEARLY_PRICE_CENTS;
    return isDiscountedYearly
      ? DEFAULT_DISCOUNTED_YEARLY_PRICE_CENTS
      : DEFAULT_YEARLY_PRICE_CENTS;
  }
  return parsed;
}

function normalizeProductIds(envKey: string, defaults: string[]) {
  const envValue = Deno.env.get(envKey);
  if (!envValue) return defaults;
  return envValue
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

const monthlyProductIds = normalizeProductIds("APPLE_MONTHLY_PRODUCT_IDS", [
  "cosmiq_premium_monthly",
  "com.darrylgraham.revolution.monthly",
]);
const yearlyProductIds = normalizeProductIds("APPLE_YEARLY_PRODUCT_IDS", [
  "cosmiq_premium_yearly",
  "com.darrylgraham.revolution.yearly",
]);

export function resolvePlanFromProduct(
  productId: string | undefined,
): "monthly" | "yearly" {
  const normalized = (productId ?? "").toLowerCase();
  if (yearlyProductIds.some((id) => normalized === id.toLowerCase())) {
    return "yearly";
  }
  if (monthlyProductIds.some((id) => normalized === id.toLowerCase())) {
    return "monthly";
  }

  throw new Error(APPLE_UNSUPPORTED_PRODUCT_ERROR);
}

function parseAppleDate(value?: string | null) {
  if (!value) return null;
  const asNumber = Number(value);
  if (!Number.isFinite(asNumber)) return null;
  return new Date(asNumber);
}

function parseAppleOfferType(value?: string | number | null) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalizeOriginalTransactionId(
  originalTransactionId: string | null | undefined,
  fallbackTransactionId: string,
) {
  const normalized = originalTransactionId?.trim() ||
    fallbackTransactionId.trim();
  if (!normalized) {
    throw new Error("Missing original transaction identifier");
  }
  return normalized;
}

function normalizeUserId(userId: string) {
  return userId.trim().toLowerCase();
}

function metadataRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function isAdminTransferredBinding(
  existing: Record<string, unknown>,
  normalizedUserId: string,
  normalizedToken: string | null,
) {
  if (!normalizedToken || normalizedToken === normalizedUserId) return false;

  const metadata = metadataRecord(existing.metadata);
  const transfer = metadataRecord(metadata?.apple_binding_admin_transfer);
  if (!transfer) return false;

  const targetUserId = typeof transfer.target_user_id === "string"
    ? normalizeUserId(transfer.target_user_id)
    : null;
  const previousAppAccountToken = normalizeAppAccountToken(
    typeof transfer.previous_app_account_token === "string"
      ? transfer.previous_app_account_token
      : null,
  );
  const previousBoundUserId =
    typeof transfer.previous_bound_user_id === "string"
      ? normalizeUserId(transfer.previous_bound_user_id)
      : null;

  return targetUserId === normalizedUserId &&
    (previousAppAccountToken === normalizedToken ||
      previousBoundUserId === normalizedToken);
}

export function buildSubscriptionStatus(
  expiresAt: Date,
  cancelledAt?: Date | null,
  offerType?: number | null,
): SubscriptionStatus {
  if (cancelledAt && cancelledAt <= new Date()) return "cancelled";
  if (expiresAt <= new Date()) return "expired";
  if (offerType === 1) return "trialing";
  return "active";
}

function selectLatestReceipt(
  receiptInfo: AppleReceiptInfo[],
): AppleReceiptInfo | null {
  if (!Array.isArray(receiptInfo) || receiptInfo.length === 0) return null;
  return [...receiptInfo].sort((a, b) => {
    const aTime = Number(a.expires_date_ms ?? a.purchase_date_ms ?? 0);
    const bTime = Number(b.expires_date_ms ?? b.purchase_date_ms ?? 0);
    return bTime - aTime;
  })[0];
}

async function callAppleVerification(
  receipt: string,
  url: string,
): Promise<AppleVerifyResponse> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      "receipt-data": receipt,
      password: Deno.env.get("APPLE_SHARED_SECRET"),
      "exclude-old-transactions": true,
    }),
  });

  return await response.json();
}

export async function verifyReceiptWithApple(receipt: string) {
  if (!receipt) {
    throw new Error("Receipt data required");
  }

  const prodResult = await callAppleVerification(receipt, PROD_VERIFY_URL);
  if (prodResult.status === 0) {
    return {
      result: prodResult,
      environment: prodResult.environment ?? "Production",
    };
  }

  if (prodResult.status === 21007) {
    const sandboxResult = await callAppleVerification(
      receipt,
      SANDBOX_VERIFY_URL,
    );
    if (sandboxResult.status === 0) {
      return {
        result: sandboxResult,
        environment: sandboxResult.environment ?? "Sandbox",
      };
    }
    throw new Error(`Sandbox verification failed: ${sandboxResult.status}`);
  }

  throw new Error(`Receipt verification failed: ${prodResult.status}`);
}

export function extractLatestTransaction(verifyResult: AppleVerifyResponse) {
  const receiptInfo = verifyResult.latest_receipt_info ?? [];
  const latest = selectLatestReceipt(receiptInfo);
  if (!latest) return null;

  const expiresAt = parseAppleDate(latest.expires_date_ms);
  const purchaseDate = parseAppleDate(
    latest.purchase_date_ms ?? latest.original_purchase_date_ms,
  );

  if (!expiresAt || !purchaseDate) {
    return null;
  }

  return {
    productId: latest.product_id ?? "",
    transactionId: latest.transaction_id ?? latest.original_transaction_id ??
      "",
    originalTransactionId: latest.original_transaction_id ??
      latest.transaction_id ?? "",
    expiresAt,
    purchaseDate,
    cancellationDate: parseAppleDate(latest.cancellation_date_ms ?? undefined),
    offerIdentifier: latest.promotional_offer_id ?? latest.offer_code_ref_name ??
      null,
    offerType: parseAppleOfferType(latest.offer_type),
  };
}

export async function fetchAppleTransactionBinding(
  supabase: SupabaseClient,
  originalTransactionId: string,
) {
  const { data, error } = await supabase
    .from("apple_transaction_bindings")
    .select("*")
    .eq("original_transaction_id", originalTransactionId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function ensureAppleTransactionBinding(
  supabase: SupabaseClient,
  payload: {
    userId: string;
    transactionId: string;
    originalTransactionId?: string;
    productId: string;
    environment?: string;
    appAccountToken?: string | null;
    allowCreateWithoutAppAccountToken?: boolean;
    metadata?: Record<string, unknown>;
  },
) {
  const originalTransactionId = normalizeOriginalTransactionId(
    payload.originalTransactionId,
    payload.transactionId,
  );
  const normalizedUserId = normalizeUserId(payload.userId);
  const normalizedToken = normalizeAppAccountToken(payload.appAccountToken);

  const existing = await fetchAppleTransactionBinding(
    supabase,
    originalTransactionId,
  );
  if (existing) {
    const boundUserId = normalizeUserId(existing.bound_user_id);
    const boundToken = normalizeAppAccountToken(existing.app_account_token);
    const allowsAdminTransfer = isAdminTransferredBinding(
      existing,
      normalizedUserId,
      normalizedToken,
    );

    if (boundUserId !== normalizedUserId) {
      throw new Error(APPLE_BINDING_CONFLICT_ERROR);
    }
    if (existing.environment && payload.environment &&
      existing.environment.toLowerCase() !== payload.environment.toLowerCase()) {
      throw new Error("Apple subscription environment mismatch");
    }

    if (
      normalizedToken && normalizedToken !== normalizedUserId &&
      !allowsAdminTransfer
    ) {
      throw new Error(APPLE_BINDING_CONFLICT_ERROR);
    }

    if (
      normalizedToken &&
      boundToken &&
      boundToken !== normalizedToken &&
      normalizedToken !== normalizedUserId &&
      !allowsAdminTransfer
    ) {
      throw new Error(APPLE_BINDING_CONFLICT_ERROR);
    }

    // Existing bindings mutate only inside the owner-locked snapshot RPC.
    // A concurrent support transfer must not lose its audit/token metadata.
    return existing;
  }

  if (normalizedToken && normalizedToken !== normalizedUserId) {
    throw new Error(APPLE_BINDING_CONFLICT_ERROR);
  }

  if (!normalizedToken && !payload.allowCreateWithoutAppAccountToken) {
    throw new Error(APPLE_BINDING_MISSING_ERROR);
  }

  const insertPayload = {
    original_transaction_id: originalTransactionId,
    bound_user_id: payload.userId,
    app_account_token: normalizedToken,
    latest_transaction_id: payload.transactionId,
    product_id: payload.productId,
    environment: payload.environment ?? null,
    metadata: payload.metadata ?? {},
    last_verified_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("apple_transaction_bindings")
    .insert(insertPayload)
    .select("*")
    .single();

  if (error) {
    const concurrentBinding = await fetchAppleTransactionBinding(
      supabase,
      originalTransactionId,
    );
    if (
      concurrentBinding &&
      normalizeUserId(concurrentBinding.bound_user_id) === normalizedUserId
    ) {
      return concurrentBinding;
    }
    throw new Error(APPLE_BINDING_CONFLICT_ERROR);
  }

  return data;
}

export async function upsertSubscription(
  supabase: SupabaseClient,
  payload: SubscriptionUpsert,
) {
  if (resolvePlanFromProduct(payload.productId) !== payload.plan) throw new Error(APPLE_UNSUPPORTED_PRODUCT_ERROR);
  const originalTransactionId = normalizeOriginalTransactionId(
    payload.originalTransactionId,
    payload.transactionId,
  );

  await ensureAppleTransactionBinding(supabase, {
    userId: payload.userId,
    transactionId: payload.transactionId,
    originalTransactionId,
    productId: payload.productId,
    environment: payload.environment,
    appAccountToken: payload.appAccountToken,
    allowCreateWithoutAppAccountToken:
      payload.allowCreateWithoutAppAccountToken,
    metadata: {
      source: payload.source,
    },
  });

  const revoked = payload.appleStatus === 5 || Boolean(payload.cancellationDate);
  const expiresAt = revoked
    ? new Date(Math.min(payload.expiresAt.getTime(), payload.cancellationDate?.getTime() ?? Date.now(), Date.now()))
    : [2, 3].includes(payload.appleStatus ?? 0)
    ? new Date(Math.min(payload.expiresAt.getTime(), Date.now())) : payload.expiresAt;
  const status = revoked ? "cancelled" : payload.appleStatus === 2 ? "expired" : payload.appleStatus === 3 ? "past_due" :
    payload.willRenew === false && expiresAt > new Date() ? "cancelled" : buildSubscriptionStatus(
    expiresAt,
    payload.cancellationDate,
    payload.offerType,
  );
  const now = new Date().toISOString();
  const amountCents = getPriceCents(payload.plan, {
    offerIdentifier: payload.offerIdentifier,
    offerType: payload.offerType,
  });
  const paymentMetadata = {
    billing_provider: "storekit2",
    billing_source_of_truth: "storekit2_transaction",
    purchase_amount_cents: amountCents,
    product_id: payload.productId,
    offer_identifier: payload.offerIdentifier ?? null,
    offer_type: payload.offerType ?? null,
    original_transaction_id: originalTransactionId,
    environment: payload.environment ?? "unknown",
  };

  const { data: existingPayment, error: paymentLookupError } = await supabase
    .from("payment_history")
    .select("id, metadata")
    .eq("stripe_payment_intent_id", payload.transactionId)
    .maybeSingle();
  if (paymentLookupError) throw paymentLookupError;

  const { data: subscription, error: subscriptionError } = await supabase.rpc("persist_apple_subscription_snapshot", {
    p_snapshot: {
      user_id: payload.userId, original_transaction_id: originalTransactionId,
      transaction_id: payload.transactionId, product_id: payload.productId,
      plan: payload.plan, status, purchase_date: payload.purchaseDate.toISOString(),
      expires_at: expiresAt.toISOString(), cancelled_at: payload.cancellationDate?.toISOString() ?? null,
      environment: payload.environment ?? "Production", source: payload.source,
      apple_status: revoked ? 5 : payload.appleStatus ?? null,
      will_renew: payload.willRenew ?? null,
      signed_at: (payload.appleSignedAt ?? payload.purchaseDate).toISOString(),
      verified_at: (payload.appleVerifiedAt ?? new Date()).toISOString(),
      metadata: { ...paymentMetadata, source: payload.source },
    },
  });
  if (subscriptionError) throw subscriptionError;
  if (!subscription) throw new Error("Apple subscription snapshot was not saved");

  const updatePaymentMetadata = async (payment: { id: string; metadata: unknown }) => {
    // Do not overwrite status: another verified notification may already have
    // recorded a refund for this transaction while the snapshot was saved.
    const { error } = await supabase.from("payment_history").update({
      user_id: payload.userId,
      subscription_id: subscription?.id,
      apple_original_transaction_id: originalTransactionId,
      metadata: {
        ...metadataRecord(payment.metadata),
        ...paymentMetadata,
      },
      updated_at: now,
    }).eq("id", payment.id);
    if (error) throw error;
  };

  if (existingPayment) {
    await updatePaymentMetadata(existingPayment);
  } else {
    const { error } = await supabase.from("payment_history").insert({
      user_id: payload.userId,
      subscription_id: subscription?.id,
      stripe_payment_intent_id: payload.transactionId,
      stripe_invoice_id: payload.transactionId,
      apple_original_transaction_id: originalTransactionId,
      amount: amountCents,
      currency: "usd",
      status: status === "active" || (status === "cancelled" && !revoked) ? "succeeded" : "pending",
      created_at: payload.purchaseDate.toISOString(),
      updated_at: now,
      metadata: paymentMetadata,
    });
    if (error) {
      if (error.code !== "23505") throw error;
      // Separate notification UUIDs may save the same Apple transaction at once.
      // The existing unique intent index prevents duplicate payment records.
      const { data: concurrentPayment, error: concurrentLookupError } = await supabase
        .from("payment_history")
        .select("id, metadata")
        .eq("stripe_payment_intent_id", payload.transactionId)
        .maybeSingle();
      if (concurrentLookupError) throw concurrentLookupError;
      if (!concurrentPayment) throw error;
      await updatePaymentMetadata(concurrentPayment);
    }
  }

  return subscription;
}

export async function fetchSubscriptionForUser(
  supabase: SupabaseClient,
  userId: string,
) {
  const { data, error } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function fetchActivePromoAccessForUser(
  supabase: SupabaseClient,
  userId: string,
) {
  const { data, error } = await supabase
    .from("promo_code_redemptions")
    .select("granted_until")
    .eq("user_id", userId)
    .gt("granted_until", new Date().toISOString())
    .order("granted_until", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export function buildSubscriptionResponse(subscription: any) {
  if (!subscription) {
    return {
      has_access: false,
      access_source: "none" as const,
      trial_ends_at: null,
      subscribed: false,
    };
  }
  const expiresAt = subscription.current_period_end
    ? new Date(subscription.current_period_end)
    : null;
  const isActive = !!(
    expiresAt &&
    expiresAt > new Date() &&
    (subscription.status === "active" ||
      subscription.status === "trialing" ||
      subscription.status === "past_due" ||
      subscription.status === "cancelled")
  );

  return {
    has_access: isActive,
    access_source: "subscription" as const,
    trial_ends_at: subscription.trial_ends_at ?? null,
    subscribed: isActive,
    status: subscription.status as SubscriptionStatus,
    plan: subscription.plan as "monthly" | "yearly" | undefined,
    subscription_end: subscription.current_period_end,
  };
}

export function buildPromoSubscriptionResponse(grantedUntil: string | Date) {
  const expiresAt = grantedUntil instanceof Date
    ? grantedUntil.toISOString()
    : grantedUntil;

  return {
    has_access: true,
    access_source: "promo_code" as const,
    trial_ends_at: null,
    subscribed: true,
    status: "active" as SubscriptionStatus,
    plan: undefined,
    subscription_end: expiresAt,
    source: "promo_code",
  };
}

export function buildErrorResponse(
  req: Request,
  message: string,
  status = 400,
) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...getCorsHeaders(req),
    },
  });
}

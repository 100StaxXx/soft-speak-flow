import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import type {
  CustomerInfo,
  PurchasesEntitlementInfo,
  PurchasesOfferings,
  PurchasesPackage,
  PurchasesStoreProduct,
  PurchasesStoreTransaction,
} from "@revenuecat/purchases-capacitor";
import { isNativeIOS } from "@/utils/platformTargets";
import { useAuth } from "@/hooks/useAuth";
import {
  COSMIQ_PRO_ENTITLEMENT_ID,
  COSMIQ_PRO_ENTITLEMENT_NAME,
  REVENUECAT_IOS_API_KEY,
  REVENUECAT_PRODUCT_IDS,
  resolvePlanFromProductId,
} from "@/utils/appleIAP";
import { withTimeout } from "@/utils/asyncTimeout";
import type { StoreKitProduct, StoreKitTransaction } from "@/types/subscription";

const CUSTOMER_INFO_TIMEOUT_MS = 5000;
const REVENUECAT_PRODUCTS_TIMEOUT_MS = 8000;
const REVENUECAT_CONFIGURE_TIMEOUT_MS = 10000;
const REVENUECAT_PURCHASE_RECOVERY_TIMEOUT_MS = 8000;
const OFFER_CODE_ENTITLEMENT_POLL_DELAYS_MS = [0, 500, 1000, 1500];
const REVENUECAT_DEBUG = import.meta.env.VITE_REVENUECAT_DEBUG === "true";
const COSMIQ_PRO_ENTITLEMENT_ALIASES = [
  COSMIQ_PRO_ENTITLEMENT_ID,
  COSMIQ_PRO_ENTITLEMENT_NAME,
] as const;
const REVENUECAT_PAYWALL_ENTITLEMENT_ID = COSMIQ_PRO_ENTITLEMENT_NAME;

type RevenueCatModule = typeof import("@revenuecat/purchases-capacitor");
type RevenueCatUIModule = typeof import("@revenuecat/purchases-capacitor-ui");

let revenueCatModulePromise: Promise<RevenueCatModule> | null = null;
let revenueCatUIModulePromise: Promise<RevenueCatUIModule> | null = null;

function loadRevenueCat(): Promise<RevenueCatModule> {
  revenueCatModulePromise ??= import("@revenuecat/purchases-capacitor");
  return revenueCatModulePromise;
}

function loadRevenueCatUI(): Promise<RevenueCatUIModule> {
  revenueCatUIModulePromise ??= import("@revenuecat/purchases-capacitor-ui");
  return revenueCatUIModulePromise;
}

type RevenueCatPurchaseTransaction = PurchasesStoreTransaction & {
  productId?: string;
  revenueCatId?: string;
  purchaseDateMillis?: number;
};
type RevenueCatSubscriptionInfo = CustomerInfo["subscriptionsByProductIdentifier"][string];
type ActiveCosmiqSubscription = {
  productId: string;
  subscription: RevenueCatSubscriptionInfo;
};

type StoreKitPlan = "monthly" | "yearly";

type StoreKitContextValue = {
  isAvailable: boolean;
  isLoading: boolean;
  products: StoreKitProduct[];
  productsLoading: boolean;
  productsError: string | null;
  currentEntitlement: StoreKitTransaction | null;
  customerInfo: CustomerInfo | null;
  offerings: PurchasesOfferings | null;
  entitlementError: boolean;
  isPro: boolean;
  activePlan: StoreKitPlan | null;
  expirationDate: Date | null;
  purchase: (productId: string) => Promise<StoreKitTransaction | null>;
  redeemOfferCode: () => Promise<{ status: "presented"; entitlement: StoreKitTransaction | null }>;
  restorePurchases: () => Promise<StoreKitTransaction | null>;
  manageSubscriptions: () => Promise<void>;
  presentPaywall: () => Promise<boolean>;
  presentPaywallIfNeeded: () => Promise<boolean>;
  presentCustomerCenter: () => Promise<void>;
  recoverPurchases: () => Promise<StoreKitTransaction | null>;
  refreshEntitlement: () => Promise<void>;
  refreshProducts: () => Promise<StoreKitProduct[]>;
};

const StoreKitContext = createContext<StoreKitContextValue | undefined>(undefined);

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function parseSubscriptionPeriod(period: string | null): {
  subscriptionPeriodUnit?: number;
  subscriptionPeriodValue?: number;
} {
  if (!period) return {};

  const match = /^P(\d+)([DWMY])$/.exec(period);
  if (!match) return {};

  const value = Number(match[1]);
  if (!Number.isFinite(value)) return {};

  const unit = match[2] === "D"
    ? 0
    : match[2] === "W"
      ? 1
      : match[2] === "M"
        ? 2
        : 3;

  return {
    subscriptionPeriodUnit: unit,
    subscriptionPeriodValue: value,
  };
}

function revenueCatProductToStoreKitProduct(product: PurchasesStoreProduct): StoreKitProduct {
  return {
    identifier: product.identifier,
    displayName: product.title,
    description: product.description,
    displayPrice: product.priceString,
    price: product.price,
    type: product.productType,
    pricePerMonthString: product.pricePerMonthString,
    pricePerYearString: product.pricePerYearString,
    introductoryPrice: product.introPrice
      ? {
          price: product.introPrice.price,
          displayPrice: product.introPrice.priceString,
          cycles: product.introPrice.cycles,
          period: product.introPrice.period,
          periodUnit: product.introPrice.periodUnit,
          periodNumberOfUnits: product.introPrice.periodNumberOfUnits,
        }
      : null,
    ...parseSubscriptionPeriod(product.subscriptionPeriod),
  };
}

function mergeProducts(products: PurchasesStoreProduct[]): StoreKitProduct[] {
  const byIdentifier = new Map<string, PurchasesStoreProduct>();
  for (const product of products) {
    byIdentifier.set(product.identifier, product);
  }
  const configuredProductIds = new Set<string>(REVENUECAT_PRODUCT_IDS);

  const ordered = [
    ...REVENUECAT_PRODUCT_IDS
      .map((productId) => byIdentifier.get(productId))
      .filter((product): product is PurchasesStoreProduct => Boolean(product)),
    ...products.filter((product) => !configuredProductIds.has(product.identifier)),
  ];

  return ordered.map(revenueCatProductToStoreKitProduct);
}

function packagesFromOfferings(offerings: PurchasesOfferings | null): PurchasesPackage[] {
  if (!offerings) return [];

  const packages: PurchasesPackage[] = [];
  const seen = new Set<string>();
  const addPackage = (pkg: PurchasesPackage | null | undefined) => {
    if (!pkg || seen.has(`${pkg.presentedOfferingContext.offeringIdentifier}:${pkg.identifier}:${pkg.product.identifier}`)) {
      return;
    }
    seen.add(`${pkg.presentedOfferingContext.offeringIdentifier}:${pkg.identifier}:${pkg.product.identifier}`);
    packages.push(pkg);
  };

  offerings.current?.availablePackages.forEach(addPackage);
  Object.values(offerings.all).forEach((offering) => {
    offering.availablePackages.forEach(addPackage);
  });

  return packages;
}

function activeCosmiqProEntitlement(customerInfo: CustomerInfo | null): PurchasesEntitlementInfo | null {
  if (!customerInfo) return null;

  for (const entitlementId of COSMIQ_PRO_ENTITLEMENT_ALIASES) {
    const entitlement = customerInfo.entitlements.active[entitlementId];
    if (entitlement?.isActive) return entitlement;
  }

  return null;
}

function activeCosmiqProSubscription(
  customerInfo: CustomerInfo | null,
): ActiveCosmiqSubscription | null {
  const subscriptions = customerInfo?.subscriptionsByProductIdentifier;
  if (!subscriptions) return null;

  const activeProductIds = new Set(customerInfo.activeSubscriptions ?? []);
  const knownProductIds = new Set<string>(REVENUECAT_PRODUCT_IDS);
  const productIds = [
    ...REVENUECAT_PRODUCT_IDS,
    ...Object.keys(subscriptions).filter((productId) => (
      !knownProductIds.has(productId) && resolvePlanFromProductId(productId)
    )),
  ];

  for (const productId of productIds) {
    const subscription = subscriptions[productId];
    if (!subscription) continue;

    const expiresDate = subscription.expiresDate ? new Date(subscription.expiresDate) : null;
    const hasFutureExpiration = Boolean(
      expiresDate && !Number.isNaN(expiresDate.getTime()) && expiresDate > new Date(),
    );

    if (subscription.isActive || (activeProductIds.has(productId) && hasFutureExpiration)) {
      return {
        productId: subscription.productIdentifier ?? productId,
        subscription,
      };
    }
  }

  return null;
}

function transactionIdFor(
  entitlement: PurchasesEntitlementInfo,
  subscription: CustomerInfo["subscriptionsByProductIdentifier"][string] | undefined,
  transaction?: PurchasesStoreTransaction | null,
): string {
  return (
    transaction?.transactionIdentifier ||
    subscription?.storeTransactionId ||
    `${entitlement.productIdentifier}:${entitlement.latestPurchaseDateMillis}`
  );
}

function customerInfoToTransaction(
  customerInfo: CustomerInfo | null,
  transaction?: PurchasesStoreTransaction | null,
): StoreKitTransaction | null {
  const entitlement = activeCosmiqProEntitlement(customerInfo);
  if (!customerInfo || !entitlement) {
    return activeSubscriptionToTransaction(customerInfo, transaction);
  }

  const subscription = customerInfo.subscriptionsByProductIdentifier[entitlement.productIdentifier];
  const transactionId = transactionIdFor(entitlement, subscription, transaction);

  return {
    transactionId,
    originalTransactionId: subscription?.storeTransactionId ?? transactionId,
    productId: entitlement.productIdentifier,
    purchaseDate: entitlement.latestPurchaseDate ?? subscription?.purchaseDate ?? customerInfo.requestDate,
    expirationDate: entitlement.expirationDate ?? subscription?.expiresDate ?? undefined,
    revenueCatOriginalAppUserId: customerInfo.originalAppUserId,
    isSandbox: entitlement.isSandbox ?? subscription?.isSandbox,
  };
}

function hasUnexpiredSubscription(customerInfo: CustomerInfo | null): boolean {
  const transaction = customerInfoToTransaction(customerInfo);
  const expiration = transaction?.expirationDate && Date.parse(transaction.expirationDate);
  return Boolean(expiration && expiration > Date.now());
}

function activeSubscriptionToTransaction(
  customerInfo: CustomerInfo | null,
  transaction?: PurchasesStoreTransaction | null,
): StoreKitTransaction | null {
  const activeSubscription = activeCosmiqProSubscription(customerInfo);
  if (!customerInfo || !activeSubscription) return null;

  const { productId, subscription } = activeSubscription;
  const transactionId = transaction?.transactionIdentifier || subscription.storeTransactionId;
  if (!transactionId || !productId) return null;

  return {
    transactionId,
    originalTransactionId: subscription.storeTransactionId ?? transactionId,
    productId,
    purchaseDate: subscription.purchaseDate ?? customerInfo.requestDate,
    expirationDate: subscription.expiresDate ?? undefined,
    revenueCatOriginalAppUserId: customerInfo.originalAppUserId,
    isSandbox: subscription.isSandbox,
  };
}

function purchaseResultToTransaction(
  productIdentifier: string,
  customerInfo: CustomerInfo | null,
  transaction?: PurchasesStoreTransaction | null,
): StoreKitTransaction | null {
  const entitlementTransaction = customerInfoToTransaction(customerInfo, transaction);
  if (entitlementTransaction) return entitlementTransaction;

  if (!transaction) return null;

  const purchaseTransaction = transaction as RevenueCatPurchaseTransaction;
  const transactionId = purchaseTransaction.transactionIdentifier || purchaseTransaction.revenueCatId;
  const productId = purchaseTransaction.productIdentifier || purchaseTransaction.productId || productIdentifier;
  if (!transactionId || !productId) return null;

  return {
    transactionId,
    originalTransactionId: transactionId,
    productId,
    purchaseDate: purchaseTransaction.purchaseDate ?? customerInfo?.requestDate ?? new Date().toISOString(),
    revenueCatOriginalAppUserId: customerInfo?.originalAppUserId,
  };
}

function paywallSucceeded(result: string): boolean {
  return result === "PURCHASED" || result === "RESTORED";
}

function revenueCatErrorMessage(error: unknown): string {
  if (typeof error === "string" && error.trim()) return error;
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error !== null) {
    const maybeMessage = (error as { message?: unknown }).message;
    if (typeof maybeMessage === "string" && maybeMessage.trim()) return maybeMessage;
  }
  return "RevenueCat request failed";
}

export const StoreKitProvider = ({ children }: { children: ReactNode }) => {
  const { user, status } = useAuth();
  const isAvailable = Capacitor.isNativePlatform() && isNativeIOS();
  const [products, setProducts] = useState<StoreKitProduct[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo | null>(null);
  const [customerInfoUserId, setCustomerInfoUserId] = useState<string | null>(null);
  const [currentEntitlement, setCurrentEntitlement] = useState<StoreKitTransaction | null>(null);
  const [offerings, setOfferings] = useState<PurchasesOfferings | null>(null);
  const [entitlementLoading, setEntitlementLoading] = useState(false);
  const [entitlementError, setEntitlementError] = useState(false);
  const [isConfigured, setIsConfigured] = useState(false);
  const configuredAppUserIdRef = useRef<string | null>(null);
  const currentAppUserIdRef = useRef(user?.id);
  currentAppUserIdRef.current = user?.id;
  const configurationPromiseRef = useRef<Promise<void> | null>(null);
  const configurationUserIdRef = useRef<string | null>(null);
  const entitlementBootstrapUserIdRef = useRef<string | null>(null);
  const entitlementSyncAttemptUserIdRef = useRef<string | null>(null);
  const purchaseRecoveryPromiseRef = useRef<{
    userId: string | undefined;
    promise: Promise<StoreKitTransaction | null>;
  } | null>(null);
  const activeEntitlementRefreshesRef = useRef(0);
  const packagesRef = useRef<PurchasesPackage[]>([]);
  const storeProductsRef = useRef<Map<string, PurchasesStoreProduct>>(new Map());

  const applyCustomerInfo = useCallback((
    nextCustomerInfo: CustomerInfo | null,
    transaction?: PurchasesStoreTransaction | null,
  ) => {
    // Results and SDK listeners can arrive after sign-out/account switching.
    if (currentAppUserIdRef.current !== user?.id) return;
    setCustomerInfoUserId(user?.id ?? null);
    setCustomerInfo(nextCustomerInfo);
    setCurrentEntitlement(customerInfoToTransaction(nextCustomerInfo, transaction));
  }, [user?.id]);

  const ensureConfigured = useCallback(async () => {
    if (!isAvailable || status !== "authenticated" || !user?.id) {
      return false;
    }

    if (isConfigured && configuredAppUserIdRef.current === user.id) {
      return true;
    }

    if (configurationPromiseRef.current) {
      const configuringUserId = configurationUserIdRef.current;
      try {
        await configurationPromiseRef.current;
      } catch (error) {
        if (configuringUserId === user.id || currentAppUserIdRef.current !== user.id) throw error;
        // Failure configuring a departed account must not strand the new one.
      }
      if (currentAppUserIdRef.current !== user.id) return false;
      if (configuredAppUserIdRef.current === user.id) return true;
      // An old account's configuration finished while this account was waiting.
      // Continue below to log in the current user rather than abandoning bootstrap.
    }

    const appUserId = user.id;
    const configurationPromise = (async () => {
      const { LOG_LEVEL, Purchases, STOREKIT_VERSION } = await loadRevenueCat();

      if (!configuredAppUserIdRef.current) {
        await Purchases.setLogLevel({
          level: REVENUECAT_DEBUG ? LOG_LEVEL.DEBUG : LOG_LEVEL.ERROR,
        });
        await withTimeout(
          () => Purchases.configure({
            apiKey: REVENUECAT_IOS_API_KEY,
            appUserID: appUserId,
            storeKitVersion: STOREKIT_VERSION.STOREKIT_2,
          }),
          {
            timeoutMs: REVENUECAT_CONFIGURE_TIMEOUT_MS,
            operation: "RevenueCat configure",
            timeoutCode: "REVENUECAT_TIMEOUT",
          },
        );
      } else if (configuredAppUserIdRef.current !== appUserId) {
        await withTimeout(
          () => Purchases.logIn({ appUserID: appUserId }),
          {
            timeoutMs: REVENUECAT_CONFIGURE_TIMEOUT_MS,
            operation: "RevenueCat user switch",
            timeoutCode: "REVENUECAT_TIMEOUT",
          },
        );
      }

      configuredAppUserIdRef.current = appUserId;
    })();

    configurationPromiseRef.current = configurationPromise;
    configurationUserIdRef.current = appUserId;
    try {
      await configurationPromise;
      if (currentAppUserIdRef.current !== appUserId) return false;
      setIsConfigured(true);
      setEntitlementError(false);
      return true;
    } catch (error) {
      if (currentAppUserIdRef.current === appUserId) {
        setIsConfigured(false);
        setEntitlementError(true);
      }
      console.error("[RevenueCat] Configuration failed:", revenueCatErrorMessage(error));
      throw error;
    } finally {
      if (configurationPromiseRef.current === configurationPromise) {
        configurationPromiseRef.current = null;
        configurationUserIdRef.current = null;
      }
    }
  }, [isAvailable, isConfigured, status, user?.id]);

  const fetchCustomerInfo = useCallback(async (forceRefresh = false) => {
    if (currentAppUserIdRef.current !== user?.id) {
      throw new Error("The signed-in account changed during subscription refresh.");
    }
    const { Purchases } = await loadRevenueCat();
    const { customerInfo: nextCustomerInfo } = await withTimeout(
      async () => {
        if (forceRefresh) await Purchases.invalidateCustomerInfoCache();
        let result = await Purchases.getCustomerInfo();
        // getCustomerInfo may return the persisted five-minute SDK cache even
        // after an accelerated sandbox renewal. Never decide to show checkout
        // from a cached empty/expired snapshot; fetch once from RevenueCat first.
        if (!forceRefresh && !hasUnexpiredSubscription(result.customerInfo)) {
          await Purchases.invalidateCustomerInfoCache();
          result = await Purchases.getCustomerInfo();
        }
        return result;
      },
      {
        timeoutMs: CUSTOMER_INFO_TIMEOUT_MS,
        operation: "RevenueCat customer info refresh",
        timeoutCode: "REVENUECAT_TIMEOUT",
      },
    );
    if (currentAppUserIdRef.current !== user?.id) {
      throw new Error("The signed-in account changed during subscription refresh.");
    }
    applyCustomerInfo(nextCustomerInfo);
    return nextCustomerInfo;
  }, [applyCustomerInfo, user?.id]);

  const refreshProducts = useCallback(async () => {
    if (!isAvailable) return [];

    setProductsLoading(true);
    setProductsError(null);
    try {
      const configured = await ensureConfigured();
      if (!configured) return [];
      const { PRODUCT_CATEGORY, Purchases } = await loadRevenueCat();
      const [offeringsResult, productsResult] = await withTimeout(
        () => Promise.allSettled([
          Purchases.getOfferings(),
          Purchases.getProducts({
            productIdentifiers: [...REVENUECAT_PRODUCT_IDS],
            type: PRODUCT_CATEGORY.SUBSCRIPTION,
          }),
        ]),
        {
          timeoutMs: REVENUECAT_PRODUCTS_TIMEOUT_MS,
          operation: "RevenueCat offerings and products fetch",
          timeoutCode: "REVENUECAT_TIMEOUT",
        },
      );

      const nextOfferings = offeringsResult.status === "fulfilled" ? offeringsResult.value : null;
      if (offeringsResult.status === "rejected") {
        console.warn("[RevenueCat] Failed to load offerings; direct product lookup will still be used", {
          productIds: REVENUECAT_PRODUCT_IDS,
          platform: Capacitor.getPlatform(),
          error: offeringsResult.reason,
        });
      }

      if (productsResult.status === "rejected") {
        console.error("[RevenueCat] Failed to load products", {
          productIds: REVENUECAT_PRODUCT_IDS,
          platform: Capacitor.getPlatform(),
          error: productsResult.reason,
        });
      }

      setOfferings(nextOfferings);
      const offeringPackages = packagesFromOfferings(nextOfferings);
      packagesRef.current = offeringPackages;

      const packageProducts = offeringPackages.map((pkg) => pkg.product);
      const directProducts = productsResult.status === "fulfilled" ? productsResult.value.products : [];
      const allProducts = [...packageProducts, ...directProducts];
      storeProductsRef.current = new Map(allProducts.map((product) => [product.identifier, product]));

      const mappedProducts = mergeProducts(allProducts);
      try {
        const eligibility = await withTimeout(
          () => Purchases.checkTrialOrIntroductoryPriceEligibility({
            productIdentifiers: mappedProducts.map((product) => product.identifier),
          }),
          { timeoutMs: CUSTOMER_INFO_TIMEOUT_MS, operation: "Introductory offer eligibility", timeoutCode: "REVENUECAT_TIMEOUT" },
        );
        for (const product of mappedProducts) {
          product.introductoryOfferEligible = eligibility[product.identifier]?.status === 2;
        }
      } catch {
        // Unknown eligibility must use standard pricing; Apple owns the final offer.
        for (const product of mappedProducts) product.introductoryOfferEligible = false;
      }
      setProducts(mappedProducts);

      if (!mappedProducts.length) {
        console.warn("[RevenueCat] Product fetch returned no products", {
          productIds: REVENUECAT_PRODUCT_IDS,
          platform: Capacitor.getPlatform(),
        });
        setProductsError("No App Store products are available. Check your connection and try again.");
      }

      return mappedProducts;
    } catch (error) {
      console.error("[RevenueCat] Failed to load offerings/products", {
        productIds: REVENUECAT_PRODUCT_IDS,
        platform: Capacitor.getPlatform(),
        error,
      });
      setProducts([]);
      setProductsError("Cosmiq couldn't load App Store products. Check your connection and try again.");
      return [];
    } finally {
      setProductsLoading(false);
    }
  }, [ensureConfigured, isAvailable]);

  const refreshEntitlement = useCallback(async () => {
    if (!isAvailable) return;

    activeEntitlementRefreshesRef.current += 1;
    setEntitlementLoading(true);
    try {
      const configured = await ensureConfigured();
      if (!configured) return;
      const nextCustomerInfo = await fetchCustomerInfo();
      if (currentAppUserIdRef.current !== user?.id) return;

      // A TestFlight/App Store transaction can predate the current RevenueCat
      // app-user mapping. Reconcile StoreKit once per signed-in session when a
      // normal customer-info refresh is empty. syncPurchases is silent (unlike
      // restorePurchases) and lets existing subscribers avoid a false paywall.
      if (
        user?.id
        && !hasUnexpiredSubscription(nextCustomerInfo)
        && entitlementSyncAttemptUserIdRef.current !== user.id
      ) {
        entitlementSyncAttemptUserIdRef.current = user.id;
        try {
          const { Purchases } = await loadRevenueCat();
          await withTimeout(
            () => Purchases.syncPurchases(),
            {
              timeoutMs: REVENUECAT_PURCHASE_RECOVERY_TIMEOUT_MS,
              operation: "RevenueCat purchase sync",
              timeoutCode: "REVENUECAT_TIMEOUT",
            },
          );
          await fetchCustomerInfo(true);
        } catch (syncError) {
          console.warn("[RevenueCat] Silent existing-purchase sync failed", syncError);
          if (currentAppUserIdRef.current === user?.id) setEntitlementError(true);
          return;
        }
      }
      if (currentAppUserIdRef.current === user?.id) setEntitlementError(false);
    } catch (error) {
      if (currentAppUserIdRef.current === user?.id) setEntitlementError(true);
      console.error("[RevenueCat] Failed to get customer info:", error);
    } finally {
      activeEntitlementRefreshesRef.current -= 1;
      setEntitlementLoading(activeEntitlementRefreshesRef.current > 0);
    }
  }, [ensureConfigured, fetchCustomerInfo, isAvailable, user?.id]);

  useEffect(() => {
    if (!isAvailable) {
      entitlementBootstrapUserIdRef.current = null;
      entitlementSyncAttemptUserIdRef.current = null;
      setIsConfigured(false);
      setEntitlementLoading(false);
      setProductsError(null);
      return;
    }

    // A token refresh can temporarily report recovering for the same signed-in
    // user. Keep their known entitlement instead of clearing it mid-session.
    if (status === "recovering" && user?.id === configuredAppUserIdRef.current) return;

    if (status !== "authenticated" || !user?.id) {
      entitlementBootstrapUserIdRef.current = null;
      entitlementSyncAttemptUserIdRef.current = null;
      applyCustomerInfo(null);
      setIsConfigured(false);
      setEntitlementLoading(false);
      return;
    }

    if (configuredAppUserIdRef.current !== user.id) {
      entitlementBootstrapUserIdRef.current = null;
      entitlementSyncAttemptUserIdRef.current = null;
      applyCustomerInfo(null);
      setIsConfigured(false);
      setEntitlementLoading(false);
    }
  }, [applyCustomerInfo, isAvailable, status, user?.id]);

  useEffect(() => {
    if (!isAvailable || status !== "authenticated" || !user?.id) return;
    if (entitlementBootstrapUserIdRef.current === user.id) return;

    // Hydrate existing App Store/TestFlight entitlements as part of session
    // startup. Product loading alone does not fetch customer information, so
    // without this an already-subscribed user can be shown the trial paywall.
    entitlementBootstrapUserIdRef.current = user.id;
    void refreshEntitlement();
  }, [isAvailable, refreshEntitlement, status, user?.id]);

  useEffect(() => {
    if (!isAvailable || !isConfigured || configuredAppUserIdRef.current !== user?.id) return;

    let listenerId: string | null = null;
    let cancelled = false;

    void (async () => {
      const { Purchases } = await loadRevenueCat();
      return Purchases.addCustomerInfoUpdateListener((nextCustomerInfo) => {
        if (cancelled || currentAppUserIdRef.current !== user?.id || configuredAppUserIdRef.current !== user?.id) return;
        applyCustomerInfo(nextCustomerInfo);
        setEntitlementError(false);
      }).then((id) => {
        if (cancelled) {
          void Purchases.removeCustomerInfoUpdateListener({ listenerToRemove: id });
        } else {
          listenerId = id;
        }
      });
    })().catch((error) => {
      console.error("[RevenueCat] Failed to register customer info listener:", error);
    });

    return () => {
      cancelled = true;
      if (listenerId) {
        const idToRemove = listenerId;
        void loadRevenueCat().then(({ Purchases }) =>
          Purchases.removeCustomerInfoUpdateListener({ listenerToRemove: idToRemove }),
        );
      }
    };
  }, [applyCustomerInfo, isAvailable, isConfigured, user?.id]);

  useEffect(() => {
    if (!isAvailable || !isConfigured) return;

    let handle: { remove: () => Promise<void> } | null = null;

    void (async () => {
      handle = await CapacitorApp.addListener("appStateChange", ({ isActive }) => {
        if (!isActive) return;
        void refreshEntitlement();
        void refreshProducts();
      });
    })();

    return () => {
      void handle?.remove();
    };
  }, [isAvailable, isConfigured, refreshEntitlement, refreshProducts]);

  useEffect(() => {
    if (!isAvailable || !isConfigured || !currentEntitlement?.expirationDate) return;
    const remaining = Date.parse(currentEntitlement.expirationDate) - Date.now();
    if (!Number.isFinite(remaining) || remaining <= 0) return;

    // Refresh at renewal while the app remains open, not just on the next launch.
    // Chunk long waits to stay within the browser's signed 32-bit timer limit.
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const delay = Date.parse(currentEntitlement.expirationDate!) - Date.now();
      if (delay <= 0) {
        void refreshEntitlement();
        return;
      }
      timer = setTimeout(schedule, Math.min(delay, 2_147_483_647));
    };
    schedule();
    return () => clearTimeout(timer);
  }, [currentEntitlement?.expirationDate, isAvailable, isConfigured, refreshEntitlement]);

  const purchase = useCallback(async (productId: string): Promise<StoreKitTransaction | null> => {
    if (!isAvailable) return null;
    const configured = await ensureConfigured();
    if (!configured) return null;

    const { PRODUCT_CATEGORY, Purchases } = await loadRevenueCat();
    const packageToPurchase = packagesRef.current.find((pkg) => pkg.product.identifier === productId);
    let result;
    if (packageToPurchase) {
      result = await Purchases.purchasePackage({ aPackage: packageToPurchase });
    } else {
      const directProduct = storeProductsRef.current.get(productId) ?? (
        await Purchases.getProducts({
          productIdentifiers: [productId],
          type: PRODUCT_CATEGORY.SUBSCRIPTION,
        })
      ).products[0];

      if (!directProduct) {
        throw new Error(`RevenueCat product not found: ${productId}`);
      }

      result = await Purchases.purchaseStoreProduct({ product: directProduct });
    }

    applyCustomerInfo(result.customerInfo, result.transaction);
    if (currentAppUserIdRef.current !== user?.id) return null;
    setEntitlementError(false);
    return purchaseResultToTransaction(result.productIdentifier, result.customerInfo, result.transaction);
  }, [applyCustomerInfo, ensureConfigured, isAvailable, user?.id]);

  const redeemOfferCode = useCallback(async () => {
    if (!isAvailable) {
      throw new Error("Offer code redemption is only available after RevenueCat is configured on iOS.");
    }

    const configured = await ensureConfigured();
    if (!configured) {
      throw new Error("Offer code redemption is only available after RevenueCat is configured on iOS.");
    }

    const { Purchases } = await loadRevenueCat();
    await Purchases.presentCodeRedemptionSheet();
    await refreshProducts();

    let entitlement: StoreKitTransaction | null = null;
    for (const delay of OFFER_CODE_ENTITLEMENT_POLL_DELAYS_MS) {
      if (delay > 0) await wait(delay);

      const nextCustomerInfo = await fetchCustomerInfo(true);
      entitlement = customerInfoToTransaction(nextCustomerInfo);
      applyCustomerInfo(nextCustomerInfo);
      if (entitlement) break;
    }

    return {
      status: "presented" as const,
      entitlement,
    };
  }, [applyCustomerInfo, ensureConfigured, fetchCustomerInfo, isAvailable, refreshProducts]);

  const restorePurchasesHandler = useCallback(async (): Promise<StoreKitTransaction | null> => {
    if (!isAvailable) return null;
    const configured = await ensureConfigured();
    if (!configured) return null;

    const { Purchases } = await loadRevenueCat();
    const { customerInfo: restoredCustomerInfo } = await withTimeout(
      () => Purchases.restorePurchases(),
      {
        timeoutMs: REVENUECAT_PURCHASE_RECOVERY_TIMEOUT_MS,
        operation: "RevenueCat purchase restore",
        timeoutCode: "REVENUECAT_TIMEOUT",
      },
    );
    applyCustomerInfo(restoredCustomerInfo);
    if (currentAppUserIdRef.current !== user?.id) return null;
    setEntitlementError(false);
    return customerInfoToTransaction(restoredCustomerInfo);
  }, [applyCustomerInfo, ensureConfigured, isAvailable, user?.id]);

  const recoverPurchasesHandler = useCallback(async (): Promise<StoreKitTransaction | null> => {
    if (!isAvailable) return null;
    if (purchaseRecoveryPromiseRef.current && purchaseRecoveryPromiseRef.current.userId === user?.id) {
      return purchaseRecoveryPromiseRef.current.promise;
    }

    const recoveryPromise = (async (): Promise<StoreKitTransaction | null> => {
      activeEntitlementRefreshesRef.current += 1;
      setEntitlementLoading(true);
      try {
        const configured = await ensureConfigured();
        if (!configured) return null;
        const { Purchases } = await loadRevenueCat();

        try {
          await withTimeout(
            () => Purchases.syncPurchases(),
            {
              timeoutMs: REVENUECAT_PURCHASE_RECOVERY_TIMEOUT_MS,
              operation: "RevenueCat purchase sync",
              timeoutCode: "REVENUECAT_TIMEOUT",
            },
          );
          const syncedCustomerInfo = await fetchCustomerInfo(true);
          const syncedTransaction = customerInfoToTransaction(syncedCustomerInfo);
          if (syncedTransaction) {
            setEntitlementError(false);
            return syncedTransaction;
          }
        } catch (syncError) {
          if (currentAppUserIdRef.current !== user?.id) return null;
          console.warn("[RevenueCat] Existing purchase sync failed; trying restore purchases", syncError);
        }

        const { customerInfo: restoredCustomerInfo } = await withTimeout(
          () => Purchases.restorePurchases(),
          {
            timeoutMs: REVENUECAT_PURCHASE_RECOVERY_TIMEOUT_MS,
            operation: "RevenueCat purchase restore",
            timeoutCode: "REVENUECAT_TIMEOUT",
          },
        );
        applyCustomerInfo(restoredCustomerInfo);
        if (currentAppUserIdRef.current !== user?.id) return null;
        setEntitlementError(false);
        return customerInfoToTransaction(restoredCustomerInfo);
      } catch (error) {
        console.warn("[RevenueCat] Existing purchase recovery failed", error);
        return null;
      } finally {
        activeEntitlementRefreshesRef.current -= 1;
        setEntitlementLoading(activeEntitlementRefreshesRef.current > 0);
      }
    })();

    purchaseRecoveryPromiseRef.current = { userId: user?.id, promise: recoveryPromise };
    try {
      return await recoveryPromise;
    } finally {
      if (purchaseRecoveryPromiseRef.current?.promise === recoveryPromise) {
        purchaseRecoveryPromiseRef.current = null;
      }
    }
  }, [applyCustomerInfo, ensureConfigured, fetchCustomerInfo, isAvailable, user?.id]);

  const presentRevenueCatPaywall = useCallback(async (onlyIfNeeded: boolean): Promise<boolean> => {
    if (!isAvailable) return false;
    const configured = await ensureConfigured();
    if (!configured) return false;

    // Both entitlement identifiers (and supported legacy products) are accepted
    // by the app. The hosted UI only checks one identifier, so check all of them
    // against fresh customer information before opening another purchase sheet.
    if (onlyIfNeeded) {
      const latestCustomerInfo = await fetchCustomerInfo(true);
      if (hasUnexpiredSubscription(latestCustomerInfo)) return false;
    }

    const { RevenueCatUI } = await loadRevenueCatUI();
    const paywallResult = onlyIfNeeded
      ? await RevenueCatUI.presentPaywallIfNeeded({
        requiredEntitlementIdentifier: REVENUECAT_PAYWALL_ENTITLEMENT_ID,
      })
      : await RevenueCatUI.presentPaywall();

    if (paywallSucceeded(paywallResult.result)) {
      await refreshEntitlement();
      return true;
    }

    if (paywallResult.result === "NOT_PRESENTED") {
      await refreshEntitlement();
    }

    return false;
  }, [ensureConfigured, fetchCustomerInfo, isAvailable, refreshEntitlement]);

  const manageSubscriptionsHandler = useCallback(async () => {
    if (!isAvailable) return;
    const configured = await ensureConfigured();
    if (!configured) return;
    const { RevenueCatUI } = await loadRevenueCatUI();
    await RevenueCatUI.presentCustomerCenter();
    await refreshEntitlement();
  }, [ensureConfigured, isAvailable, refreshEntitlement]);

  const ownedCustomerInfo = customerInfoUserId === user?.id ? customerInfo : null;
  const ownedEntitlement = customerInfoUserId === user?.id ? currentEntitlement : null;
  const activeEntitlement = activeCosmiqProEntitlement(ownedCustomerInfo);
  const activePlan = resolvePlanFromProductId(ownedEntitlement?.productId);
  const isPro = Boolean(activeEntitlement?.isActive || ownedEntitlement);
  const expirationDate = ownedEntitlement?.expirationDate
    ? new Date(ownedEntitlement.expirationDate)
    : null;

  const value = useMemo<StoreKitContextValue>(() => ({
    isAvailable,
    isLoading: entitlementLoading || Boolean(
      isAvailable && status === "authenticated" && user?.id &&
      entitlementBootstrapUserIdRef.current !== user.id
    ),
    products,
    productsLoading,
    productsError,
    currentEntitlement: ownedEntitlement,
    customerInfo: ownedCustomerInfo,
    offerings,
    entitlementError,
    isPro,
    activePlan,
    expirationDate,
    purchase,
    redeemOfferCode,
    restorePurchases: restorePurchasesHandler,
    manageSubscriptions: manageSubscriptionsHandler,
    presentPaywall: () => presentRevenueCatPaywall(false),
    presentPaywallIfNeeded: () => presentRevenueCatPaywall(true),
    presentCustomerCenter: manageSubscriptionsHandler,
    recoverPurchases: recoverPurchasesHandler,
    refreshEntitlement,
    refreshProducts,
  }), [
    activePlan,
    ownedEntitlement,
    ownedCustomerInfo,
    entitlementError,
    entitlementLoading,
    expirationDate,
    isAvailable,
    isPro,
    manageSubscriptionsHandler,
    offerings,
    presentRevenueCatPaywall,
    products,
    productsError,
    productsLoading,
    purchase,
    redeemOfferCode,
    recoverPurchasesHandler,
    refreshEntitlement,
    refreshProducts,
    restorePurchasesHandler,
    status,
    user?.id,
  ]);

  return <StoreKitContext.Provider value={value}>{children}</StoreKitContext.Provider>;
};

export const useStoreKitContext = (): StoreKitContextValue => {
  const context = useContext(StoreKitContext);
  if (!context) {
    throw new Error("useStoreKit must be used within a StoreKitProvider");
  }
  return context;
};

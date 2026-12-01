// Read-only reconciliation for a dedicated test subscription. Requires Deno and
// App Store Connect sandbox API credentials. The CA path contains an Apple
// Root CA DER certificate obtained from Apple PKI, never from the transaction.
import { AppStoreServerAPIClient, Environment, GetTransactionHistoryVersion, SignedDataVerifier } from "npm:@apple/app-store-server-library@3.1.0";
import { Buffer } from "node:buffer";
import { firstPaid } from "./first-paid.mjs";

function required(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error("Missing " + name);
  return value;
}
const [originalTransactionId, accountToken] = Deno.args;
if (!originalTransactionId || !accountToken) throw new Error("Expected original transaction ID and bound sandbox account token");
const bundleId = required("APPLE_IOS_BUNDLE_ID");
const environment = Environment.SANDBOX;
const api = new AppStoreServerAPIClient(await Deno.readTextFile(required("APPLE_KEY_PATH")), required("APPLE_KEY_ID"), required("APPLE_ISSUER_ID"), bundleId, environment);
const verifier = new SignedDataVerifier([Buffer.from(await Deno.readFile(required("APPLE_ROOT_CA_DER")))], true, environment, bundleId);
const transactions = [];
let revision: string | null = null;
const seen = new Set();
while (true) {
  const page = await api.getTransactionHistory(originalTransactionId, revision, {}, GetTransactionHistoryVersion.V2);
  for (const signed of page.signedTransactions ?? []) {
    const tx = await verifier.verifyAndDecodeTransaction(signed);
    if (tx.originalTransactionId === originalTransactionId) transactions.push(tx);
  }
  if (!page.hasMore) break;
  if (!page.revision || seen.has(page.revision)) throw new Error("Incomplete transaction history");
  seen.add(page.revision);
  revision = page.revision;
}
const products = new Map([
  ["cosmiq_premium_monthly","monthly"], ["com.darrylgraham.revolution.monthly","monthly"],
  ["cosmiq_premium_yearly","yearly"], ["com.darrylgraham.revolution.yearly","yearly"],
]);
console.log(firstPaid(transactions, { accountToken, originalTransactionId, environment, bundleId, products }));

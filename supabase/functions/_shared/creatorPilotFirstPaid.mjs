// Input: the complete verified StoreKit history of one attributed subscription.
// Amounts are rounded once to the nearest USD cent.
export function firstPaid(history, { accountToken, originalTransactionId, environment, bundleId, products }) {
  if (!accountToken || !originalTransactionId || !bundleId || !['Production','Sandbox'].includes(environment)) {
    throw new Error('Missing subscription binding');
  }
  const transactions = new Map();
  for (const tx of history) {
    if (tx.bundleId !== bundleId || tx.environment !== environment ||
        tx.originalTransactionId !== originalTransactionId ||
        tx.appAccountToken?.toLowerCase() !== accountToken.toLowerCase()) {
      throw new Error('Subscription binding mismatch');
    }
    if (!tx.transactionId || !Number.isSafeInteger(tx.purchaseDate) ||
        !Number.isSafeInteger(tx.price) || tx.price < 0) throw new Error('Incomplete transaction');
    const prior = transactions.get(tx.transactionId);
    if (prior && ['productId','purchaseDate','price','currency'].some(key => prior[key] !== tx[key])) {
      throw new Error('Conflicting transaction details');
    }
    if (!prior || (tx.signedDate ?? 0) > (prior.signedDate ?? 0)) transactions.set(tx.transactionId, tx);
    else if ((tx.signedDate ?? 0) === (prior.signedDate ?? 0) && prior.revocationDate !== tx.revocationDate) {
      throw new Error('Ambiguous revocation state');
    }
  }
  if (!transactions.has(originalTransactionId)) throw new Error('Missing original purchase');
  const first = [...transactions.values()].filter(tx => tx.price > 0)
    .sort((a,b) => a.purchaseDate - b.purchaseDate || a.transactionId.localeCompare(b.transactionId))[0];
  if (!first) return null;
  const plan = products.get(first.productId);
  if (!['monthly','yearly'].includes(plan) || first.currency !== 'USD') throw new Error('Needs product or currency review');
  const cents = Math.round(first.price / (plan === 'monthly' ? 20 : 50));
  return { transactionId: first.transactionId, plan, currency: 'USD', grossCommissionCents: cents, refunded: first.revocationDate != null, signedDate: first.signedDate, amountCents: first.revocationDate != null ? 0 : cents };
}

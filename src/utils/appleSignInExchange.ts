/** Keep one bounded server exchange per Apple authorization attempt. */
export async function exchangeAppleIdentityToken<T extends { error: unknown }>(
  exchange: () => Promise<T>,
): Promise<T> {
  return exchange();
}

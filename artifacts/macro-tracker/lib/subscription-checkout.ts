/** Test billing requires our warning; live checkout uses the store's consent UI. */
export async function beginSubscriptionCheckout<T>(
  chosen: T | null,
  isTest: boolean,
  confirmTest: (chosen: T) => void,
  purchase: (chosen: T) => Promise<void>,
): Promise<void> {
  if (!chosen) return;
  if (isTest) {
    confirmTest(chosen);
    return;
  }
  await purchase(chosen);
}

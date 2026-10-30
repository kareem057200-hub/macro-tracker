export class SubscriptionCheckTimeout extends Error {
  constructor() {
    super('انتهت مهلة التحقق من الاشتراك. تحقق من الاتصال وأعد المحاولة.');
    this.name = 'SubscriptionCheckTimeout';
  }
}

// Bound read-only checks, never a native payment: timing out a payment does
// not cancel Google Play and must not unlock a second purchase attempt.
export async function withSubscriptionDeadline<T>(
  operation: () => Promise<T>,
  onTimeout: () => void,
  milliseconds = 12_000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new SubscriptionCheckTimeout());
      onTimeout();
    }, milliseconds);
  });
  try {
    return await Promise.race([Promise.resolve().then(operation), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

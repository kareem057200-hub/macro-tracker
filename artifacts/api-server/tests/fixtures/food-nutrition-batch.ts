// Test-only batch stub preserves the supplied model-response order.
export async function batchProcess<T, R>(
  items: T[],
  processor: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  return Promise.all(items.map((item, index) => processor(item, index)));
}
